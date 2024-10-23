const fs = require('fs');
const path = require('path');

// Load the rename map
const renameMapPath = './omniUtils/IntegrationProcedure/renameMapIP.json'; // Adjust the path as needed
let renameMap = {};

try {
  renameMap = JSON.parse(fs.readFileSync(renameMapPath, 'utf8'));
} catch (err) {
  console.error(`Error reading rename map: ${err}`);
  process.exit(1);
}

// Define exclusion rules
const exclusionRules = {
  keysWithChildNodes: [], // Keys that have child nodes to exclude
  keysWithoutChildNodes: ['PropertySetConfig', 'Name'], // Keys that are simple values to exclude
  values: [], // Values that should not be updated
  paths: ['OmniProcessElement'] // Paths (dot notation) to exclude specific nested keys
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
        console.log(`Skipping update for key: ${key}, path: ${keyPath}`);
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
const targetDirectories = [basePath + '/FlexCard/', basePath + '/OmniScript/', basePath + '/IntegrationProcedure/']; // Replace with actual paths
startProcess(targetDirectories);
