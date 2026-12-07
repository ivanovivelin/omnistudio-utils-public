const fs = require('fs');
const path = require('path');
const { reportError } = require('../shared/dataPack.js');
const { createNameReplacer } = require('../shared/nameReplacer.js');

// Load the rename map
const renameMapPath = path.resolve(process.cwd(), './omniUtils/IntegrationProcedure/renameMapIP.json');
let renameMap = {};

// Define exclusion rules
const exclusionRules = {
  keysWithChildNodes: [], // Keys that have child nodes to exclude
  keysWithoutChildNodes: ['PropertySetConfig', '%vlocity_namespace%__PropertySet__c', 'Name'], // Keys that are simple values to exclude (Core, package)
  values: [], // Values that should not be updated
  paths: ['OmniProcessElement', '%vlocity_namespace%__Element__c'] // Paths (dot notation) to exclude specific nested keys (Core, package)
};

// Helper function to determine if a key or path should be excluded
function shouldExclude(key, path, value, hasChildNodes) {
  // Exclude if the key has child nodes and is in the list of excluded parent keys
  if (hasChildNodes && exclusionRules.keysWithChildNodes.includes(key)) {
    return true;
  }

  // Exclude if the key does not have child nodes and is in the list of excluded simple keys
  if (!hasChildNodes && exclusionRules.keysWithoutChildNodes.includes(key)) {
    return true;
  }

  // Exclude if the path is in the exclusion list
  if (exclusionRules.paths.includes(path)) {
    return true;
  }

  // Exclude if the value matches an excluded value
  if (!hasChildNodes && exclusionRules.values.includes(value)) {
    return true;
  }

  return false;
}

// Recursive function to update any matching values based on renameMap, respecting exclusion rules
function recursiveUpdate(obj, currentPath = '') {
  let updated = false;

  // Check if the object is an array
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      const itemPath = `${currentPath}[${index}]`; // Track array indices
      if (typeof item === 'object') {
        updated = recursiveUpdate(item, itemPath) || updated;
      } else if (typeof item === 'string') {
        // Check if the string contains any renameMap values
        const newValue = replaceMatchingSubstring(item);
        if (newValue !== item && !shouldExclude(index, itemPath, item, false)) {
          obj[index] = newValue;
          updated = true;
        }
      }
    });
  }
  // Check if the object is a regular object
  else if (typeof obj === 'object' && obj !== null) {
    Object.keys(obj).forEach((key) => {
      const value = obj[key];
      const keyPath = currentPath ? `${currentPath}.${key}` : key; // Build path for nested keys

      // Determine if the current key has child nodes (i.e., if it's an object or array)
      const hasChildNodes = typeof value === 'object' && value !== null;

      // Skip updating if the key or path is excluded
      if (shouldExclude(key, keyPath, value, hasChildNodes)) {
        // console.log(`Skipping update for key: ${key}, path: ${keyPath}`);
        return;
      }

      if (hasChildNodes) {
        updated = recursiveUpdate(value, keyPath) || updated;
      } else if (typeof value === 'string') {
        // Check if the string contains any renameMap values
        const newValue = replaceMatchingSubstring(value);
        if (newValue !== value) {
          obj[key] = newValue;
          updated = true;
        }
      }
    });
  }

  return updated;
}

// Replaces every old name in the string with its new name (longest names first, in one pass)
let replaceNames = (str) => str;
// Names of the files in the folder being processed. A value equal to one of them is a link to that
// file (for example PropertySetConfig or CustomJavaScript), so it is never rewritten.
let siblingFiles = new Set();
function replaceMatchingSubstring(str) {
  if (siblingFiles.has(str)) {
    return str;
  }
  return replaceNames(str);
}

// Function to process JSON files
function processJsonFiles(basePath, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) {
      reportError(`Error reading directory: ${err}`);
      if (callback) callback();
      return;
    }

    let processingOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);

      processingOperations.push(new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);

          if (stats.isDirectory()) {
            processJsonFiles(filePath, resolve);
          } else if (stats.isFile() && path.extname(file) === '.json') {
            fs.readFile(filePath, 'utf8', (err, data) => {
              if (err) return reject(`Error reading file: ${err}`);

              let jsonContent;
              try {
                jsonContent = JSON.parse(data);
              } catch (err) {
                return reject(`Error parsing JSON: ${err}`);
              }

              // Use the recursive update function to check and update all references
              siblingFiles = new Set(files);
              const updated = recursiveUpdate(jsonContent);

              if (updated) {
                fs.writeFile(filePath, JSON.stringify(jsonContent, null, 2), (err) => {
                  if (err) return reject(`Error writing file: ${err}`);
                  resolve();
                });
              } else {
                resolve();
              }
            });
          } else {
            resolve();
          }
        });
      }));
    });

    Promise.allSettled(processingOperations).then((results) => {
      results
        .filter((result) => result.status === 'rejected')
        .forEach((result) => reportError(result.reason));
      if (callback) callback();
    });
  });
}

// Main function to start the process
function startProcess(basePath) {
  let targetDirectories = [path.join(basePath, 'FlexCard'), path.join(basePath, 'VlocityCard'), path.join(basePath, 'OmniScript'), path.join(basePath, 'IntegrationProcedure')].filter((directory) => {
    if (fs.existsSync(directory)) return true;
    console.log(`Folder not found, skipping: ${directory}`);
    return false;
  });
  try {
    renameMap = JSON.parse(fs.readFileSync(renameMapPath, 'utf8'));
    replaceNames = createNameReplacer(renameMap, { wholeName: true });
  } catch (err) {
    reportError(`Could not found rename map json file: ${err}, the process will exit.`);
    process.exit(1);
  }

  let dirProcessingOperations = [];

  targetDirectories.forEach((directory) => {
    dirProcessingOperations.push(new Promise((resolve) => {
      processJsonFiles(directory, resolve);
    }));
  });

  Promise.all(dirProcessingOperations)
    .then(() => {
      console.log(process.exitCode ? 'Finished with errors; see the messages above.' : 'JSON files have been updated based on the rename map.');
    })
    .catch((error) => {
      reportError('An error occurred during the process:', error);
    });
}

module.exports = {
  startProcess
};