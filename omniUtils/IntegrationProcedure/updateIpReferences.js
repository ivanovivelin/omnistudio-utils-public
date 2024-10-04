const fs = require('fs');
const path = require('path');

// Load the rename map
const renameMapPath = './omniUtils/IntegrationProcedure/renameMapIP.json'; // Adjust the path as needed
let renameMap = {};

try {
  renameMap = JSON.parse(fs.readFileSync(renameMapPath, 'utf8'));
} catch (err) {
  console.error(`Error reading rename map: ${err}`);
  process.exit(1);
}

// Define the paths to evaluate in the JSON structure
const evaluationPaths = [
  'PropertySetConfig.integrationProcedureKey',
  'DataSourceConfig.dataSource.value.ipMethod',
  'dataSource.value.ipMethod'
];

// Function to evaluate and update JSON based on defined paths
function evaluateAndUpdateJson(obj, paths) {
  let updated = false;

  paths.forEach((path) => {
    const pathParts = path.split('.');
    let current = obj;

    // Traverse the JSON structure based on the path
    for (let i = 0; i < pathParts.length - 1; i++) {
      if (current[pathParts[i]] !== undefined) {
        current = current[pathParts[i]];
      } else {
        return; // Path does not exist in this object, skip to next path
      }
    }

    // Check the final part of the path
    const finalPart = pathParts[pathParts.length - 1];
    if (current[finalPart] !== undefined && renameMap[current[finalPart]]) {
      current[finalPart] = renameMap[current[finalPart]];
      updated = true;
    }
  });

  return updated;
}

// Function to process JSON files
function processJsonFiles(basePath, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let processingOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);

      processingOperations.push(new Promise((resolve, reject) => {
        fs.stat(filePath, (err, stats) => {
          if (err) return reject(`Error stating file: ${err}`);

          if (stats.isDirectory()) {
            processJsonFiles(filePath, resolve);
          } else if (stats.isFile() && path.extname(file) === '.json') {
            fs.readFile(filePath, 'utf8', (err, data) => {
              if (err) return reject(`Error reading file: ${err}`);

              let jsonContent;
              try {
                jsonContent = JSON.parse(data);
              } catch (err) {
                return reject(`Error parsing JSON: ${err}`);
              }

              const updated = evaluateAndUpdateJson(jsonContent, evaluationPaths);

              if (updated) {
                fs.writeFile(filePath, JSON.stringify(jsonContent, null, 2), (err) => {
                  if (err) return reject(`Error writing file: ${err}`);
                  resolve();
                });
              } else {
                resolve();
              }
            });
          } else {
            resolve();
          }
        });
      }));
    });

    Promise.all(processingOperations)
      .then(() => {
        if (callback) callback();
      })
      .catch((error) => {
        console.error(error);
      });
  });
}

// Main function to start the process
function startProcess(targetDirectories) {
  let dirProcessingOperations = [];

  targetDirectories.forEach((directory) => {
    dirProcessingOperations.push(new Promise((resolve) => {
      processJsonFiles(directory, resolve);
    }));
  });

  Promise.all(dirProcessingOperations)
    .then(() => {
      console.log('JSON files have been updated based on the rename map.');
    })
    .catch((error) => {
      console.error('An error occurred during the process:', error);
    });
}

// Run the script on the desired directories
const targetDirectories = ['./vlocity/FlexCard/', './vlocity/OmniScript/', './vlocity/IntegrationProcedure/']; // Replace with actual paths
startProcess(targetDirectories);