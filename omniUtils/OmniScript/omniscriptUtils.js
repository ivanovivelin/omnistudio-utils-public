const fs = require('fs');
const path = require('path');

// Load the existing rename map if it exists
const renameMapFilePath = './omniUtils/OmniScript/renameMapOmni.json';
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

function updateJsonContent(content, newFolderName) {
  const parts = newFolderName.split('_');
  const type = parts[0];
  const subType = parts.slice(1, -1).join('_');

  content.Type = type;
  content.SubType = subType;

  return content;
}

function processJsonFiles(filePath, newFolderName, callback) {
  fs.readFile(filePath, 'utf8', (err, data) => {
    if (err) return callback(`Error reading file: ${err}`);

    let jsonContent;
    try {
      jsonContent = JSON.parse(data);
    } catch (err) {
      return callback(`Error parsing JSON: ${err}`);
    }

    const updatedContent = updateJsonContent(jsonContent, newFolderName);

    fs.writeFile(filePath, JSON.stringify(updatedContent, null, 2), (err) => {
      if (err) return callback(`Error writing file: ${err}`);
      callback();
    });
  });
}

function processFolder(basePath, folderName, callback) {
  const underscoreCount = (folderName.match(/_/g) || []).length;
  let newFolderName = folderName;

  // Skip already renamed folders
  if (renameMap[folderName]) {
    return callback(null); // Skip already renamed folders
  }

  if (underscoreCount > 2) {
    const parts = folderName.split('_');
    newFolderName = parts[0] + '_' + parts.slice(1, -1).join('') + '_' + parts[parts.length - 1];
  }

  const oldFolderPath = path.join(basePath, folderName);
  const newFolderPath = path.join(basePath, newFolderName);

  renameMap[folderName] = newFolderName;

  fs.rename(oldFolderPath, newFolderPath, (err) => {
    if (err) return callback(`Error renaming folder: ${err}`);

    fs.readdir(newFolderPath, (err, files) => {
      if (err) return callback(`Error reading directory: ${err}`);

      let fileProcessingOperations = files.map(file => {
        const filePath = path.join(newFolderPath, file);
        if (file.endsWith('DataPack.json')) {
          return new Promise((resolve, reject) => {
            processJsonFiles(filePath, newFolderName, error => {
              if (error) reject(error);
              else resolve();
            });
          });
        }
      }).filter(op => op !== undefined);

      Promise.all(fileProcessingOperations)
        .then(() => callback())
        .catch(error => callback(error));
    });
  });
}

function startProcess(basePath) {
  fs.readdir(basePath, (err, folders) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let folderProcessingOperations = folders.map(folder => {
      const folderPath = path.join(basePath, folder);
      return new Promise((resolve, reject) => {
        fs.stat(folderPath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);
          if (stats.isDirectory() && !renameMap[folder]) {  // Skip if already renamed
            processFolder(basePath, folder, error => {
              if (error) reject(error);
              else resolve();
            });
          } else {
            resolve(); // Skip already renamed or non-directory files
          }
        });
      });
    });

    Promise.all(folderProcessingOperations)
      .then(() => {
        // Save the updated rename map back to the file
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
let finalPath = basePath + '/OmniScript/';

// Delete the rename map file before starting the process
deleteRenameMapFile();

startProcess(finalPath);

module.exports = {
  startProcess
};
