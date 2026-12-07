const fs = require('fs');
const path = require('path');
const { renamePath } = require('../shared/fileSystem.js');
const { reportError, readDataPack, vbtFolderName } = require('../shared/dataPack.js');
const { createNameReplacer, renameInComponent, identityMap } = require('../shared/nameReplacer.js');
const { NS } = require('../shared/format.js');

// Path to the rename map JSON file
const renameMapPath = path.resolve(process.cwd(), './omniUtils/DataRaptor/renameMapDR.json');
const directoryPath = path.dirname(renameMapPath);
let renameMap = {};

// Function to ensure a directory exists
function ensureDirectoryExists(directoryPath) {
  if (!fs.existsSync(directoryPath)) {
    fs.mkdirSync(directoryPath, { recursive: true }); // Create directory, including parent directories
  }
}

// Function to empty the rename map file
function emptyRenameMapFile() {
  try {
    ensureDirectoryExists(directoryPath); // Ensure the directory exists

    // Write an empty object {} to the file to clear it
    fs.writeFileSync(renameMapPath, '{}', 'utf8');
    console.log(`Rename map file ${renameMapPath} has been emptied.`);
  } catch (err) {
    reportError(`Error emptying rename map file: ${err}`);
  }
}

// Helper function to save the rename map back to file
async function saveRenameMap() {
  try {
    ensureDirectoryExists(path.dirname(renameMapPath)); // Ensure the directory exists

    await fs.promises.writeFile(renameMapPath, JSON.stringify(renameMap, null, 2));
    // console.log('Rename map has been saved.');
  } catch (err) {
    reportError(`Error saving rename map: ${err}`);
  }
}

// Keys of a Data Mapper's items that hold the Data Mapper name followed by a suffix
const ITEM_KEY_FIELDS = [`${NS}MapId__c`, 'GlobalKey'];

// The DataPack itself, and the file with its items (mappings), whose Name is the bundle's name:
// _Items.json on Core (OmniDataTransformItem), _Mappings.json in the package (DRMapItem__c).
function isRenamedDataFile(file) {
  return file.endsWith('DataPack.json') || file.endsWith('_Items.json') || file.endsWith('_Mappings.json');
}

// Process JSON content updates
async function processJsonUpdates(basePath, rename) {
  try {
    const files = await fs.promises.readdir(basePath);

    const processingOperations = files.map(async (file) => {
      const filePath = path.join(basePath, file);
      const stats = await fs.promises.stat(filePath);

      if (stats.isDirectory()) {
        await processJsonUpdates(filePath, rename);
      } else if (stats.isFile() && isRenamedDataFile(file)) {
        const data = await fs.promises.readFile(filePath, 'utf8');
        const jsonContent = JSON.parse(data);
        const updatedContent = renameInComponent(jsonContent, { ...rename, fileNames: new Set(files) });

        // Update the Name node within the JSON file
        if (updatedContent.Name) {
          updatedContent.Name = rename.newName;
        }

        await fs.promises.writeFile(filePath, JSON.stringify(updatedContent, null, 2));
        console.log(`Updated JSON file: ${filePath}`);
      }
    });

    await Promise.all(processingOperations);
  } catch (err) {
    reportError(`Error processing JSON updates: ${err}`);
  }
}

// Rename files and directories
async function renameFiles(basePath, oldString, newString) {
  try {
    const files = await fs.promises.readdir(basePath);

    const renameOperations = files.map(async (file) => {
      const filePath = path.join(basePath, file);
      const newFilePath = path.join(basePath, file.split(oldString).join(newString));

      const stats = await fs.promises.stat(filePath);

      if (stats.isDirectory()) {
        await renameFiles(filePath, oldString, newString); // Recursively rename files
        if (file.includes(oldString)) {
          if (fs.existsSync(newFilePath)) {
            console.warn(`Warning: Directory already exists: ${newFilePath}. Skipping rename.`);
          } else {
            await renamePath(filePath, newFilePath);
            console.log(`Renamed directory: ${filePath} -> ${newFilePath}`);
          }
        }
      } else if (stats.isFile() && file.includes(oldString)) {
        if (fs.existsSync(newFilePath)) {
          console.warn(`Warning: File already exists: ${newFilePath}. Skipping rename.`);
        } else {
          await renamePath(filePath, newFilePath);
          console.log(`Renamed file: ${filePath} -> ${newFilePath}`);
        }
      }
    });

    await Promise.all(renameOperations);
  } catch (err) {
    reportError(`Error renaming files: ${err}`);
  }
}

// A Data Mapper's new name: its name without underscores and whitespace
function newDataMapperName(name) {
  return name.replace(/[_\s]/g, '');
}

// Main function to start the process
async function startProcess(basePath) {
  emptyRenameMapFile();
  renameMap = {};
  basePath = path.join(basePath, 'DataRaptor');
  // An export without this component type has nothing to rename; that is not an error.
  if (!fs.existsSync(basePath)) {
    console.log(`No DataRaptor folder found at ${basePath}, nothing to rename.`);
    await saveRenameMap();
    return;
  }
  try {
    const entries = await fs.promises.readdir(basePath, { withFileTypes: true });
    const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

    // The name comes from the DataPack, not the folder: VBT replaces characters such as spaces
    // with "-" in folder and file names, so "GET Accounts from Root_Id" is in "GET-Accounts-from-Root_Id".
    const dataMappers = [];
    for (const folder of folders) {
      let dataPack;
      try {
        dataPack = await readDataPack(path.join(basePath, folder));
      } catch (err) {
        reportError(`Error reading the DataPack in ${path.join(basePath, folder)}: ${err}`);
        continue;
      }
      if (!dataPack || typeof dataPack.Name !== 'string' || dataPack.Name === '') {
        reportError(`No DataPack.json with a Name found in ${path.join(basePath, folder)}. Skipping it.`);
        continue;
      }
      dataMappers.push({ folder, name: dataPack.Name });
    }

    const toRename = dataMappers.filter(({ name }) => newDataMapperName(name) !== name);
    dataMappers
      .filter(({ name }) => newDataMapperName(name) === name)
      .forEach(({ folder }) => console.log(`Skipping folder: ${folder}`));

    // Decide every rename before changing any file. A Data Mapper whose target folder already
    // exists is left untouched and mapped to itself, so its references keep the old name.
    const plannedRenames = [];
    toRename.forEach(({ folder, name }) => {
      const newName = newDataMapperName(name);
      const newFolder = vbtFolderName(newName);
      if (newFolder !== folder && fs.existsSync(path.join(basePath, newFolder))) {
        console.warn(`Warning: Directory already exists: ${path.join(basePath, newFolder)}. Skipping rename of ${name}; references to it will not be updated.`);
        renameMap[name] = name;
      } else {
        plannedRenames.push({ folder, name, newName, newFolder });
      }
    });

    // Every other Data Mapper name (and folder name) is mapped to itself, so only this Data
    // Mapper's own name changes and a shorter name never replaces the start of a longer one.
    const otherNames = identityMap([...toRename.map((dm) => dm.name), ...toRename.map((dm) => dm.folder)]);

    const folderProcessingOperations = plannedRenames.map(async ({ folder, name, newName, newFolder }) => {
      const filePath = path.join(basePath, folder);
      const newFilePath = path.join(basePath, newFolder);
      // The name is used in the JSON (Name, items, references); the folder name in file links.
      const rename = {
        replaceNames: createNameReplacer({ ...otherNames, [folder]: newFolder, [name]: newName }, { wholeName: true }),
        renameFile: (file) => file.split(folder).join(newFolder),
        prefixKeys: ITEM_KEY_FIELDS,
        oldName: name,
        newName
      };

      console.log(`Processing directory: ${name} -> ${newName}`);

      try {
        await processJsonUpdates(filePath, rename);
        await renameFiles(filePath, folder, newFolder);
        if (newFolder !== folder) {
          await renamePath(filePath, newFilePath);
          console.log(`Renamed directory: ${filePath} -> ${newFilePath}`);
        }
        renameMap[name] = newName;
        // Other components list their dependencies by folder name (for example "DataRaptor/<folder>")
        if (folder !== name) {
          renameMap[folder] = newFolder;
        }
      } catch (err) {
        reportError(`Error renaming ${name}: ${err}`);
      }
    });

    await Promise.all(folderProcessingOperations);
  } catch (err) {
    reportError(`Error processing folders: ${err}`);
  }

  // Written once, after every folder is done, so no entry is lost to overlapping writes.
  await saveRenameMap();
}

module.exports = {
  startProcess
};
