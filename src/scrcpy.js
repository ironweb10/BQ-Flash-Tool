'use strict';

const { t } = require('./tr');

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { appRoot } = require('./paths');

const SCRCPY_DIR = path.join(appRoot(), 'tools', 'scrcpy');

function resolveScrcpyPath() {
  const exeName = os.platform() === 'win32' ? 'scrcpy.exe' : 'scrcpy';
  return path.join(SCRCPY_DIR, exeName);
}

function launchScrcpy({ onLog = () => {} } = {}) {
  return new Promise((resolve) => {
    const exe = resolveScrcpyPath();
    if (!fs.existsSync(exe)) {
      resolve({ ok: false, reason: 'scrcpy_not_found' });
      return;
    }
    onLog(t('b_scrcpy'));
    const child = spawn(exe, [], { cwd: SCRCPY_DIR, detached: true, stdio: 'ignore', windowsHide: false });
    child.on('error', (err) => resolve({ ok: false, reason: String(err) }));
    child.unref();
    resolve({ ok: true, pid: child.pid });
  });
}

module.exports = { launchScrcpy, resolveScrcpyPath };
