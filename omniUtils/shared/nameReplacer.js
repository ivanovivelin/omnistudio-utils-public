function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Returns a function that replaces every old name from renameMap in a string with its new name.
// The longest names are tried first and the string is scanned once, so a short name such as
// "ES_Card" never replaces the start of a longer one such as "ES_Card_WithDR", and a name that
// was just inserted is never replaced again.
// A name mapped to itself is left unchanged, which keeps shorter names from matching inside it.
// With { wholeName: true } a name only matches where it is not followed by a letter, digit or "_",
// so a component that is not in the export ("COM_Get_Data_Fields") never loses part of its name to
// a renamed one ("COM_Get_Data"). The rename steps leave it off: they must also rename file names
// that start with the component name, such as "ES_Card_DataPack.json".
function createNameReplacer(renameMap, { wholeName = false } = {}) {
  const names = Object.keys(renameMap)
    .filter((name) => name.length > 0)
    .sort((a, b) => b.length - a.length);

  if (names.length === 0) {
    return (str) => str;
  }

  const pattern = new RegExp(`(?:${names.map(escapeRegExp).join('|')})${wholeName ? '(?![A-Za-z0-9_])' : ''}`, 'g');
  return (str) => str.replace(pattern, (match) => renameMap[match]);
}

// Renames a component inside its own JSON files (the rename step of Data Mappers and FlexCards):
//  - a value that is the name of a file in the folder links to that file, so it is renamed the same
//    way as the file itself (renameFile);
//  - a value under one of prefixKeys is the component's name followed by a suffix (the keys of a Data
//    Mapper's items, such as "Demo_GetDataCustom1"), so its start is renamed;
//  - any other value is changed only where a whole name matches (replaceNames, built with
//    { wholeName: true }), so a name that merely starts the same way is left alone, for example
//    another FlexCard's key in ParentID__c when that FlexCard is not in the export.
function renameInComponent(content, { replaceNames, fileNames, renameFile, prefixKeys = [], oldName, newName }) {
  const rename = (value, key) => {
    if (typeof value === 'string') {
      if (fileNames.has(value)) {
        return renameFile(value);
      }
      if (prefixKeys.includes(key) && value.startsWith(oldName)) {
        return newName + value.slice(oldName.length);
      }
      return replaceNames(value);
    }
    if (Array.isArray(value)) {
      return value.map((item) => rename(item, key));
    }
    if (value && typeof value === 'object') {
      const result = {};
      Object.keys(value).forEach((childKey) => {
        result[childKey] = rename(value[childKey], childKey);
      });
      return result;
    }
    return value;
  };
  return rename(content, null);
}

// Maps every name in the list to itself.
function identityMap(names) {
  const map = {};
  names.forEach((name) => {
    map[name] = name;
  });
  return map;
}

module.exports = {
  createNameReplacer,
  renameInComponent,
  identityMap
};
