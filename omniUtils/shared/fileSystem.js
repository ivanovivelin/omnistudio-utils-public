const fs = require('fs');

// Errors Windows returns while another process (antivirus, the search indexer, an editor or
// VS Code's file watcher) briefly holds a file or folder that is being renamed.
const RETRYABLE_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const MAX_ATTEMPTS = 10;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// fs.promises.rename, retried for a few seconds when the target is briefly locked (Windows).
async function renamePath(from, to) {
  for (let attempt = 1; ; attempt++) {
    try {
      await fs.promises.rename(from, to);
      return;
    } catch (err) {
      if (!RETRYABLE_CODES.has(err.code) || attempt >= MAX_ATTEMPTS) {
        throw err;
      }
      await sleep(100 * attempt);
    }
  }
}

module.exports = {
  renamePath
};
