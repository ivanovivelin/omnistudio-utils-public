const dmUtils = require("./omniUtils/DataRaptor/drUtils.js");
const ipUtils = require("./omniUtils/IntegrationProcedure/ipUtils.js");
const cardsUtils = require("./omniUtils/FlexCard/flexCardUtils.js");
const omniUtils = require("./omniUtils/OmniScript/omniscriptUtils.js");

module.exports = {
  renameDataMappers: dmUtils.startProcess("./vlocity/DataRaptor"),
  renameIntegrationProcedures: ipUtils.startProcess("./vlocity/IntegrationProcedure"),
  renameFlexCards: cardsUtils.startProcess("./vlocity/FlexCard"),
  renameOmniScripts: omniUtils.startProcess("./vlocity/OmniScript"),
};
