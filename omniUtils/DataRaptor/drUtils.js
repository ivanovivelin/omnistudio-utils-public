const fs = require('fs');
const path = require('path');

// Load the existing rename map
const renameMapPath = './omniUtils/DataRaptor/renameMapDR.json';
let renameMap = {};

// Function to empty the rename map file
function emptyRenameMapFile() {
  try {
    // Write an empty object {} to the file to clear it
    fs.writeFileSync(renameMapPath, '{}', 'utf8');
    console.log(`Rename map file ${renameMapPath} has been emptied.`);
  } catch (err) {
    console.error(`Error emptying rename map file: ${err}`);
  }
}

// Load the existing rename map if it exists
function loadRenameMap() {
  try {
    if (fs.existsSync(renameMapPath)) {
      renameMap = JSON.parse(fs.readFileSync(renameMapPath, 'utf8'));
      console.log('Rename map loaded:', renameMap);
    }
  } catch (err) {
    console.error(`Error reading rename map: ${err}`);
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
function updateJsonContent(content, oldString, newString) {
  const contentString = JSON.stringify(content);

  // Update regular instances of the oldString
  let updatedContentString = contentString.split(oldString).join(newString);

  // Handle specific cases where the oldString is part of a filename
  const filenameRegex = new RegExp(`(${oldString}[^"]*)`, 'g');
  updatedContentString = updatedContentString.replace(filenameRegex, (match) => {
    const parts = match.split(oldString);
    return `${newString}${parts[1]}`;
  });

  return JSON.parse(updatedContentString);
}

// Process JSON content updates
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

        // Update the Name node within the JSON file
        if (updatedContent.Name) {
          updatedContent.Name = newString;
        }

        await fs.promises.writeFile(filePath, JSON.stringify(updatedContent, null, 2));
        console.log(`Updated JSON file: ${filePath}`);
      }
    });

    await Promise.all(processingOperations);
  } catch (err) {
    console.error(`Error processing JSON updates: ${err}`);
  }
}

// Rename files and directories
async function renameFiles(basePath, oldString, newString) {
  try {
    const files = await fs.promises.readdir(basePath);

    const renameOperations = files.map(async (file) => {
      const filePath = path.join(basePath, file);
      const newFilePath = path.join(basePath, file.split(oldString).join(newString));

      const stats = await fs.promises.stat(filePath);

      if (stats.isDirectory()) {
        await renameFiles(filePath, oldString, newString); // Recursively rename files
        if (file.includes(oldString)) {
          if (fs.existsSync(newFilePath)) {
            console.warn(`Warning: Directory already exists: ${newFilePath}. Skipping rename.`);
          } else {
            await fs.promises.rename(filePath, newFilePath);
            console.log(`Renamed directory: ${filePath} -> ${newFilePath}`);
          }
        }
      } else if (stats.isFile() && file.includes(oldString)) {
        if (fs.existsSync(newFilePath)) {
          console.warn(`Warning: File already exists: ${newFilePath}. Skipping rename.`);
        } else {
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

// Main function to start the process
async function startProcess(basePath) {
  try {
    const files = await fs.promises.readdir(basePath);

    const folderProcessingOperations = files.map(async (file) => {
      const filePath = path.join(basePath, file);
      const stats = await fs.promises.stat(filePath);

      // Only proceed if the folder contains an underscore and hasn't been renamed
      if (stats.isDirectory() && file.includes('_')) {
        const oldString = file;
        const newString = oldString.replace(/_/g, '');

        console.log(`Processing directory: ${oldString} -> ${newString}`);

        // Update JSON files and rename the folder
        await processJsonUpdates(filePath, oldString, newString);
        await renameFiles(filePath, oldString, newString);

        const newFilePath = path.join(basePath, newString);

        if (fs.existsSync(newFilePath)) {
          console.warn(`Warning: Directory already exists: ${newFilePath}. Skipping rename.`);
        } else {
          await fs.promises.rename(filePath, newFilePath);
          console.log(`Renamed directory: ${filePath} -> ${newFilePath}`);

          // Update the renameMap and save it
          renameMap[oldString] = newString;
          await saveRenameMap();
        }
      } else {
        console.log(`Skipping folder: ${file}`);
      }
    });

    await Promise.all(folderProcessingOperations);
  } catch (err) {
    console.error(`Error processing folders: ${err}`);
  }
}

// Start the process with the base path
let basePath = process.argv[2] || './vlocity'; // Set a default path or handle it appropriately
let finalPath = basePath + '/DataRaptor/';
emptyRenameMapFile();  // Ensure the map file is emptied at the start
startProcess(finalPath);

module.exports = {
  startProcess
};
