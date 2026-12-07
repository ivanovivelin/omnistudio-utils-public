const fs = require('fs');
const path = require('path');
const { renamePath } = require('../shared/fileSystem.js');
const { reportError, readDataPack, removeUnderscores } = require('../shared/dataPack.js');
const { formatOf } = require('../shared/format.js');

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
    reportError(`Error emptying rename map file: ${err}`);
  }
}

// Helper function to save the rename map back to file
async function saveRenameMap() {
  try {
    await fs.promises.writeFile(renameMapPath, JSON.stringify(renameMap, null, 2));
    console.log('Rename map has been saved.');
  } catch (err) {
    reportError(`Error saving rename map: ${err}`);
  }
}

// Function to update JSON content (Core or package field names, whichever the DataPack uses)
function updateJsonContent(content, newType, newSubType) {
  const fields = formatOf(content);
  content[fields.type] = newType;
  content[fields.subType] = newSubType;
  // The IP's own key (OmniProcessKey / ProcedureKey__c) is its unique name, Type_SubType
  if (typeof content[fields.processKey] === 'string' && content[fields.processKey] !== '') {
    content[fields.processKey] = `${newType}_${newSubType}`;
  }
  return content;
}

// Process individual JSON files
async function processJsonFiles(filePath, newType, newSubType) {
  try {
    const data = await fs.promises.readFile(filePath, 'utf8');
    const jsonContent = JSON.parse(data);
    const updatedContent = updateJsonContent(jsonContent, newType, newSubType);
    await fs.promises.writeFile(filePath, JSON.stringify(updatedContent, null, 2));
    console.log(`Updated JSON file: ${filePath}`);
  } catch (err) {
    reportError(`Error processing JSON file (${filePath}): ${err}`);
  }
}

// Process folder and its contents
async function processFolder(basePath, folderName) {
  const oldFolderPath = path.join(basePath, folderName);

  // Type and SubType come from the DataPack, not the folder name, because either one may
  // contain underscores. The unique name is Type_SubType, so underscores are removed from
  // each part and the separator between them is kept.
  let dataPack;
  try {
    dataPack = await readDataPack(oldFolderPath);
  } catch (err) {
    reportError(`Error reading the DataPack in ${oldFolderPath}: ${err}`);
    return;
  }
  const fields = formatOf(dataPack);
  const type = dataPack && dataPack[fields.type];
  const subType = dataPack && dataPack[fields.subType];
  if (!type || !subType) {
    reportError(`No DataPack.json with Type and SubType found in ${oldFolderPath}. Skipping it.`);
    return;
  }

  const oldName = `${type}_${subType}`;
  const newType = removeUnderscores(type);
  const newSubType = removeUnderscores(subType);
  const newFolderName = `${newType}_${newSubType}`;
  const newFolderPath = path.join(basePath, newFolderName);

  // Skip folders that are already renamed
  if (renameMap[oldName]) {
    console.log(`Skipping already renamed folder: ${folderName}`);
    return;
  }

  // Add to rename map
  renameMap[oldName] = newFolderName;

  if (newFolderName === folderName) {
    console.log(`No renaming needed for: ${folderName}`);
    return;
  }

  // Check if the target folder already exists
  if (fs.existsSync(newFolderPath)) {
    console.warn(`Warning: Directory already exists: ${newFolderPath}. Skipping rename.`);
    return;
  }

  // Rename the folder
  try {
    await renamePath(oldFolderPath, newFolderPath);
    console.log(`Renamed folder: ${oldFolderPath} -> ${newFolderPath}`);

    // Process JSON files within the folder
    const files = await fs.promises.readdir(newFolderPath);
    const jsonFiles = files.filter(file => file.endsWith('DataPack.json'));

    const fileProcessingOperations = jsonFiles.map(file => {
      return processJsonFiles(path.join(newFolderPath, file), newType, newSubType);
    });

    await Promise.all(fileProcessingOperations);
  } catch (err) {
    reportError(`Error renaming or processing folder: ${err}`);
  }
}

// Main function to start processing
async function startProcess(basePath) {
  try {
    emptyRenameMapFile();
    renameMap = {};
    basePath = path.join(basePath, 'IntegrationProcedure');
    // An export without this component type has nothing to rename; that is not an error.
    if (!fs.existsSync(basePath)) {
      console.log(`No IntegrationProcedure folder found at ${basePath}, nothing to rename.`);
      await saveRenameMap();
      return;
    }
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
    reportError(`Error processing folders: ${err}`);
  }
}

module.exports = {
  startProcess
};
