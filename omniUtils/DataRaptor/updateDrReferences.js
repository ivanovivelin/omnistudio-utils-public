const fs = require('fs');
const path = require('path');

// Load the rename map
const renameMapPath = './omniUtils/DataRaptor/renameMapDR.json'; // Adjust the path as needed
let renameMap = {};

try {
  renameMap = JSON.parse(fs.readFileSync(renameMapPath, 'utf8'));
} catch (err) {
  console.error(`Error reading rename map: ${err}`);
  process.exit(1);
}

// Define exclusion rules
const exclusionRules = {
  keysWithChildNodes: [], // Keys with child nodes to exclude
  keysWithoutChildNodes: ['Name'], // Keys without child nodes (simple values) to exclude
  values: [], // Values to exclude from being updated
  paths: ['OmniProcessElement'] // Paths to exclude from updates
};

// Helper function to determine if a key or path should be excluded
function shouldExclude(key, path, value, hasChildNodes) {
  if (hasChildNodes && exclusionRules.keysWithChildNodes.includes(key)) {
    return true;
  }
  if (!hasChildNodes && exclusionRules.keysWithoutChildNodes.includes(key)) {
    return true;
  }
  if (exclusionRules.paths.includes(path)) {
    return true;
  }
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
      const itemPath = `${currentPath}[${index}]`;
      if (typeof item === 'object') {
        updated = recursiveUpdate(item, itemPath) || updated;
      } else if (typeof item === 'string') {
        // Check if the item is a JSON string
        const parsedJson = tryParseJson(item);
        if (parsedJson) {
          const nestedUpdated = recursiveUpdate(parsedJson, itemPath);
          if (nestedUpdated) {
            obj[index] = JSON.stringify(parsedJson);
            updated = true;
          }
        } else {
          const newValue = replaceMatchingSubstring(item);
          if (newValue !== item && !shouldExclude(index, itemPath, item, false)) {
            obj[index] = newValue;
            updated = true;
          }
        }
      }
    });
  }
  // Check if the object is a regular object
  else if (typeof obj === 'object' && obj !== null) {
    Object.keys(obj).forEach((key) => {
      const value = obj[key];
      const keyPath = currentPath ? `${currentPath}.${key}` : key;
      const hasChildNodes = typeof value === 'object' && value !== null;

      // Skip updating if the key or path is excluded
      if (shouldExclude(key, keyPath, value, hasChildNodes)) {
        console.log(`Skipping update for key: ${key}, path: ${keyPath}`);
        return;
      }

      if (hasChildNodes) {
        updated = recursiveUpdate(value, keyPath) || updated;
      } else if (typeof value === 'string') {
        // Check if the value is a JSON string
        const parsedJson = tryParseJson(value);
        if (parsedJson) {
          const nestedUpdated = recursiveUpdate(parsedJson, keyPath);
          if (nestedUpdated) {
            obj[key] = JSON.stringify(parsedJson);
            updated = true;
          }
        } else {
          const newValue = replaceMatchingSubstring(value);
          if (newValue !== value) {
            obj[key] = newValue;
            updated = true;
          }
        }
      }
    });
  }

  return updated;
}

// Helper function to check if a string contains renameMap keys and replace them
function replaceMatchingSubstring(str) {
  let updatedStr = str;
  Object.keys(renameMap).forEach((key) => {
    if (str.includes(key)) {
      updatedStr = updatedStr.split(key).join(renameMap[key]);
    }
  });
  return updatedStr;
}

// Helper function to check if a string is valid JSON
function tryParseJson(str) {
  try {
    const parsed = JSON.parse(str);
    if (typeof parsed === 'object' && parsed !== null) {
      return parsed;
    }
  } catch (e) {
    // Not a valid JSON string, return null
    return null;
  }
  return null;
}

// Function to process JSON files
function processJsonFiles(basePath, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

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

    Promise.all(processingOperations)
      .then(() => {
        if (callback) callback();
      })
      .catch((error) => {
        console.error(error);
      });
  });
}

// Main function to start the process
function startProcess(targetDirectories) {
  let dirProcessingOperations = [];

  targetDirectories.forEach((directory) => {
    dirProcessingOperations.push(new Promise((resolve) => {
      processJsonFiles(directory, resolve);
    }));
  });

  Promise.all(dirProcessingOperations)
    .then(() => {
      console.log('JSON files have been updated based on the rename map.');
    })
    .catch((error) => {
      console.error('An error occurred during the process:', error);
    });
}

// Run the script on the desired directories
let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
const targetDirectories = [ basePath + '/FlexCard/', basePath + '/OmniScript/', basePath + '/IntegrationProcedure/'];
startProcess(targetDirectories);
