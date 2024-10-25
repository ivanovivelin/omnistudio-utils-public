const fs = require('fs');
const path = require('path');

// Load the existing rename map if it exists
// const renameMapFilePath = './omniUtils/IntegrationProcedure/renameMapIP.json';
const renameMapPath = path.resolve(process.cwd(), './omniUtils/IntegrationProcedure/renameMapIP.json');
const directoryPath = path.dirname(renameMapPath);
let renameMap = {};

// Function to ensure a directory exists
function ensureDirectoryExists(directoryPath) {
  if (!fs.existsSync(directoryPath)) {
    fs.mkdirSync(directoryPath, { recursive: true }); // Create directory, including parent directories
  }
}

// Function to empty the rename map file
function emptyRenameMapFile() {
  try {
    ensureDirectoryExists(directoryPath); // Ensure the directory exists

    // Write an empty object {} to the file to clear it
    fs.writeFileSync(renameMapPath, '{}', 'utf8');
    console.log(`Rename map file ${renameMapPath} has been emptied.`);
  } catch (err) {
    console.error(`Error emptying rename map file: ${err}`);
  }
}

// Helper function to save the rename map back to file
async function saveRenameMap() {
  try {
    await fs.promises.writeFile(renameMapPath, JSON.stringify(renameMap, null, 2));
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
    emptyRenameMapFile();
    basePath = basePath + '/IntegrationProcedure/';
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

module.exports = {
  startProcess
};
