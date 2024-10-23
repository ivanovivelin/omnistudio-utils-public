#!/usr/bin/env node
const { program } = require("commander");
const path = require("path");
const { exec } = require("child_process");

program
  .version("1.0.16")
  .description("An OmniStudio utility CLI for executing renaming tasks");

function executeScript(scriptRelativePath, basePath) {
  const scriptPath = path.join(__dirname, scriptRelativePath);
  exec(`node ${scriptPath} "${basePath}"`, (error, stdout, stderr) => {
    if (error) {
      console.error(`exec error: ${error}`);
      return;
    }
    console.log(`stdout: ${stdout}`);
    if (stderr) {
      console.error(`stderr: ${stderr}`);
    }
  });
}

program
  .command("rename-dm <basePath>")
  .description("Run command to rename DataMappers")
  .action((basePath) => {
    executeScript("../omniUtils/DataRaptor/drUtils.js", basePath);
  });

program
  .command("rename-ip <basePath>")
  .description("Run command to rename IntegrationProcedures")
  .action((basePath) => {
    executeScript("../omniUtils/IntegrationProcedure/ipUtils.js", basePath);
  });

program
  .command("rename-flex-cards <basePath>")
  .description("Run command to rename FlexCards")
  .action((basePath) => {
    executeScript("../omniUtils/FlexCard/flexCardUtils.js", basePath);
  });

program
  .command("rename-omniscripts <basePath>")
  .description("Run command to rename OmniScripts")
  .action((basePath) => {
    executeScript("../omniUtils/OmniScript/omniscriptUtils.js", basePath);
  });

program
  .command("update-dm-references <basePath>")
  .description("Run command to fix DataMappers references after renaming")
  .action((basePath) => {
    executeScript("../omniUtils/DataRaptor/updateDrReferences.js", basePath);
  });

program
  .command("update-ip-references <basePath>")
  .description("Run command to fix IntegrationProcedures references after renaming")
  .action((basePath) => {
    executeScript("../omniUtils/IntegrationProcedure/updateIpReferences.js", basePath);
  });

program
  .command("update-flexcards-references <basePath>")
  .description("Run command to fix FlexCards references after renaming")
  .action((basePath) => {
    executeScript("../omniUtils/FlexCard/updateFlexCardReferences.js", basePath);
  });

program
  .command("update-omniscripts-references <basePath>")
  .description("Run command to fix OmniScripts references after renaming")
  .action((basePath) => {
    executeScript("../omniUtils/OmniScript/updateOmniScriptReferences.js", basePath);
  });

program.parse(process.argv);
