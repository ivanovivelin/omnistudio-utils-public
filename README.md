# omnistudio-utils

A command-line tool that renames OmniStudio components in a local VBT export so their unique names contain no underscores, spaces or special characters, then updates every reference to them. Use it to prepare components for the Metadata API, or for a move to OmniStudio on standard (Core) objects. It also cleans up OmniScript and Integration Procedure element names.

Everything happens on files you have already exported with VBT (Vlocity Build Tool) or IDX Workbench. When you are done, you deploy the updated files with VBT.

Works on **Windows, macOS and Linux**, with exports in either format:

| Export format | Objects | FlexCard folder |
|---------------|---------|-----------------|
| Core (standard objects) | OmniProcess, OmniProcessElement, OmniUiCard, OmniDataTransform | `FlexCard` |
| Managed package (`vlocity_cmt`, `vlocity_ins`, ...) | OmniScript\_\_c, Element\_\_c, VlocityCard\_\_c, DRBundle\_\_c | `VlocityCard` |

The format is detected from each DataPack, so an export can contain both.

> Disclaimer: this is not an official Salesforce tool. It is provided as is; use it at your own risk, and keep a copy of your export (for example in git) before running it.

## Contents

- [Requirements](#requirements)
- [Install](#install)
- [Quick start](#quick-start)
- [Commands](#commands)
- [How new names are built](#how-new-names-are-built)
- [What gets updated](#what-gets-updated)
- [Element names](#element-names)
- [Output, exit codes and conflicts](#output-exit-codes-and-conflicts)
- [Windows notes](#windows-notes)
- [Deploying with VBT](#deploying-with-vbt)
- [Not supported](#not-supported)
- [Using it from Node.js](#using-it-from-nodejs)
- [Development](#development)

## Requirements

- Node.js 18 or later.
- VBT (`npm install --global vlocity`) or IDX Workbench, to export components before and deploy them after.

## Install

Install it in your project:

```
npm install @iivanov/omnistudio-utils
```

Then run commands with `npx omnistudio-command-exec <command> <folder>`. You can also run it without installing, with `npx @iivanov/omnistudio-utils <command> <folder>`, or install it globally with `npm install --global @iivanov/omnistudio-utils` and run `omnistudio-command-exec <command> <folder>`.

## Quick start

1. Export the components with VBT, for example into `./vlocity`. Include their dependencies (`maxDepth: -1` or `1` in your job file) so references between them can be updated.
2. Commit or copy the export: the commands change files in place.
3. Run the commands below **from the same folder**, in this order. Renames first, then references, then element names.
4. Deploy the updated folder with VBT.

macOS or Linux (bash, zsh):

```bash
for command in rename-dm rename-ip rename-flex-cards rename-omniscripts \
               update-dm-references update-ip-references update-flex-cards-references update-omniscripts-references \
               update-element-names; do
  npx omnistudio-command-exec "$command" ./vlocity || exit 1
done
```

Windows (PowerShell):

```powershell
$commands = 'rename-dm', 'rename-ip', 'rename-flex-cards', 'rename-omniscripts',
            'update-dm-references', 'update-ip-references', 'update-flex-cards-references', 'update-omniscripts-references',
            'update-element-names'
foreach ($command in $commands) {
  npx omnistudio-command-exec $command .\vlocity
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
```

Windows (Command Prompt):

```bat
for %c in (rename-dm rename-ip rename-flex-cards rename-omniscripts update-dm-references update-ip-references update-flex-cards-references update-omniscripts-references update-element-names) do npx omnistudio-command-exec %c .\vlocity
```

In a `.bat` file, write `%%c` instead of `%c`. This loop does not stop when a command fails; check the output, or use PowerShell.

You can also run the commands one at a time, and skip the ones you do not need. Each `update-*-references` command needs the map written by its `rename-*` command.

## Commands

Every command takes one argument: the export folder, the one that contains `OmniScript`, `IntegrationProcedure`, `DataRaptor`, `FlexCard` and/or `VlocityCard`. It can be relative (`./vlocity`, `.\vlocity`) or absolute (`C:\work\project\vlocity`); put it in quotes if it contains spaces.

| Command | What it does |
|---------|--------------|
| `rename-dm <folder>` | Renames Data Mappers (DataRaptors) |
| `rename-ip <folder>` | Renames Integration Procedures |
| `rename-flex-cards <folder>` | Renames FlexCards (`FlexCard` and `VlocityCard` folders) |
| `rename-omniscripts <folder>` | Renames OmniScripts |
| `update-dm-references <folder>` | Updates references to renamed Data Mappers |
| `update-ip-references <folder>` | Updates references to renamed Integration Procedures |
| `update-flex-cards-references <folder>` | Updates references to renamed FlexCards |
| `update-omniscripts-references <folder>` | Updates references to renamed OmniScripts |
| `scan-element-names <folder>` | Lists OmniScript and Integration Procedure elements whose names need cleaning up; changes nothing |
| `update-element-names <folder>` | Cleans up those element names and updates references to them |

`omnistudio-command-exec --help` lists the commands and `--version` prints the version.

## How new names are built

A component's unique name is made from these fields:

| Component | Core object | Unique name | New name |
|-----------|-------------|-------------|----------|
| Data Mapper | OmniDataTransform | Name | Underscores and spaces removed |
| FlexCard | OmniUiCard | Name | Underscores removed |
| Integration Procedure | OmniProcess | Type\_SubType | Underscores removed from Type and from SubType |
| OmniScript | OmniProcess | Type\_SubType\_Language | Underscores removed from Type and from SubType; Language unchanged |
| Element | OmniProcessElement | Name | See [Element names](#element-names) |

Examples:

- Data Mapper `GET Accounts from Root_Id` becomes `GETAccountsfromRootId`.
- Integration Procedure `COM_SMBDemo` / `Get_Catalog` becomes `COMSMBDemo_GetCatalog`.
- OmniScript `ES_Omni` / `Reusable_Omni` / `English` becomes `ESOmni_ReusableOmni_English`.
- FlexCard `sfi_AssetViewer` becomes `sfiAssetViewer`.

Type, SubType, Language and Name are read from each DataPack, not from folder names: VBT changes some characters in folder names (a Data Mapper `GET Accounts from Root_Id` is in the folder `GET-Accounts-from-Root_Id`). Renamed folders and files are named the way VBT would name them.

## What gets updated

Renaming a component updates the component itself: its folder, file names and the links between them, its name fields, the Integration Procedure key (`OmniProcessKey` / `ProcedureKey__c`), the FlexCard's LWC name and the Data Mapper's mappings.

The `update-*-references` commands then update references in the rest of the export:

| Renamed component | References updated in |
|-------------------|-----------------------|
| Data Mapper | Integration Procedures, OmniScripts, FlexCards |
| Integration Procedure | Integration Procedures, OmniScripts, FlexCards |
| FlexCard | FlexCards (child cards), OmniScripts (custom LWC elements) |
| OmniScript | Parent OmniScripts (embedded OmniScripts), FlexCards (OmniScript actions and flyouts) |

A name is only replaced where it is the whole name: renaming `ES_Card` never changes `ES_Card_WithDR`, even if `ES_Card_WithDR` is not part of the export.

## Element names

`scan-element-names` lists the elements of OmniScripts and Integration Procedures whose names contain spaces or special characters, with the name each would get. `update-element-names` renames them.

The new name keeps only letters, digits and single underscores, with no underscore at the start or end (the rule for Salesforce API names). For example `IP - Get Demo Config` becomes `IPGetDemoConfig`, and `Pause-01` becomes `Pause01`.

Within the same OmniScript or Integration Procedure, references to a renamed element are updated:

- parent element links (`ParentElementName`, `ParentElementId`);
- merge fields, such as `%DR - Get Accounts:Id%`;
- values that are the element name, or a `:` path through it, such as `Step1:Select Location`.

Labels and descriptions keep their text. An element is not renamed, and is listed for you to rename manually, when its new name would clash with another element in the same component, would start with a digit, or would be empty.

Other components can read an OmniScript's or Integration Procedure's data by element name, for example a Data Mapper input path `Select Location:Street`. Those references are **not** changed, because the component may also be used by other OmniScripts; `update-element-names` lists each of them so you can update them yourself.

## Output, exit codes and conflicts

- **Rename maps.** Each `rename-*` command writes the names it changed to `omniUtils/<Type>/renameMap*.json` under the folder you run it from; the `update-*-references` command for that type reads it. `update-element-names` writes `omniUtils/ElementNames/elementRenameMap.json`. Run all commands from the same folder.
- **Exit codes.** A command exits with `0` when it completes and `1` when anything failed, for example a file that is not valid JSON or a folder without a DataPack. Warnings, such as a skipped rename, do not change the exit code.
- **Missing folders.** A component type that is not in the export (for example no `DataRaptor` folder) is skipped; that is not an error.
- **Conflicts.** If a component with the new name already exists in the export, the component is left unchanged and a warning is printed. Data Mapper and FlexCard references then keep the old name; Integration Procedure and OmniScript references are pointed at the existing component.

## Windows notes

- Use any path style: `.\vlocity`, `vlocity`, `./vlocity` or an absolute path such as `C:\work\project\vlocity`. Quote paths that contain spaces: `"C:\Users\Jane Doe\project\vlocity"`.
- PowerShell, Command Prompt and Git Bash all work. In PowerShell, check `$LASTEXITCODE` after each command (see [Quick start](#quick-start)).
- Renames are retried for a few seconds when Windows reports a file or folder as locked (`EPERM`, `EBUSY`), which happens when antivirus software, the search indexer or an editor is reading the export. If a rename still fails, close editors or Explorer windows that show the export folder and run the command again.
- Files are written with LF line endings, which VBT reads on every platform. If git converts line endings (`core.autocrlf`), only whitespace changes.

## Deploying with VBT

Deploy the updated export with VBT as usual, for example `vlocity -sfdx.username <org alias> -job deploy.yaml packDeploy`. Renamed components are created as **new** records; the components with the old names stay in the org until you delete them.

Two problems you may meet with VBT itself (seen with VBT 1.16.1):

- **Login fails on Node.js 23 or later** with `util.isNullOrUndefined is not a function`. Run VBT with Node.js 20, for example with nvm (`nvm use 20`) or nvm-windows.
- **FlexCard LWCs are not compiled**, and the deploy log shows `Invalid javascript file ... vlocity-temp/plugins/less/dist/less-node.cjs`. VBT installs the newest `less`, which its plugin loader cannot read. The cards themselves are deployed and activated, but without their LWC. To fix it, replace the plugin with an older `less` and deploy the FlexCards again:

  ```
  npm pack less@4.2.0 tslib@2.6.2
  ```

  Extract both archives (`tar -xzf <file>.tgz`; `tar` is built into Windows 10 and later). Replace the folder `vlocity-temp/plugins/less` with the `package` folder from `less-4.2.0.tgz`, and copy the `package` folder from `tslib-2.6.2.tgz` to `vlocity-temp/plugins/tslib`.

## Not supported

- References from custom LWCs to OmniScripts or FlexCards.
- FlexCards used as flyouts in other FlexCards have not been tested.
- Custom renaming patterns. Data Mapper names lose only underscores and spaces, FlexCard names only underscores, and Integration Procedure and OmniScript names only underscores; other special characters are kept.
- Moving components from the managed package to standard objects. For that, use Salesforce's [OmniStudio Migration Tool](https://www.npmjs.com/package/@salesforce/plugin-omnistudio-migration-tool).

## Using it from Node.js

Each command is also exported as a function that takes the export folder and returns a promise:

```js
const omni = require('@iivanov/omnistudio-utils');

await omni.renameDataMappers('./vlocity');
await omni.updateDataMapperReferences('./vlocity');
```

Functions: `renameDataMappers`, `renameIntegrationProcedures`, `renameFlexCards`, `renameOmniScripts`, `updateDataMapperReferences`, `updateIntegrationProcedureReferences`, `updateFlexCardReferences`, `updateOmniScriptReferences`, `scanElementNames`, `updateElementNames`. Rename maps are written under `process.cwd()`. Errors are logged and set `process.exitCode` to `1`.

## Development

```
npm install
npm run build   # bundles bin/cli.js and index.js into dist/
npm test        # runs the CLI on a small sample export, from bin/ and dist/
```

The tests use only Node.js built-ins and run on Windows, macOS and Linux.
