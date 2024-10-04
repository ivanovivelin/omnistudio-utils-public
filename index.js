const drUtils = require("./omniUtils/DataRaptor/drUtils.js");
const ipUtils = require("./omniUtils/IntegrationProcedure/ipUtils.js");
const cardsUtils = require("./omniUtils/FlexCard/flexCardUtils.js");
const omniUtils = require("./omniUtils/OmniScript/omniscriptUtils.js");

module.exports = {
  renameDataRaptor: drUtils.startProcess("./vlocity/DataRaptor"),
  renameIP: ipUtils.startProcess("./vlocity/IntegrationProcedure"),
  renameCards: cardsUtils.startProcess("./vlocity/FlexCard"),
  renameOmniScripts: omniUtils.startProcess("./vlocity/OmniScript"),
};
