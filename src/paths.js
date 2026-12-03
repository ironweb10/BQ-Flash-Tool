'use strict';

const fs = require('fs');
const path = require('path');

function appRoot() {
  if (process.versions.electron && !process.defaultApp) {
    const res = process.resourcesPath;
    if (res && fs.existsSync(path.join(res, 'bin'))) return res;
    return path.dirname(process.execPath);
  }
  return path.join(__dirname, '..');
}

module.exports = { appRoot };
