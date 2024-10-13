const fs = require('fs');
const path = require('path');

// Load the existing rename map if it exists
const renameMapFilePath = './omniUtils/FlexCard/renameMapFlexCard.json';
let renameMap = {};

// Function to empty the rename map file
function emptyRenameMapFile() {
  try {
    // Write an empty object {} to the file to clear it
    fs.writeFileSync(renameMapFilePath, '{}', 'utf8');
    console.log(`Rename map file ${renameMapFilePath} has been emptied.`);
  } catch (err) {
    console.error(`Error emptying rename map file: ${err}`);
  }
}

// Load the existing rename map
function loadRenameMap() {
  try {
    if (fs.existsSync(renameMapFilePath)) {
      renameMap = JSON.parse(fs.readFileSync(renameMapFilePath, 'utf8'));
      console.log('Rename map loaded:', renameMap);
    }
  } catch (err) {
    console.error(`Error reading rename map: ${err}`);
  }
}

// Helper function to save the rename map back to file
async function saveRenameMap() {
  try {
    await fs.promises.writeFile(renameMapFilePath, JSON.stringify(renameMap, null, 2));
    console.log('Rename map has been saved.');
  } catch (err) {
    console.error(`Error saving rename map: ${err}`);
  }
}

// Function to update JSON content by renaming relevant keys
function updateJsonContent(content, oldString, newString) {
  let updatedContentString = JSON.stringify(content).split(oldString).join(newString);

  const filenameRegex = new RegExp(`(${oldString}[^"]*)`, 'g');
  updatedContentString = updatedContentString.replace(filenameRegex, (match) => {
    const parts = match.split(oldString);
    return `${newString}${parts[1]}`;
  });

  return JSON.parse(updatedContentString);
}

// Process JSON files in directories to update content
async function processJsonUpdates(basePath, oldString, newString) {
  try {
    const files = await fs.promises.readdir(basePath);

    const processingOperations = files.map(async (file) => {
      const filePath = path.join(basePath, file);
      const stats = await fs.promises.stat(filePath);

      if (stats.isDirectory()) {
        await processJsonUpdates(filePath, oldString, newString);
      } else if (stats.isFile() && path.extname(file) === '.json' && file.includes('DataPack.json')) {
        const data = await fs.promises.readFile(filePath, 'utf8');
        const jsonContent = JSON.parse(data);
        const updatedContent = updateJsonContent(jsonContent, oldString, newString);
        await fs.promises.writeFile(filePath, JSON.stringify(updatedContent, null, 2));
        console.log(`Updated JSON file: ${filePath}`);
      }
    });

    await Promise.all(processingOperations);
  } catch (err) {
    console.error(`Error processing JSON updates: ${err}`);
  }
}

// Renaming files and directories recursively
async function renameFiles(basePath, oldString, newString) {
  try {
    const files = await fs.promises.readdir(basePath);

    const renameOperations = files.map(async (file) => {
      const filePath = path.join(basePath, file);
      const newFilePath = path.join(basePath, file.replace(oldString, newString));

      const stats = await fs.promises.stat(filePath);

      if (stats.isDirectory()) {
        await renameFiles(filePath, oldString, newString);
        if (filePath !== newFilePath) {
          if (fs.existsSync(newFilePath)) {
            console.log(`Directory already exists: ${newFilePath}. Skipping rename.`);
          } else {
            await fs.promises.rename(filePath, newFilePath);
            console.log(`Renamed directory: ${filePath} -> ${newFilePath}`);
          }
        }
      } else if (stats.isFile()) {
        if (filePath !== newFilePath) {
          await fs.promises.rename(filePath, newFilePath);
          console.log(`Renamed file: ${filePath} -> ${newFilePath}`);
        }
      }
    });

    await Promise.all(renameOperations);
  } catch (err) {
    console.error(`Error renaming files: ${err}`);
  }
}

// Main process to handle folder renaming
async function startProcess(basePath) {
  try {
    const files = await fs.promises.readdir(basePath);

    const folderProcessingOperations = files.map(async (file) => {
      const filePath = path.join(basePath, file);
      const stats = await fs.promises.stat(filePath);

      if (stats.isDirectory()) {
        let oldString = file;

        // Check if the directory contains underscores and isn't already renamed
        if (file.includes('_') && !renameMap[oldString]) {
          let newString = file.replace(/_/g, ''); // Remove underscores for new name
          console.log(`Processing directory: ${oldString} -> ${newString}`);

          await processJsonUpdates(filePath, oldString, newString);
          await renameFiles(filePath, oldString, newString);

          const newFilePath = path.join(basePath, newString);

          if (fs.existsSync(newFilePath)) {
            console.log(`Target directory already exists: ${newFilePath}. Skipping rename.`);
          } else {
            await fs.promises.rename(filePath, newFilePath);
            console.log(`Renamed directory: ${filePath} -> ${newFilePath}`);

            // Update the renameMap and save it
            renameMap[oldString] = newString;
            await saveRenameMap();
          }
        } else {
          console.log(`No renaming needed for: ${file}`);
        }
      }
    });

    await Promise.all(folderProcessingOperations);
  } catch (err) {
    console.error(`Error processing folders: ${err}`);
  }
}

// Start the process with the base path
let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
let finalPath = basePath + '/FlexCard/';

emptyRenameMapFile();  // Ensure the map file is emptied at the start
startProcess(finalPath);

module.exports = {
  startProcess
};
