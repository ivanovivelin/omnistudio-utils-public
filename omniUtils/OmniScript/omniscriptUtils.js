const fs = require('fs');
const path = require('path');

// Load the existing rename map if it exists
const renameMapFilePath = './omniUtils/OmniScript/renameMapOmni.json';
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

// Function to update JSON content (for DataPack.json)
function updateJsonContent(content, newFolderName) {
  const parts = newFolderName.split('_');
  const type = parts[0];
  const subType = parts.slice(1, -1).join('_');

  content.Type = type;
  content.SubType = subType;

  return content;
}

// Function to check and update lwcName in any JSON file
function checkAndUpdateLwcName(content) {
  if (content.PropertySetConfig && content.PropertySetConfig.lwcName) {
    let lwcName = content.PropertySetConfig.lwcName;
    // If lwcName starts with 'cf', remove underscores
    if (lwcName.startsWith('cf')) {
      content.PropertySetConfig.lwcName = lwcName.replace(/_/g, '');
      console.log(`Updated lwcName: ${lwcName} -> ${content.PropertySetConfig.lwcName}`);
    }
  }
}

// Process individual JSON files (for all JSON files)
async function processJsonFiles(filePath, newFolderName, isDataPack = false) {
  try {
    const data = await fs.promises.readFile(filePath, 'utf8');
    let jsonContent = JSON.parse(data);

    // Only update Type and SubType for DataPack.json files
    if (isDataPack) {
      jsonContent = updateJsonContent(jsonContent, newFolderName);
    }

    // Check and update lwcName for any JSON file
    checkAndUpdateLwcName(jsonContent);

    await fs.promises.writeFile(filePath, JSON.stringify(jsonContent, null, 2));
    console.log(`Updated JSON file: ${filePath}`);
  } catch (err) {
    console.error(`Error processing JSON file (${filePath}): ${err}`);
  }
}

// Process folder and its contents
async function processFolder(basePath, folderName) {
  const underscoreCount = (folderName.match(/_/g) || []).length;
  let newFolderName = folderName;

  // Skip already renamed folders
  if (renameMap[folderName]) {
    console.log(`Skipping already renamed folder: ${folderName}`);
    return;
  }

  if (underscoreCount > 2) {
    const parts = folderName.split('_');
    newFolderName = parts[0] + '_' + parts.slice(1, -1).join('') + '_' + parts[parts.length - 1];
  }

  const oldFolderPath = path.join(basePath, folderName);
  const newFolderPath = path.join(basePath, newFolderName);

  // Check if the target folder already exists
  if (fs.existsSync(newFolderPath)) {
    console.warn(`Warning: Directory already exists: ${newFolderPath}. Skipping rename.`);
    renameMap[folderName] = newFolderName;
    return;
  }

  // Rename the folder
  try {
    await fs.promises.rename(oldFolderPath, newFolderPath);
    console.log(`Renamed folder: ${oldFolderPath} -> ${newFolderPath}`);

    // Process JSON files within the folder (all .json files)
    const files = await fs.promises.readdir(newFolderPath);
    const jsonFiles = files.filter(file => file.endsWith('.json')); // All .json files

    const fileProcessingOperations = jsonFiles.map(file => {
      const filePath = path.join(newFolderPath, file);
      const isDataPack = file.endsWith('DataPack.json'); // Identify DataPack.json

      // Process each file accordingly
      return processJsonFiles(filePath, newFolderName, isDataPack);
    });

    await Promise.all(fileProcessingOperations);

    // Add the folder to the rename map
    renameMap[folderName] = newFolderName;
    await saveRenameMap();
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
  } catch (err) {
    console.error(`Error processing folders: ${err}`);
  }
}

// Start the process with the base path
let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
let finalPath = basePath + '/OmniScript/';

emptyRenameMapFile();  // Ensure the map file is emptied at the start
startProcess(finalPath);

module.exports = {
  startProcess
};
