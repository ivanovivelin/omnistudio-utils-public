const fs = require('fs');
const path = require('path');
const { renamePath } = require('../shared/fileSystem.js');
const { reportError } = require('../shared/dataPack.js');
const { createNameReplacer, renameInComponent, identityMap } = require('../shared/nameReplacer.js');
const { CARD_FOLDERS } = require('../shared/format.js');

// Load the existing rename map if it exists
// const renameMapFilePath = './omniUtils/FlexCard/renameMapFlexCard.json';
const renameMapPath = path.resolve(process.cwd(), './omniUtils/FlexCard/renameMapFlexCard.json');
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

// Process JSON files in directories to update content
async function processJsonUpdates(basePath, rename) {
  try {
    const files = await fs.promises.readdir(basePath);

    const processingOperations = files.map(async (file) => {
      const filePath = path.join(basePath, file);
      const stats = await fs.promises.stat(filePath);

      if (stats.isDirectory()) {
        await processJsonUpdates(filePath, rename);
      } else if (stats.isFile() && path.extname(file) === '.json' && file.includes('DataPack.json')) {
        const data = await fs.promises.readFile(filePath, 'utf8');
        const jsonContent = JSON.parse(data);
        const updatedContent = renameInComponent(jsonContent, { ...rename, fileNames: new Set(files) });
        await fs.promises.writeFile(filePath, JSON.stringify(updatedContent, null, 2));
        console.log(`Updated JSON file: ${filePath}`);
      }
    });

    await Promise.all(processingOperations);
  } catch (err) {
    reportError(`Error processing JSON updates: ${err}`);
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
            await renamePath(filePath, newFilePath);
            console.log(`Renamed directory: ${filePath} -> ${newFilePath}`);
          }
        }
      } else if (stats.isFile()) {
        if (filePath !== newFilePath) {
          await renamePath(filePath, newFilePath);
          console.log(`Renamed file: ${filePath} -> ${newFilePath}`);
        }
      }
    });

    await Promise.all(renameOperations);
  } catch (err) {
    reportError(`Error renaming files: ${err}`);
  }
}

// Main process to handle folder renaming
async function startProcess(basePath) {
  try {
    emptyRenameMapFile();
    renameMap = {};

    // Cards are in FlexCard/ on Core and in VlocityCard/ in the package; an export may have either or both.
    const cardFolders = CARD_FOLDERS.map((folder) => path.join(basePath, folder)).filter((folder) => fs.existsSync(folder));
    // An export without cards has nothing to rename; that is not an error.
    if (cardFolders.length === 0) {
      console.log(`No ${CARD_FOLDERS.join(' or ')} folder found in ${basePath}, nothing to rename.`);
      await saveRenameMap();
      return;
    }

    // Decide every rename before changing any file. A folder whose target already exists is
    // left untouched and mapped to itself, so its references keep the old name.
    const plannedRenames = []; // { folder, oldString, newString }
    const namesWithUnderscores = [];
    for (const cardFolder of cardFolders) {
      const entries = await fs.promises.readdir(cardFolder, { withFileTypes: true });
      entries.filter((entry) => entry.isDirectory()).forEach(({ name }) => {
        if (!name.includes('_')) {
          console.log(`No renaming needed for: ${name}`);
          return;
        }
        namesWithUnderscores.push(name);
        const newString = name.replace(/_/g, ''); // Remove underscores for new name
        if (fs.existsSync(path.join(cardFolder, newString))) {
          console.warn(`Warning: Target directory already exists: ${path.join(cardFolder, newString)}. Skipping rename of ${name}; references to it will not be updated.`);
          renameMap[name] = name;
        } else {
          plannedRenames.push({ folder: cardFolder, oldString: name, newString });
        }
      });
    }

    // Every other card name is mapped to itself, so only this card's own name changes
    // and a shorter name never replaces the start of a longer one.
    const otherNames = identityMap(namesWithUnderscores);

    const folderProcessingOperations = plannedRenames.map(async ({ folder, oldString, newString }) => {
      const filePath = path.join(folder, oldString);
      const newFilePath = path.join(folder, newString);
      const rename = {
        replaceNames: createNameReplacer({ ...otherNames, [oldString]: newString }, { wholeName: true }),
        renameFile: (file) => file.replace(oldString, newString), // the same as renameFiles
        oldName: oldString,
        newName: newString
      };

      console.log(`Processing directory: ${oldString} -> ${newString}`);

      try {
        await processJsonUpdates(filePath, rename);
        await renameFiles(filePath, oldString, newString);
        await renamePath(filePath, newFilePath);
        console.log(`Renamed directory: ${filePath} -> ${newFilePath}`);
        renameMap[oldString] = newString;
      } catch (err) {
        reportError(`Error renaming ${oldString}: ${err}`);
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
