const fs = require('fs');
const path = require('path');

// Load the existing rename map if it exists
const renameMapFilePath = './omniUtils/IntegrationProcedure/renameMapIP.json';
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

// Load the existing rename map if it exists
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

// Function to update JSON content
function updateJsonContent(content, newFolderName) {
  const [type, ...subTypeParts] = newFolderName.split('_');
  content.Type = type;
  content.SubType = subTypeParts.join('');
  return content;
}

// Process individual JSON files
async function processJsonFiles(filePath, newFolderName) {
  try {
    const data = await fs.promises.readFile(filePath, 'utf8');
    const jsonContent = JSON.parse(data);
    const updatedContent = updateJsonContent(jsonContent, newFolderName);
    await fs.promises.writeFile(filePath, JSON.stringify(updatedContent, null, 2));
    console.log(`Updated JSON file: ${filePath}`);
  } catch (err) {
    console.error(`Error processing JSON file (${filePath}): ${err}`);
  }
}

// Process folder and its contents
async function processFolder(basePath, folderName) {
  const newFolderName = folderName.split('_').shift() + '_' + folderName.split('_').slice(1).join('');
  const oldFolderPath = path.join(basePath, folderName);
  const newFolderPath = path.join(basePath, newFolderName);

  // Skip folders that are already renamed
  if (renameMap[folderName]) {
    console.log(`Skipping already renamed folder: ${folderName}`);
    return;
  }

  // Add to rename map
  renameMap[folderName] = newFolderName;

  // Check if the target folder already exists
  if (fs.existsSync(newFolderPath)) {
    console.warn(`Warning: Directory already exists: ${newFolderPath}. Skipping rename.`);
    return;
  }

  // Rename the folder
  try {
    await fs.promises.rename(oldFolderPath, newFolderPath);
    console.log(`Renamed folder: ${oldFolderPath} -> ${newFolderPath}`);

    // Process JSON files within the folder
    const files = await fs.promises.readdir(newFolderPath);
    const jsonFiles = files.filter(file => file.endsWith('DataPack.json'));

    const fileProcessingOperations = jsonFiles.map(file => {
      return processJsonFiles(path.join(newFolderPath, file), newFolderName);
    });

    await Promise.all(fileProcessingOperations);
  } catch (err) {
    console.error(`Error renaming or processing folder: ${err}`);
  }
}

// Main function to start processing
async function startProcess(basePath) {
  try {
    const folders = await fs.promises.readdir(basePath);

    const folderProcessingOperations = folders.map(async (folder) => {
      const folderPath = path.join(basePath, folder);
      const stats = await fs.promises.stat(folderPath);

      // Only process directories that haven't been renamed yet
      if (stats.isDirectory() && !renameMap[folder]) {
        await processFolder(basePath, folder);
      } else {
        console.log(`Skipping non-directory or already processed folder: ${folder}`);
      }
    });

    await Promise.all(folderProcessingOperations);

    // Save the updated rename map back to the file
    await saveRenameMap();
  } catch (err) {
    console.error(`Error processing folders: ${err}`);
  }
}

// Start the process with the base path
let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
let finalPath = basePath + '/IntegrationProcedure/';

emptyRenameMapFile();  // Ensure the map file is emptied at the start
startProcess(finalPath);

module.exports = {
  startProcess
};
