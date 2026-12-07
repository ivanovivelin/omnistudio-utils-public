const fs = require('fs');
const path = require('path');
const { renamePath } = require('../shared/fileSystem.js');
const { reportError, readDataPack, removeUnderscores } = require('../shared/dataPack.js');
const { formatOf } = require('../shared/format.js');

// Load the existing rename map if it exists
// const renameMapFilePath = './omniUtils/OmniScript/renameMapOmni.json';
const renameMapPath = path.resolve(process.cwd(), './omniUtils/OmniScript/renameMapOmni.json');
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

// Function to update JSON content (for DataPack.json)
function updateJsonContent(content, newType, newSubType) {
  const fields = formatOf(content);
  content[fields.type] = newType;
  content[fields.subType] = newSubType;

  return content;
}

// Function to check and update lwcName in any JSON file
function checkAndUpdateLwcName(content) {
  // PropertySetConfig on Core, %vlocity_namespace%__PropertySet__c in the package
  const propertySet = content[formatOf(content).propertySet];
  if (propertySet && typeof propertySet === 'object' && typeof propertySet.lwcName === 'string') {
    let lwcName = propertySet.lwcName;
    // If lwcName starts with 'cf' (a FlexCard), remove underscores
    if (lwcName.startsWith('cf')) {
      propertySet.lwcName = lwcName.replace(/_/g, '');
    }
  }
}

// Process individual JSON files (for all JSON files)
async function processJsonFiles(filePath, newType, newSubType, isDataPack = false) {
  try {
    const data = await fs.promises.readFile(filePath, 'utf8');
    let jsonContent = JSON.parse(data);
    const originalContent = JSON.stringify(jsonContent);

    // Only update Type and SubType for DataPack.json files
    if (isDataPack) {
      jsonContent = updateJsonContent(jsonContent, newType, newSubType);
    }

    // Check and update lwcName for any JSON file
    checkAndUpdateLwcName(jsonContent);

    // Leave the file (and its formatting) alone when nothing in it changed
    if (JSON.stringify(jsonContent) === originalContent) {
      return;
    }

    await fs.promises.writeFile(filePath, JSON.stringify(jsonContent, null, 2));
    console.log(`Updated JSON file: ${filePath}`);
  } catch (err) {
    reportError(`Error processing JSON file (${filePath}): ${err}`);
  }
}

// Process folder and its contents
async function processFolder(basePath, folderName) {
  const oldFolderPath = path.join(basePath, folderName);

  // Type, SubType and Language come from the DataPack, not the folder name, because Type and
  // SubType may contain underscores. The unique name is Type_SubType_Language, so underscores
  // are removed from Type and SubType and the separators are kept. Language is not changed.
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
  const language = dataPack && dataPack[fields.language];
  if (!type || !subType || !language) {
    reportError(`No DataPack.json with Type, SubType and Language found in ${oldFolderPath}. Skipping it.`);
    return;
  }

  const oldName = `${type}_${subType}_${language}`;
  const newType = removeUnderscores(type);
  const newSubType = removeUnderscores(subType);
  const newFolderName = `${newType}_${newSubType}_${language}`;

  // Skip already renamed folders
  if (renameMap[oldName]) {
    console.log(`Skipping already renamed folder: ${folderName}`);
    return;
  }

  const newFolderPath = path.join(basePath, newFolderName);
  const needsRename = newFolderName !== folderName;

  // Check if the target folder already exists
  if (needsRename && fs.existsSync(newFolderPath)) {
    console.warn(`Warning: Directory already exists: ${newFolderPath}. Skipping rename.`);
    renameMap[oldName] = newFolderName;
    return;
  }

  // Rename the folder
  try {
    if (needsRename) {
      await renamePath(oldFolderPath, newFolderPath);
      console.log(`Renamed folder: ${oldFolderPath} -> ${newFolderPath}`);
    }

    // Process JSON files within the folder (all .json files)
    const files = await fs.promises.readdir(newFolderPath);
    const jsonFiles = files.filter(file => file.endsWith('.json')); // All .json files

    const fileProcessingOperations = jsonFiles.map(file => {
      const filePath = path.join(newFolderPath, file);
      const isDataPack = file.endsWith('DataPack.json'); // Identify DataPack.json

      // Process each file accordingly
      return processJsonFiles(filePath, newType, newSubType, isDataPack);
    });

    await Promise.all(fileProcessingOperations);

    // Add the folder to the rename map (saved once, at the end of startProcess)
    renameMap[oldName] = newFolderName;
  } catch (err) {
    reportError(`Error renaming or processing folder: ${err}`);
  }
}

// Main function to start processing
async function startProcess(basePath) {
  try {
    emptyRenameMapFile();
    renameMap = {};
    basePath = path.join(basePath, 'OmniScript');
    // An export without this component type has nothing to rename; that is not an error.
    if (!fs.existsSync(basePath)) {
      console.log(`No OmniScript folder found at ${basePath}, nothing to rename.`);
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
  } catch (err) {
    reportError(`Error processing folders: ${err}`);
  }

  // Written once, after every folder is done, so no entry is lost to overlapping writes.
  await saveRenameMap();
}

module.exports = {
  startProcess
};
