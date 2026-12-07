#!/usr/bin/env node
const { program } = require("commander");
const { version } = require("../package.json");
const dmUtils = require("../omniUtils/DataRaptor/drUtils.js");
const dmUtilsReference = require("../omniUtils/DataRaptor/updateDrReferences.js");

const flexCardUtils = require("../omniUtils/FlexCard/flexCardUtils.js");
const flexCardUtilsReference = require("../omniUtils/FlexCard/updateFlexCardReferences.js");

const ipUtils = require("../omniUtils/IntegrationProcedure/ipUtils.js");
const ipUtilsReferences = require("../omniUtils/IntegrationProcedure/updateIpReferences.js");

const omniUtils = require("../omniUtils/OmniScript/omniscriptUtils.js");
const omniUtilsReferences = require("../omniUtils/OmniScript/updateOmniScriptReferences.js");

const elementNames = require("../omniUtils/ElementNames/elementNames.js");

program
  .version(version)
  .description("An OmniStudio utility CLI for executing renaming tasks");

program
  .command("rename-dm <basePath>")
  .description("Run command to rename DataMappers")
  .action((basePath) => {
    dmUtils.startProcess(basePath);
  });

program
  .command("rename-ip <basePath>")
  .description("Run command to rename IntegrationProcedures")
  .action((basePath) => {
    ipUtils.startProcess(basePath);
  });

program
  .command("rename-flex-cards <basePath>")
  .description("Run command to rename FlexCards")
  .action((basePath) => {
    flexCardUtils.startProcess(basePath);
  });

program
  .command("rename-omniscripts <basePath>")
  .description("Run command to rename OmniScripts")
  .action((basePath) => {
    omniUtils.startProcess(basePath);
  });

program
  .command("update-dm-references <basePath>")
  .description("Run command to fix DataMappers references after renaming")
  .action((basePath) => {
    dmUtilsReference.startProcess(basePath);
  });

program
  .command("update-ip-references <basePath>")
  .description("Run command to fix IntegrationProcedures references after renaming")
  .action((basePath) => {
    ipUtilsReferences.startProcess(basePath);
  });

program
  .command("update-flex-cards-references <basePath>")
  .description("Run command to fix FlexCards references after renaming")
  .action((basePath) => {
    flexCardUtilsReference.startProcess(basePath);
  });

program
  .command("update-omniscripts-references <basePath>")
  .description("Run command to fix OmniScripts references after renaming")
  .action((basePath) => {
    omniUtilsReferences.startProcess(basePath);
  });

program
  .command("scan-element-names <basePath>")
  .description("List OmniScript and IntegrationProcedure elements whose names contain spaces or special characters")
  .action((basePath) => {
    elementNames.scanElementNames(basePath);
  });

program
  .command("update-element-names <basePath>")
  .description("Remove spaces and special characters from OmniScript and IntegrationProcedure element names and update references to them")
  .action((basePath) => {
    elementNames.updateElementNames(basePath);
  });

program.parse(process.argv);
