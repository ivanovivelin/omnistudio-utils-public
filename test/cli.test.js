// Smoke test for the CLI on a small synthetic export (Core and package formats).
// Runs on Windows, macOS and Linux: paths are built with path.join, the CLI is started without a
// shell, and the work folder has a space in its name, like many Windows user folders.
// Run with: npm test   (tests bin/cli.js, and dist/cli.js too when it has been built)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const CLIS = [path.join('bin', 'cli.js'), path.join('dist', 'cli.js')]
  .map((cli) => path.resolve(__dirname, '..', cli))
  .filter((cli) => fs.existsSync(cli));
const NS = '%vlocity_namespace%__';

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function run(cli, cwd, command) {
  const result = spawnSync(process.execPath, [cli, command, 'vlocity'], { cwd, encoding: 'utf8' });
  return { code: result.status, output: `${result.stdout}${result.stderr}` };
}

// Builds the export: Core FlexCards whose names share a prefix, and package components where a
// Data Mapper name has spaces, an IP Type has an underscore, and element names have special characters.
function createExport(root) {
  const v = path.join(root, 'vlocity');

  // Core FlexCards: ES_Card refers to ES_Card_WithDR, whose name starts with "ES_Card"
  writeJson(path.join(v, 'FlexCard', 'ES_Card', 'ES_Card_DataPack.json'), {
    Name: 'ES_Card', PropertySetConfig: 'ES_Card.json', VlocityRecordSObjectType: 'OmniUiCard',
    VlocityRecordSourceKey: 'OmniUiCard/ES_Card'
  });
  writeJson(path.join(v, 'FlexCard', 'ES_Card', 'ES_Card.json'), {
    lwc: { DeveloperName: 'cfES_Card_1_Demo' }, states: [{ childCards: ['ES_Card_WithDR'] }]
  });
  writeJson(path.join(v, 'FlexCard', 'ES_Card_WithDR', 'ES_Card_WithDR_DataPack.json'), {
    Name: 'ES_Card_WithDR', PropertySetConfig: 'ES_Card_WithDR.json', VlocityRecordSObjectType: 'OmniUiCard',
    VlocityRecordSourceKey: 'OmniUiCard/ES_Card_WithDR'
  });
  writeJson(path.join(v, 'FlexCard', 'ES_Card_WithDR', 'ES_Card_WithDR.json'), { lwc: { DeveloperName: 'cfES_Card_WithDR_1_Demo' } });

  // Package Data Mapper with spaces: VBT writes it to a folder with "-" instead of spaces
  const drFolder = path.join(v, 'DataRaptor', 'GET-Accounts-from-Root_Id');
  writeJson(path.join(drFolder, 'GET-Accounts-from-Root_Id_DataPack.json'), {
    Name: 'GET Accounts from Root_Id', [`${NS}DRMapName__c`]: 'GET Accounts from Root_Id',
    [`${NS}DRMapItem__c`]: 'GET-Accounts-from-Root_Id_Mappings.json',
    VlocityRecordSObjectType: `${NS}DRBundle__c`, VlocityRecordSourceKey: `${NS}DRBundle__c/GET Accounts from Root_Id`
  });
  writeJson(path.join(drFolder, 'GET-Accounts-from-Root_Id_Mappings.json'), [
    { Name: 'GET Accounts from Root_Id', [`${NS}MapId__c`]: 'GET Accounts from Root_IdCustom1', VlocityRecordSObjectType: `${NS}DRMapItem__c` }
  ]);

  // Package FlexCard whose ParentID__c is the key of a card that is not in the export and whose
  // name starts with this card's name
  writeJson(path.join(v, 'VlocityCard', 'sfi_Asset', 'sfi_Asset_DataPack.json'), {
    Name: 'sfi_Asset', [`${NS}Definition__c`]: 'sfi_Asset.json', [`${NS}GlobalKey__c`]: 'sfi_Asset/Salesforce/1/111',
    [`${NS}ParentID__c`]: 'sfi_AssetContainer/Vlocity/1/222', VlocityRecordSObjectType: `${NS}VlocityCard__c`,
    VlocityRecordSourceKey: `${NS}VlocityCard__c/sfi_Asset`
  });
  writeJson(path.join(v, 'VlocityCard', 'sfi_Asset', 'sfi_Asset.json'), { lwc: { DeveloperName: 'cfSfi_Asset_1_Salesforce' } });

  // Package IP: Type "COM_Demo", SubType "Get_Data"; elements with special characters in their names
  const ipFolder = path.join(v, 'IntegrationProcedure', 'COM_Demo_Get_Data');
  const ipKey = `${NS}OmniScript__c/COM_Demo/Get_Data/Procedure`;
  writeJson(path.join(ipFolder, 'COM_Demo_Get_Data_DataPack.json'), {
    Name: 'Get Data', [`${NS}Type__c`]: 'COM_Demo', [`${NS}SubType__c`]: 'Get_Data', [`${NS}Language__c`]: 'Procedure',
    [`${NS}ProcedureKey__c`]: 'COM_Demo_Get_Data', [`${NS}IsProcedure__c`]: true,
    [`${NS}Element__c`]: ['COM_Demo_Get_Data_Element_DR-Get-Accounts.json', 'COM_Demo_Get_Data_Element_Response.json'],
    VlocityRecordSObjectType: `${NS}OmniScript__c`, VlocityRecordSourceKey: ipKey
  });
  const element = (name, propertySet) => ({
    Name: name, [`${NS}PropertySet__c`]: propertySet, VlocityRecordSObjectType: `${NS}Element__c`,
    [`${NS}OmniScriptId__c`]: { Name: 'Get Data', VlocityDataPackType: 'VlocityMatchingKeyObject', VlocityMatchingRecordSourceKey: ipKey },
    VlocityRecordSourceKey: `${NS}Element__c/${ipKey}/${name}`
  });
  writeJson(path.join(ipFolder, 'COM_Demo_Get_Data_Element_DR-Get-Accounts.json'),
    element('DR - Get Accounts', { bundle: 'GET Accounts from Root_Id', label: 'DR - Get Accounts' }));
  writeJson(path.join(ipFolder, 'COM_Demo_Get_Data_Element_Response.json'),
    element('Response', { additionalOutput: { accounts: '%DR - Get Accounts:Accounts%' }, chainedIP: 'COM_Demo_Get_Data_Fields' }));

  return v;
}

for (const CLI of CLIS) {
const name = path.relative(path.resolve(__dirname, '..'), CLI);

test(`${name}: renames components and updates references in Core and package exports`, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'omni utils test '));
  try {
    const v = createExport(root);
    const commands = ['rename-dm', 'rename-ip', 'rename-flex-cards', 'rename-omniscripts', 'update-dm-references',
      'update-ip-references', 'update-flex-cards-references', 'update-omniscripts-references', 'update-element-names'];
    commands.forEach((command) => {
      const { code, output } = run(CLI, root, command);
      assert.strictEqual(code, 0, `${command} failed:\n${output}`);
    });

    // FlexCards: the longer name is not cut short by the shorter one
    const card = readJson(path.join(v, 'FlexCard', 'ESCard', 'ESCard.json'));
    assert.deepStrictEqual(card.states[0].childCards, ['ESCardWithDR']);
    assert.strictEqual(card.lwc.DeveloperName, 'cfESCard_1_Demo');
    assert.ok(fs.existsSync(path.join(v, 'FlexCard', 'ESCardWithDR', 'ESCardWithDR_DataPack.json')));

    // Data Mapper: spaces and underscores removed; folder, files, items and links follow
    const drFolder = path.join(v, 'DataRaptor', 'GETAccountsfromRootId');
    const dr = readJson(path.join(drFolder, 'GETAccountsfromRootId_DataPack.json'));
    assert.strictEqual(dr.Name, 'GETAccountsfromRootId');
    assert.strictEqual(dr[`${NS}DRMapName__c`], 'GETAccountsfromRootId');
    assert.strictEqual(dr[`${NS}DRMapItem__c`], 'GETAccountsfromRootId_Mappings.json');
    const mapping = readJson(path.join(drFolder, 'GETAccountsfromRootId_Mappings.json'))[0];
    assert.strictEqual(mapping.Name, 'GETAccountsfromRootId');
    assert.strictEqual(mapping[`${NS}MapId__c`], 'GETAccountsfromRootIdCustom1');

    // Package FlexCard: own key and file link renamed, another card's key left alone, LWC name capitalized
    const pkgCardFolder = path.join(v, 'VlocityCard', 'sfiAsset');
    const pkgCard = readJson(path.join(pkgCardFolder, 'sfiAsset_DataPack.json'));
    assert.strictEqual(pkgCard[`${NS}GlobalKey__c`], 'sfiAsset/Salesforce/1/111');
    assert.strictEqual(pkgCard[`${NS}Definition__c`], 'sfiAsset.json');
    assert.strictEqual(pkgCard[`${NS}ParentID__c`], 'sfi_AssetContainer/Vlocity/1/222');
    assert.strictEqual(readJson(path.join(pkgCardFolder, 'sfiAsset.json')).lwc.DeveloperName, 'cfSfiAsset_1_Salesforce');

    // IP: Type and SubType cleaned separately; key updated; references to it and from it updated
    const ipFolder = path.join(v, 'IntegrationProcedure', 'COMDemo_GetData');
    const ip = readJson(path.join(ipFolder, 'COM_Demo_Get_Data_DataPack.json'));
    assert.strictEqual(ip[`${NS}Type__c`], 'COMDemo');
    assert.strictEqual(ip[`${NS}SubType__c`], 'GetData');
    assert.strictEqual(ip[`${NS}ProcedureKey__c`], 'COMDemo_GetData');

    // Elements: renamed, merge field updated, label kept, Data Mapper reference updated,
    // and the IP that is not in the export keeps its full name
    const drElement = readJson(path.join(ipFolder, 'COM_Demo_Get_Data_Element_DR-Get-Accounts.json'));
    assert.strictEqual(drElement.Name, 'DRGetAccounts');
    assert.strictEqual(drElement[`${NS}PropertySet__c`].label, 'DR - Get Accounts');
    assert.strictEqual(drElement[`${NS}PropertySet__c`].bundle, 'GETAccountsfromRootId');
    const response = readJson(path.join(ipFolder, 'COM_Demo_Get_Data_Element_Response.json'));
    assert.strictEqual(response[`${NS}PropertySet__c`].additionalOutput.accounts, '%DRGetAccounts:Accounts%');
    assert.strictEqual(response[`${NS}PropertySet__c`].chainedIP, 'COM_Demo_Get_Data_Fields');

    // Rename maps are written under the folder the commands run from
    assert.ok(fs.existsSync(path.join(root, 'omniUtils', 'ElementNames', 'elementRenameMap.json')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test(`${name}: exits with code 1 when a file is not valid JSON`, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'omni utils test '));
  try {
    const v = createExport(root);
    fs.writeFileSync(path.join(v, 'IntegrationProcedure', 'COM_Demo_Get_Data', 'broken.json'), '{ broken');
    assert.strictEqual(run(CLI, root, 'scan-element-names').code, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
}
