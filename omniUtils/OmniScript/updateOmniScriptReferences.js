const fs = require("fs");
const path = require("path");

// Load the rename map from renameMapOmni.json
const renameMapPath = path.resolve(
  process.cwd(),
  "./omniUtils/OmniScript/renameMapOmni.json"
);
let renameMap = {};

// Function to check and update Type, SubType, and Language in PropertySetConfig
function checkRenameMapOmni(jsonContent) {
  if (
    jsonContent.Type === "OmniScript" &&
    jsonContent.VlocityRecordSObjectType === "OmniProcessElement" &&
    jsonContent.PropertySetConfig
  ) {
    const { Type, Language } = jsonContent.PropertySetConfig;

    // Access "Sub Type" using bracket notation
    let SubType = jsonContent.PropertySetConfig["Sub Type"];

    // Combine Type, SubType, and Language (if present)
    const combined = `${Type}_${SubType}_${Language}`;

    // Check if the combined key exists in the rename map
    if (renameMap[combined]) {
      // console.log(`Match found in renameMapOmni for: ${combined}`);
      const newValues = renameMap[combined].split("_");

      // Update only Type, SubType, and Language
      jsonContent.PropertySetConfig.Type = newValues[0]; // First value is the Type

      if (newValues.length > 2) {
        // SubType is all values between first and last
        jsonContent.PropertySetConfig["Sub Type"] = newValues
          .slice(1, -1)
          .join("_");
        // Last value is Language
        jsonContent.PropertySetConfig.Language =
          newValues[newValues.length - 1];
      }

      return true;
    }
  }
  return false;
}

// Function to handle osName or omniType.Name splitting and renaming
function checkAndUpdateStateAction(stateAction) {
  let updated = false;

  function splitAndRename(value) {
    const combined = value.split("/").join("_"); // Split by '/' and join by '_'

    // Check the rename map for the transformed value
    const renamedValue = renameMap[combined];

    // If a match is found, transform it back from value1_value2_value3 to value1/value2/value3
    if (renamedValue) {
      return renamedValue.split("_").join("/"); // Transform it back to the original format
    }

    return null; // Return null if no match is found
  }

  function formatFlyoutLwc(value) {
    return value
      .replace(/\//g, "-")                // Replace slashes with hyphens
      .replace(/([A-Z])/g, "-$1")         // Insert hyphen before each uppercase letter
      .replace(/--+/g, "-")               // Replace any double hyphens with a single hyphen
      .replace(/^-/, "")                  // Remove leading hyphen if any
      .toLowerCase();                     // Convert to lowercase
  }

  // Check if osName exists and apply the split-and-rename logic
  if (stateAction.osName) {
    const newName = splitAndRename(stateAction.osName);
    if (newName) {
      // console.log(`Updating osName from ${stateAction.osName} to ${newName}`);
      stateAction.osName = newName;
      stateAction.flyoutLwc = formatFlyoutLwc(newName); // Set flyoutLwc with formatted value
      updated = true;
    }
  }

  // Check if omniType.Name exists and apply the split-and-rename logic
  if (stateAction.omniType && stateAction.omniType.Name) {
    const newName = splitAndRename(stateAction.omniType.Name);
    if (newName) {
        /*
      console.log(
        `Updating omniType.Name from ${stateAction.omniType.Name} to ${newName}`
      );*/
      stateAction.omniType.Name = newName;
      updated = true;
    }
  }

  return updated;
}

// Function to recursively traverse and update all nodes in the JSON object
function recursiveCheckAndUpdate(node) {
  if (typeof node !== "object" || node === null) return false;

  let updated = false;

  // Check if the current node has a stateAction with type or flyoutType as OmniScript
  if (node.stateAction) {
    if (
      node.stateAction.type === "OmniScript" ||
      node.stateAction.flyoutType === "OmniScripts"
    ) {
      updated = checkAndUpdateStateAction(node.stateAction);
    }
  }

  // Recursively process all child nodes
  for (const key in node) {
    if (node.hasOwnProperty(key)) {
      const value = node[key];

      // If the value is an object or array, recurse into it
      if (typeof value === "object" && value !== null) {
        updated = recursiveCheckAndUpdate(value) || updated;
      }
    }
  }

  return updated;
}

// Function to process JSON files
function processJsonFiles(basePath, callback) {
  fs.readdir(basePath, (err, files) => {
    if (err) return console.error(`Error reading directory: ${err}`);

    let processingOperations = [];

    files.forEach((file) => {
      const filePath = path.join(basePath, file);

      processingOperations.push(
        new Promise((resolve, reject) => {
          fs.stat(filePath, (err, stats) => {
            if (err) return reject(`Error stating file: ${err}`);

            if (stats.isDirectory()) {
              processJsonFiles(filePath, resolve); // Recursive call for subdirectories
            } else if (stats.isFile() && path.extname(file) === ".json") {
              fs.readFile(filePath, "utf8", (err, data) => {
                if (err) return reject(`Error reading file: ${err}`);

                let jsonContent;
                try {
                  jsonContent = JSON.parse(data);
                } catch (err) {
                  return reject(`Error parsing JSON: ${err}`);
                }

                // Check and update based on the rename map and the recursive condition
                const updated =
                  checkRenameMapOmni(jsonContent) ||
                  recursiveCheckAndUpdate(jsonContent);

                if (updated) {
                  fs.writeFile(
                    filePath,
                    JSON.stringify(jsonContent, null, 2),
                    (err) => {
                      if (err) return reject(`Error writing file: ${err}`);
                      resolve();
                    }
                  );
                } else {
                  resolve();
                }
              });
            } else {
              resolve();
            }
          });
        })
      );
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
function startProcess(basePath) {
  try {
    renameMap = JSON.parse(fs.readFileSync(renameMapPath, "utf8"));
  } catch (err) {
    console.error(
      `Could not found rename map json file: ${err}, the process will exit.`
    );
    process.exit(1);
  }
  let targetDirectories = [basePath + "/OmniScript/", basePath + "/FlexCard/"]; // Add more paths as needed
  let dirProcessingOperations = [];

  targetDirectories.forEach((directory) => {
    dirProcessingOperations.push(
      new Promise((resolve) => {
        processJsonFiles(directory, resolve);
      })
    );
  });

  Promise.all(dirProcessingOperations)
    .then(() => {
      console.log("JSON files have been updated based on the rename map.");
    })
    .catch((error) => {
      console.error("An error occurred during the process:", error);
    });
}

module.exports = {
  startProcess,
};
