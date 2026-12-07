const fs = require('fs');
const path = require('path');
const { reportError } = require('../shared/dataPack.js');
const { NS, formatOf } = require('../shared/format.js');

// Element names are checked in OmniScripts and Integration Procedures, in either export format.
const COMPONENT_FOLDERS = ['OmniScript', 'IntegrationProcedure'];
// Folders searched afterwards for references to renamed elements from other components.
const ALL_FOLDERS = ['OmniScript', 'IntegrationProcedure', 'DataRaptor', 'FlexCard', 'VlocityCard'];

const renameMapPath = path.resolve(process.cwd(), './omniUtils/ElementNames/elementRenameMap.json');

// Text shown to users or written for people, never a reference: only merge fields (%...%) in it change.
const DISPLAY_KEYS = new Set([
  'label', 'title', 'text', 'header', 'helpText', 'placeholder', 'message', 'description',
  'Description', 'InternalNotes', `${NS}InternalNotes__c`, `${NS}AdditionalInformation__c`
]);
// Keys whose values are never changed: VBT source keys (they link records inside the export and
// stay as they are) and the link from an element to its OmniScript or Integration Procedure.
const SKIPPED_KEYS = new Set([
  'VlocityRecordSourceKey', 'VlocityMatchingRecordSourceKey', 'OmniProcessId', `${NS}OmniScriptId__c`
]);

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The new name for an element: only letters, digits and single underscores, with no underscore
// at the start or end (the rule for Salesforce API names).
function cleanElementName(name) {
  return name
    .replace(/[^A-Za-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

async function listFolders(folderPath) {
  if (!fs.existsSync(folderPath)) {
    return [];
  }
  const entries = await fs.promises.readdir(folderPath, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => path.join(folderPath, entry.name));
}

// Reads every JSON file in a component folder. Returns null if one cannot be read.
async function readComponent(folderPath) {
  const fileNames = await fs.promises.readdir(folderPath);
  const docs = [];
  for (const file of fileNames.filter((name) => name.endsWith('.json'))) {
    const filePath = path.join(folderPath, file);
    try {
      docs.push({ filePath, json: JSON.parse(await fs.promises.readFile(filePath, 'utf8')) });
    } catch (err) {
      reportError(`Error reading ${filePath}: ${err}`);
      return null;
    }
  }
  return { folderPath, fileNames: new Set(fileNames), docs };
}

function isElement(json) {
  return json && !Array.isArray(json) && json.VlocityRecordSObjectType === formatOf(json).elementSObject;
}

function elementNamesOf(component) {
  return component.docs
    .filter((doc) => isElement(doc.json) && typeof doc.json.Name === 'string')
    .map((doc) => doc.json.Name);
}

// Works out the new name of every element in a component that needs one.
// renames: { oldName: newName }; problems: elements that need a manual fix.
function planComponent(component) {
  const names = elementNamesOf(component);
  const taken = new Set(names);
  const renames = {};
  const problems = [];

  names.forEach((name) => {
    const newName = cleanElementName(name);
    if (newName === '') {
      problems.push({ name, reason: 'nothing is left after removing spaces and special characters' });
    } else if (/^[0-9]/.test(newName)) {
      problems.push({ name, reason: 'starts with a digit' });
    } else if (newName !== name) {
      if (taken.has(newName)) {
        problems.push({ name, reason: `another element would have the same name: ${newName}` });
      } else {
        renames[name] = newName;
        taken.add(newName);
      }
    }
  });

  return { renames, problems };
}

// Returns a function that renames element references in one string value.
//  - In merge fields (%...%) a name is replaced where it is a whole segment between "%" and ":".
//  - Elsewhere, unless the key holds display text, a name is replaced where the value is the name
//    or a whole segment of a ":" path (for example ParentElementName, or "Step1:Name").
// Whole segments only, so "Display Account" never matches inside "Display Accounts".
function createReferenceRenamer(renames) {
  const names = Object.keys(renames).sort((a, b) => b.length - a.length);
  const inMergeField = new RegExp(`(?<=[%:])(?:${names.map(escapeRegExp).join('|')})(?=[%:])`, 'g');
  const has = (name) => Object.prototype.hasOwnProperty.call(renames, name);

  return (value, key) => {
    let result = value.replace(/%[^%]*%/g, (mergeField) => mergeField.replace(inMergeField, (name) => renames[name]));
    if (!DISPLAY_KEYS.has(key) && !result.includes('%')) {
      result = result.split(':').map((segment) => (has(segment) ? renames[segment] : segment)).join(':');
    }
    return result;
  };
}

// Applies renameValue to every string value under node (object keys are never changed).
// Values that name a file in the same folder are links to that file and are left alone.
// Calls onChange(pathOfValue, oldValue, newValue) for each change.
function renameValues(node, renameValue, fileNames, onChange, currentPath = '') {
  const visit = (value, key, valuePath, set) => {
    if (typeof value === 'string') {
      if (fileNames.has(value)) {
        return;
      }
      const renamed = renameValue(value, key);
      if (renamed !== value) {
        set(renamed);
        onChange(valuePath, value, renamed);
      }
    } else if (value && typeof value === 'object') {
      renameValues(value, renameValue, fileNames, onChange, valuePath);
    }
  };

  if (Array.isArray(node)) {
    node.forEach((item, index) => visit(item, null, `${currentPath}[${index}]`, (v) => { node[index] = v; }));
  } else if (node && typeof node === 'object') {
    Object.keys(node).forEach((key) => {
      if (!SKIPPED_KEYS.has(key)) {
        visit(node[key], key, currentPath ? `${currentPath}.${key}` : key, (v) => { node[key] = v; });
      }
    });
  }
}

// Collects every OmniScript and Integration Procedure with the elements to rename and the problems.
async function planAll(basePath) {
  const results = [];
  for (const type of COMPONENT_FOLDERS) {
    for (const folderPath of await listFolders(path.join(basePath, type))) {
      const component = await readComponent(folderPath);
      if (!component) {
        continue;
      }
      results.push({ id: `${type}/${path.basename(folderPath)}`, component, ...planComponent(component) });
    }
  }
  return results;
}

function printPlan(results) {
  let renameCount = 0;
  let problemCount = 0;
  results
    .filter(({ renames, problems }) => Object.keys(renames).length > 0 || problems.length > 0)
    .forEach(({ id, renames, problems }) => {
      console.log(`\n${id}`);
      Object.entries(renames).forEach(([oldName, newName]) => console.log(`  "${oldName}" -> "${newName}"`));
      problems.forEach(({ name, reason }) => console.log(`  ! "${name}": ${reason}; rename it manually`));
      renameCount += Object.keys(renames).length;
      problemCount += problems.length;
    });
  const componentCount = results.filter(({ renames }) => Object.keys(renames).length > 0).length;
  console.log(`\n${renameCount} element(s) in ${componentCount} component(s) can be renamed; ${problemCount} need a manual fix.`);
}

// Command: list the elements whose names contain spaces or special characters, with their new names.
async function scanElementNames(basePath) {
  try {
    printPlan(await planAll(basePath));
  } catch (err) {
    reportError(`Error scanning element names: ${err}`);
  }
}

// Command: rename those elements and update the references to them inside the same component,
// then report references from other components, which are not changed.
async function updateElementNames(basePath) {
  try {
    const results = await planAll(basePath);
    printPlan(results);

    const renameMap = {};
    for (const { id, component, renames } of results) {
      if (Object.keys(renames).length === 0) {
        continue;
      }
      const renameValue = createReferenceRenamer(renames);
      let referenceCount = 0;
      for (const doc of component.docs) {
        let changed = false;
        renameValues(doc.json, renameValue, component.fileNames, (valuePath) => {
          changed = true;
          if (valuePath !== 'Name') {
            referenceCount += 1;
          }
        });
        if (changed) {
          await fs.promises.writeFile(doc.filePath, JSON.stringify(doc.json, null, 2));
        }
      }
      renameMap[id] = renames;
      console.log(`Renamed ${Object.keys(renames).length} element(s) in ${id} and updated ${referenceCount} reference(s).`);
    }

    await fs.promises.mkdir(path.dirname(renameMapPath), { recursive: true });
    await fs.promises.writeFile(renameMapPath, JSON.stringify(renameMap, null, 2));
    console.log(`Element rename map saved to ${renameMapPath}`);

    await reportExternalReferences(basePath, results);
  } catch (err) {
    reportError(`Error updating element names: ${err}`);
  }
}

// Other components can read an OmniScript's or IP's data by element name (for example a Data Mapper
// input path "Step1:Select Location:Street"). Those references are not changed; they are listed here.
async function reportExternalReferences(basePath, results) {
  const renamedBy = {}; // old element name -> components that renamed it
  results.forEach(({ id, renames }) => Object.keys(renames).forEach((name) => {
    (renamedBy[name] = renamedBy[name] || []).push(id);
  }));
  if (Object.keys(renamedBy).length === 0) {
    return;
  }

  const found = [];
  for (const type of ALL_FOLDERS) {
    for (const folderPath of await listFolders(path.join(basePath, type))) {
      const component = await readComponent(folderPath);
      if (!component) {
        continue;
      }
      const id = `${type}/${path.basename(folderPath)}`;
      // A component's own elements (including ones with the same name as elsewhere) are not external
      const ownNames = new Set(elementNamesOf(component));
      const candidates = {};
      Object.keys(renamedBy)
        .filter((name) => !ownNames.has(name) && !renamedBy[name].includes(id))
        .forEach((name) => { candidates[name] = name; });
      if (Object.keys(candidates).length === 0) {
        continue;
      }
      const marker = createReferenceRenamer(Object.fromEntries(Object.keys(candidates).map((n) => [n, `\u0000${n}\u0000`])));
      component.docs.forEach((doc) => {
        renameValues(JSON.parse(JSON.stringify(doc.json)), marker, component.fileNames, (valuePath, oldValue, newValue) => {
          const names = [...new Set([...newValue.matchAll(/\u0000([^\u0000]*)\u0000/g)].map((m) => m[1]))];
          const owners = [...new Set(names.flatMap((n) => renamedBy[n]))];
          found.push(`  ${path.relative(basePath, doc.filePath)} ${valuePath} = "${oldValue}" (elements ${names.map((n) => `"${n}"`).join(', ')} of ${owners.join(', ')})`);
        });
      });
    }
  }

  if (found.length > 0) {
    console.warn(`\nWarning: ${found.length} value(s) in other components may refer to renamed elements and were not changed. Check them:`);
    found.forEach((line) => console.warn(line));
  }
}

module.exports = {
  scanElementNames,
  updateElementNames,
  cleanElementName
};
