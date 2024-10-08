const fs = require('fs');
const path = require('path');

// Load the existing rename map if it exists
const renameMapFilePath = './omniUtils/IntegrationProcedure/renameMapIP.json';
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
  const [type, ...subTypeParts] = newFolderName.split('_');
  content.Type = type;
  content.SubType = subTypeParts.join('');
  return content;
}

function processJsonFiles(filePath, newFolderName, callback) {
  fs.readFile(filePath, 'utf8', (err, data) => {
    if (err) return callback(`Error reading file: ${err}`);

    let jsonContent;
    try {
      jsonContent = JSON.parse(data);
    } catch (parseErr) {
      return callback(`Error parsing JSON: ${parseErr}`);
    }

    const updatedContent = updateJsonContent(jsonContent, newFolderName);
    fs.writeFile(filePath, JSON.stringify(updatedContent, null, 2), err => {
      if (err) return callback(`Error writing updated JSON file: ${err}`);
      callback(null);
    });
  });
}

function processFolder(basePath, folderName, callback) {
  const newFolderName = folderName.split('_').shift() + '_' + folderName.split('_').slice(1).join('');
  const oldFolderPath = path.join(basePath, folderName);
  const newFolderPath = path.join(basePath, newFolderName);

  // Skip folders that are already renamed
  if (renameMap[folderName]) {
    return callback(null); // Skip already renamed folders
  }

  renameMap[folderName] = newFolderName;

  fs.rename(oldFolderPath, newFolderPath, err => {
    if (err) return callback(`Error renaming folder: ${err}`);

    fs.readdir(newFolderPath, (err, files) => {
      if (err) return callback(`Error reading directory: ${err}`);
      let fileProcessingOperations = files.filter(file => file.endsWith('DataPack.json')).map(file => {
        return new Promise((resolve, reject) => {
          processJsonFiles(path.join(newFolderPath, file), newFolderName, error => {
            if (error) reject(error);
            resolve();
          });
        });
      });

      Promise.all(fileProcessingOperations)
        .then(() => callback(null))
        .catch(error => callback(error));
    });
  });
}

function startProcess(basePath) {
  fs.readdir(basePath, (err, folders) => {
    if (err) return console.error(`Error reading directory: ${err}`);
    let folderProcessingOperations = folders.map(folder => {
      return new Promise((resolve, reject) => {
        const folderPath = path.join(basePath, folder);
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
        fs.mkdir(path.dirname(renameMapFilePath), { recursive: true }, err => {
          if (err) return console.error(`Error creating directory: ${err}`);
          fs.writeFile(renameMapFilePath, JSON.stringify(renameMap, null, 2), err => {
            if (err) console.error(`Error writing rename map file: ${err}`);
            else console.log('Rename map file has been saved.');
          });
        });
      })
      .catch(error => {
        console.error(error);
      });
  });
}

let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
let finalPath = basePath + '/IntegrationProcedure/';

// Delete the rename map file before starting the process
deleteRenameMapFile();

startProcess(finalPath);

module.exports = {
  startProcess
};
