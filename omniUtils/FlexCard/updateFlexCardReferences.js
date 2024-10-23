const fs = require('fs');
const path = require('path');

// Load the rename map
const renameMapPath = './omniUtils/FlexCard/renameMapFlexCard.json'; // Adjust the path as needed
let renameMap = {};

try {
  renameMap = JSON.parse(fs.readFileSync(renameMapPath, 'utf8'));
} catch (err) {
  console.error(`Error reading rename map: ${err}`);
  process.exit(1);
}

// Define exclusion rules
const exclusionRules = {
  keysWithChildNodes: ['property'], // Keys with child nodes to exclude, like 'property'
  keysWithoutChildNodes: ['title', 'lwc.DeveloperName', 'lwc.MasterLabel'], // Keys without child nodes to exclude
  values: [], // Values to exclude from being updated
  paths: [] // Paths to exclude from updates
};

// Helper function to determine if a key or path should be excluded
function shouldExclude(key, path, value, hasChildNodes, parentNode = {}) {
  // Check for exclusions by key
  if (key === 'property' && hasChildNodes && value.isRecursive === true) {
    // Check for `isRecursive: true` in the property node and allow cardName update
    return false; // Do not exclude if we need to update cardName
  }

  if (!hasChildNodes && exclusionRules.keysWithoutChildNodes.includes(key)) {
    return true;
  }

  // Check for exclusions by path
  if (exclusionRules.paths.includes(path)) {
    return true;
  }

  // Check for exclusions by value for keys without child nodes
  if (!hasChildNodes && exclusionRules.values.includes(value)) {
    return true;
  }

  return false;
}

// Function to extract the substring after the first underscore followed by a number
function extractSubstringAfterUnderscore(str) {
  const match = str.match(/_(\d.*)/);
  return match ? match[0] : ''; // Return the substring starting from the first underscore followed by a number
}

// Function to update DeveloperName and MasterLabel under the `lwc` node
function updateLwcNode(lwcNode, fileName) {
  const keysToUpdate = ['DeveloperName', 'MasterLabel'];
  keysToUpdate.forEach((key) => {
    if (key in lwcNode && typeof lwcNode[key] === 'string') {
      const currentValue = lwcNode[key];
      const remainingPart = extractSubstringAfterUnderscore(currentValue);
      const newValue = `cf${fileName}${remainingPart}`;
      console.log(`Updating '${key}' from '${currentValue}' to '${newValue}'`);
      lwcNode[key] = newValue; // Update the value with cf + fileName + remaining part
    }
  });
}

// Recursive function to update any matching values based on renameMap, respecting exclusion rules
function recursiveUpdate(obj, currentPath = '', parentNode = {}, fileName = '') {
  let updated = false;

  // Check if the object is an array
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      const itemPath = `${currentPath}[${index}]`;
      if (typeof item === 'object') {
        updated = recursiveUpdate(item, itemPath, obj, fileName) || updated;
      } else if (typeof item === 'string') {
        // Check if the item is a JSON string
        const parsedJson = tryParseJson(item);
        if (parsedJson) {
          const nestedUpdated = recursiveUpdate(parsedJson, itemPath, obj, fileName);
          if (nestedUpdated) {
            obj[index] = JSON.stringify(parsedJson);
            updated = true;
          }
        } else {
          const newValue = replaceMatchingSubstring(item);
          if (newValue !== item && !shouldExclude(index, itemPath, item, false, parentNode)) {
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

      // Check if this is a 'property' node and contains 'isRecursive: true'
      if (key === 'property' && typeof value === 'object' && value.isRecursive === true) {
        // console.log(`Found 'property' node with isRecursive=true at path: ${keyPath}`);

        // Update the cardName under the 'property' node
        if ('cardName' in value) {
          const currentCardName = value.cardName;
          const remainingPart = extractSubstringAfterUnderscore(currentCardName);
          const newCardName = `${fileName}${remainingPart}`;
          
          // console.log(`Updating 'cardName' from '${currentCardName}' to '${newCardName}'`);
          
          value.cardName = newCardName; // Set cardName to the new value
          updated = true;
        }
      }

      // Check if this is an 'lwc' node and update 'DeveloperName' and 'MasterLabel'
      if (key === 'lwc' && typeof value === 'object') {
        // console.log(`Found 'lwc' node at path: ${keyPath}`);
        updateLwcNode(value, fileName); // Update the DeveloperName and MasterLabel
        updated = true;
      }

      if (hasChildNodes) {
        updated = recursiveUpdate(value, keyPath, obj, fileName) || updated;
      } else if (typeof value === 'string') {
        // Check if the value is a JSON string
        const parsedJson = tryParseJson(value);
        if (parsedJson) {
          const nestedUpdated = recursiveUpdate(parsedJson, keyPath, obj, fileName);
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
      const fileNameWithoutExt = path.basename(file, '.json'); // Get the file name without extension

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
              const updated = recursiveUpdate(jsonContent, '', {}, fileNameWithoutExt);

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
const targetDirectories = [basePath + '/FlexCard/', basePath + '/OmniScript/'];
startProcess(targetDirectories);
