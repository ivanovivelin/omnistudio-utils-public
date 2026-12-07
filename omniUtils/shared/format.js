// VBT exports OmniStudio components in one of two formats, with the same folder layout and the
// same JSON inside the property fields, but different field names:
//  - Core: standard objects (OmniProcess, OmniProcessElement, OmniUiCard, OmniDataTransform).
//  - Package: the managed package's objects (vlocity_cmt, vlocity_ins, ...), written by VBT with the
//    namespace replaced by %vlocity_namespace% (OmniScript__c, Element__c, VlocityCard__c, DRBundle__c).
// The mappings below come from VBT's lib/platformObjectMappings.yaml.

const NS = '%vlocity_namespace%__';

const CORE = {
  name: 'core',
  type: 'Type',
  subType: 'SubType',
  language: 'Language',
  propertySet: 'PropertySetConfig',
  processKey: 'OmniProcessKey',
  elementSObject: 'OmniProcessElement'
};

const PACKAGE = {
  name: 'package',
  type: `${NS}Type__c`,
  subType: `${NS}SubType__c`,
  language: `${NS}Language__c`,
  propertySet: `${NS}PropertySet__c`,
  processKey: `${NS}ProcedureKey__c`,
  elementSObject: `${NS}Element__c`
};

// Folders VBT writes FlexCards to: FlexCard for Core (OmniUiCard), VlocityCard for the package.
const CARD_FOLDERS = ['FlexCard', 'VlocityCard'];

// Returns the field names for the format of an exported record.
function formatOf(record) {
  const sObjectType = record && record.VlocityRecordSObjectType;
  return typeof sObjectType === 'string' && sObjectType.startsWith(NS) ? PACKAGE : CORE;
}

module.exports = {
  NS,
  CORE,
  PACKAGE,
  CARD_FOLDERS,
  formatOf
};
