#!/usr/bin/env node
const { program } = require("commander");
const path = require("path");
const { exec } = require("child_process");

program
  .version("1.0.0")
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
  .command("rename-dr <basePath>")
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

program.parse(process.argv);
