const dmUtils = require("./omniUtils/DataRaptor/drUtils.js");
const dmUtilsReferences = require("./omniUtils/DataRaptor/updateDrReferences.js");
const ipUtils = require("./omniUtils/IntegrationProcedure/ipUtils.js");
const ipUtilsReferences = require("./omniUtils/IntegrationProcedure/updateIpReferences.js");
const cardsUtils = require("./omniUtils/FlexCard/flexCardUtils.js");
const cardsUtilsReferences = require("./omniUtils/FlexCard/updateFlexCardReferences.js");
const omniUtils = require("./omniUtils/OmniScript/omniscriptUtils.js");
const omniUtilsReferences = require("./omniUtils/OmniScript/updateOmniScriptReferences.js");
const elementNames = require("./omniUtils/ElementNames/elementNames.js");

// Each function takes the DataPack root folder (for example "./vlocity"), the same
// argument the CLI commands take. Nothing runs until a function is called.
module.exports = {
  renameDataMappers: dmUtils.startProcess,
  renameIntegrationProcedures: ipUtils.startProcess,
  renameFlexCards: cardsUtils.startProcess,
  renameOmniScripts: omniUtils.startProcess,
  updateDataMapperReferences: dmUtilsReferences.startProcess,
  updateIntegrationProcedureReferences: ipUtilsReferences.startProcess,
  updateFlexCardReferences: cardsUtilsReferences.startProcess,
  updateOmniScriptReferences: omniUtilsReferences.startProcess,
  scanElementNames: elementNames.scanElementNames,
  updateElementNames: elementNames.updateElementNames,
};
