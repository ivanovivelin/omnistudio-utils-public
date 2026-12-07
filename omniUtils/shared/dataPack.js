const fs = require('fs');
const path = require('path');

// Logs an error and makes the process exit with a non-zero code when it finishes,
// so scripts and CI can tell that a command did not complete cleanly.
function reportError(...args) {
  console.error(...args);
  process.exitCode = 1;
}

// Reads and parses the *_DataPack.json file in a component folder. Returns null if there is none.
async function readDataPack(folderPath) {
  const files = await fs.promises.readdir(folderPath);
  const dataPackFile = files.find((file) => file.endsWith('DataPack.json'));
  if (!dataPackFile) {
    return null;
  }
  return JSON.parse(await fs.promises.readFile(path.join(folderPath, dataPackFile), 'utf8'));
}

function removeUnderscores(value) {
  return value.replace(/_/g, '');
}

// The folder or file name VBT uses for a name: characters other than letters, digits, "_" and "-"
// become "-" (same steps as DataPacksExpand.generateFolderOrFilename in VBT; accents are
// stripped here instead of transliterated with unidecode).
function vbtFolderName(name) {
  return name
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/%vlocity_namespace%__/g, '')
    .replace('\\', '-')
    .replace(/[^A-Za-z0-9/_\-]+/g, '-')
    .replace(/[-]+/g, '-')
    .replace(/[-_]+_/g, '_')
    .replace(/[-]+\/[-]+/g, '/')
    .replace(/^[-_\\/]+/, '')
    .replace(/[-_\\/]+$/, '');
}

module.exports = {
  reportError,
  readDataPack,
  removeUnderscores,
  vbtFolderName
};
