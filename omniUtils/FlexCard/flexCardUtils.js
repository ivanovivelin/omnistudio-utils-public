const fs = require('fs');
const path = require('path');

// Load the existing rename map if it exists
const renameMapFilePath = './omniUtils/FlexCard/renameMapFlexCard.json';
let renameMap = {};

// Function to delete the rename map file if it exists
function deleteRenameMapFile() {
  try {
    if (fs.existsSync(renameMapPath)) {
      fs.unlinkSync(renameMapPath);
      console.log(`${renameMapPath} has been deleted.`);
    }
  } catch (err) {
    console.error(`Error deleting rename map file: ${err}`);
  }
}


try {
  if (fs.existsSync(renameMapFilePath)) {
    renameMap = JSON.parse(fs.readFileSync(renameMapFilePath, 'utf8'));
  }
} catch (err) {
  console.error(`Error reading rename map: ${err}`);
}

function updateJsonContent(content, oldString, newString) {
  let updatedContentString = JSON.stringify(content).split(oldString).join(newString);
  
  // Special handling for filenames within the JSON content
  const filenameRegex = new RegExp(`(${oldString}[^"]*)`, 'g');
  updatedContentString = updatedContentString.replace(filenameRegex, match => {
    const parts = match.split(oldString);
    return `${newString}${parts[1]}`;
  });

  return JSON.parse(updatedContentString);
}

function processJsonUpdates(basePath, oldString, newString, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);
    let processingOperations = files.map(file => {
      const filePath = path.join(basePath, file);
      return new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);
          if (stats.isDirectory()) {
            processJsonUpdates(filePath, oldString, newString, resolve);
          } else if (stats.isFile() && path.extname(file) === '.json' && file.includes('DataPack.json')) {
            fs.readFile(filePath, 'utf8', (err, data) => {
              if (err) return reject(`Error reading file: ${err}`);
              try {
                const jsonContent = JSON.parse(data);
                const updatedContent = updateJsonContent(jsonContent, oldString, newString);
                fs.writeFile(filePath, JSON.stringify(updatedContent, null, 2), (err) => {
                  if (err) return reject(`Error writing updated JSON file: ${err}`);
                  resolve();
                });
              } catch (parseErr) {
                reject(`Error parsing JSON: ${parseErr}`);
              }
            });
          } else {
            resolve();
          }
        });
      });
    });

    Promise.all(processingOperations)
      .then(() => callback())
      .catch(error => console.error(error));
  });
}

function renameFiles(basePath, oldString, newString, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);
    let renameOperations = files.map(file => {
      const filePath = path.join(basePath, file);
      const newFilePath = path.join(basePath, file.replace(oldString, newString));
      return new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);
          if (stats.isDirectory()) {
            renameFiles(filePath, oldString, newString, () => {
              if (filePath !== newFilePath) {
                fs.rename(filePath, newFilePath, (err) => {
                  if (err) return reject(`Error renaming directory: ${err}`);
                  resolve();
                });
              } else {
                resolve();
              }
            });
          } else if (stats.isFile() && filePath !== newFilePath) {
            fs.rename(filePath, newFilePath, (err) => {
              if (err) return reject(`Error renaming file: ${err}`);
              resolve();
            });
          } else {
            resolve();
          }
        });
      });
    });

    Promise.all(renameOperations)
      .then(() => callback())
      .catch(error => console.error(error));
  });
}

function startProcess(basePath) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);
    let folderProcessingOperations = files.map(file => {
      const filePath = path.join(basePath, file);
      return new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);
          
          // Skip folders that are already renamed or don't need renaming
          if (stats.isDirectory() && file.includes('_') && !renameMap[file]) {
            const oldString = file;
            const newString = file.replace(/_/g, '');
            
            // Only add to rename map if it's a new renaming
            if (!renameMap[oldString]) {
              renameMap[oldString] = newString;
            }
            
            processJsonUpdates(filePath, oldString, newString, () => {
              renameFiles(filePath, oldString, newString, () => {
                const newFilePath = path.join(basePath, newString);
                fs.rename(filePath, newFilePath, (err) => {
                  if (err) reject(`Error renaming directory: ${err}`);
                  else resolve();
                });
              });
            });
          } else {
            resolve(); // Skip if the directory doesn't need renaming
          }
        });
      });
    });

    Promise.all(folderProcessingOperations)
      .then(() => {
        // Save the rename map back to the file, preserving new entries
        fs.mkdir(path.dirname(renameMapFilePath), { recursive: true }, (err) => {
          if (err) console.error(`Error creating directory: ${err}`);
          fs.writeFile(renameMapFilePath, JSON.stringify(renameMap, null, 2), (err) => {
            if (err) console.error(`Error writing rename map file: ${err}`);
            else console.log('Rename map file has been saved.');
          });
        });
      })
      .catch(error => console.error(error));
  });
}

let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
let finalPath = basePath + '/FlexCard/';

// Delete the rename map file before starting the process
deleteRenameMapFile();

startProcess(finalPath);

module.exports = {
  startProcess
};
