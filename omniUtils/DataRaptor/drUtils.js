/*
const fs = require('fs');
const path = require('path');

const renameMap = {};

// Function to update JSON content
function updateJsonContent(content, oldString, newString) {
  const contentString = JSON.stringify(content);

  // Update regular instances of the oldString
  let updatedContentString = contentString.split(oldString).join(newString);

  // Handle specific cases where the oldString is part of a filename
  const filenameRegex = new RegExp(`(${oldString}[^"]*)`, 'g');
  updatedContentString = updatedContentString.replace(filenameRegex, (match) => {
    const parts = match.split(oldString);
    return `${newString}${parts[1]}`;
  });

  return JSON.parse(updatedContentString);
}

// Process JSON content updates
function processJsonUpdates(basePath, oldString, newString, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let processingOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);

      processingOperations.push(new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);

          if (stats.isDirectory()) {
            processJsonUpdates(filePath, oldString, newString, resolve);
          } else if (stats.isFile() && path.extname(file) === '.json' && file.includes('DataPack.json')) {
            fs.readFile(filePath, 'utf8', (err, data) => {
              if (err) return reject(`Error reading file: ${err}`);

              let jsonContent;
              try {
                jsonContent = JSON.parse(data);
              } catch (err) {
                return reject(`Error parsing JSON: ${err}`);
              }

              const updatedContent = updateJsonContent(jsonContent, oldString, newString);

              // Update the Name node within the JSON file
              if (updatedContent.Name) {
                updatedContent.Name = newString;
              }

              fs.writeFile(filePath, JSON.stringify(updatedContent, null, 2), (err) => {
                if (err) return reject(`Error writing file: ${err}`);
                resolve();
              });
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

// Rename files
function renameFiles(basePath, oldString, newString, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let renameOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);
      const newFilePath = path.join(basePath, file.split(oldString).join(newString));

      renameOperations.push(new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);

          if (stats.isDirectory()) {
            renameFiles(filePath, oldString, newString, () => {
              if (file.includes(oldString)) {
                fs.rename(filePath, newFilePath, (err) => {
                  if(err) {
                    if (err?.code === 'ENOTEMPTY') {
                      console.warn(`Warning: Directory not empty, skipping renaming for ${filePath}`);
                      resolve(); // Continue without rejecting the promise
                    } else {
                      return reject(`Error renaming directory: ${err}`);
                    }
                  }
                  resolve();
                });
              } else {
                resolve();
              }
            });
          } else if (stats.isFile() && file.includes(oldString)) {
            fs.rename(filePath, newFilePath, (err) => {
              if (err) return reject(`Error renaming file: ${err}`);
              resolve();
            });
          } else {
            resolve();
          }
        });
      }));
    });

    Promise.all(renameOperations)
      .then(() => {
        if (callback) callback();
      })
      .catch((error) => {
        console.error(error);
      });
  });
}

// Main function to start the process
function startProcess(basePath) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let folderProcessingOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);
      
      folderProcessingOperations.push(new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);

          if (stats.isDirectory() && file.includes('_')) {
            const oldString = file;
            const newString = oldString.replace(/_/g, '');

            // Add to rename map
            renameMap[oldString] = newString;

            processJsonUpdates(filePath, oldString, newString, () => {
              renameFiles(filePath, oldString, newString, () => {
                const newFilePath = path.join(basePath, newString);
                fs.rename(filePath, newFilePath, (err) => {
                  if(err) {
                    if (err?.code === 'ENOTEMPTY') {
                      console.warn(`Warning: Directory not empty, skipping renaming for ${filePath}`);
                      resolve(); // Continue without rejecting the promise
                    } else {
                      return reject(`Error renaming directory: ${err}`);
                    }
                  }
                  resolve();
                });
              });
            });
          } else {
            resolve();
          }
        });
      }));
    });

    Promise.all(folderProcessingOperations)
      .then(() => {
        // Write rename map to a file
        fs.writeFile('./omniUtils/DataRaptor/renameMapDR.json', JSON.stringify(renameMap, null, 2), (err) => {
          if (err) console.error(`Error writing rename map file: ${err}`);
          else console.log('Rename map file has been saved.');
        });
      })
      .catch((error) => {
        console.error(error);
      });
  });
}

let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
let finalPath = basePath + '/DataRaptor/'; 
startProcess(finalPath);

module.exports = {
  startProcess
};

*/

const fs = require('fs');
const path = require('path');

// Load the existing rename map
const renameMapPath = './omniUtils/DataRaptor/renameMapDR.json';
let renameMap = {};

// Load the existing rename map if it exists
try {
  if (fs.existsSync(renameMapPath)) {
    renameMap = JSON.parse(fs.readFileSync(renameMapPath, 'utf8'));
  }
} catch (err) {
  console.error(`Error reading rename map: ${err}`);
}

// Function to update JSON content
function updateJsonContent(content, oldString, newString) {
  const contentString = JSON.stringify(content);

  // Update regular instances of the oldString
  let updatedContentString = contentString.split(oldString).join(newString);

  // Handle specific cases where the oldString is part of a filename
  const filenameRegex = new RegExp(`(${oldString}[^"]*)`, 'g');
  updatedContentString = updatedContentString.replace(filenameRegex, (match) => {
    const parts = match.split(oldString);
    return `${newString}${parts[1]}`;
  });

  return JSON.parse(updatedContentString);
}

// Process JSON content updates
function processJsonUpdates(basePath, oldString, newString, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let processingOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);

      processingOperations.push(new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);

          if (stats.isDirectory()) {
            processJsonUpdates(filePath, oldString, newString, resolve);
          } else if (stats.isFile() && path.extname(file) === '.json' && file.includes('DataPack.json')) {
            fs.readFile(filePath, 'utf8', (err, data) => {
              if (err) return reject(`Error reading file: ${err}`);

              let jsonContent;
              try {
                jsonContent = JSON.parse(data);
              } catch (err) {
                return reject(`Error parsing JSON: ${err}`);
              }

              const updatedContent = updateJsonContent(jsonContent, oldString, newString);

              // Update the Name node within the JSON file
              if (updatedContent.Name) {
                updatedContent.Name = newString;
              }

              fs.writeFile(filePath, JSON.stringify(updatedContent, null, 2), (err) => {
                if (err) return reject(`Error writing file: ${err}`);
                resolve();
              });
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

// Rename files
function renameFiles(basePath, oldString, newString, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let renameOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);
      const newFilePath = path.join(basePath, file.split(oldString).join(newString));

      renameOperations.push(new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);

          if (stats.isDirectory()) {
            renameFiles(filePath, oldString, newString, () => {
              if (file.includes(oldString)) {
                fs.rename(filePath, newFilePath, (err) => {
                  if (err) {
                    if (err?.code === 'ENOTEMPTY') {
                      console.warn(`Warning: Directory not empty, skipping renaming for ${filePath}`);
                      resolve(); // Continue without rejecting the promise
                    } else {
                      return reject(`Error renaming directory: ${err}`);
                    }
                  }
                  resolve();
                });
              } else {
                resolve();
              }
            });
          } else if (stats.isFile() && file.includes(oldString)) {
            fs.rename(filePath, newFilePath, (err) => {
              if (err) return reject(`Error renaming file: ${err}`);
              resolve();
            });
          } else {
            resolve();
          }
        });
      }));
    });

    Promise.all(renameOperations)
      .then(() => {
        if (callback) callback();
      })
      .catch((error) => {
        console.error(error);
      });
  });
}

// Main function to start the process
function startProcess(basePath) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let folderProcessingOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);
      
      folderProcessingOperations.push(new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);

          // Only proceed if the folder contains an underscore and hasn't been renamed
          if (stats.isDirectory() && file.includes('_') && !renameMap[file]) {
            const oldString = file;
            const newString = oldString.replace(/_/g, '');

            // Add to rename map only if it's a new renaming
            if (!renameMap[oldString]) {
              renameMap[oldString] = newString;
            }

            processJsonUpdates(filePath, oldString, newString, () => {
              renameFiles(filePath, oldString, newString, () => {
                const newFilePath = path.join(basePath, newString);
                fs.rename(filePath, newFilePath, (err) => {
                  if (err) {
                    if (err?.code === 'ENOTEMPTY') {
                      console.warn(`Warning: Directory not empty, skipping renaming for ${filePath}`);
                      resolve(); // Continue without rejecting the promise
                    } else {
                      return reject(`Error renaming directory: ${err}`);
                    }
                  }
                  resolve();
                });
              });
            });
          } else {
            // If folder doesn't need renaming, simply resolve
            resolve();
          }
        });
      }));
    });

    Promise.all(folderProcessingOperations)
      .then(() => {
        // Write rename map to a file, appending new entries without overwriting existing ones
        fs.writeFile(renameMapPath, JSON.stringify(renameMap, null, 2), (err) => {
          if (err) console.error(`Error writing rename map file: ${err}`);
          else console.log('Rename map file has been updated.');
        });
      })
      .catch((error) => {
        console.error(error);
      });
  });
}

let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
let finalPath = basePath + '/DataRaptor/';
startProcess(finalPath);

module.exports = {
  startProcess
};
