'use strict';

const { t } = require('./tr');

const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { appRoot } = require('./paths');

const DRIVERS_DIR = path.join(appRoot(), 'drivers');
const SETUP_EXE = path.join(DRIVERS_DIR, 'Setup.exe');

const RELEVANT_VIDS = ['2A47', '18D1', '05C6'];

function checkDriversStatus() {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') {
      resolve({ platform: os.platform(), status: 'not_applicable' });
      return;
    }

    const vidFilter = RELEVANT_VIDS.map((v) => `'*VID_${v}*'`).join(',');
    const psCmd = `Get-PnpDevice | Where-Object { $_.InstanceId -match '${RELEVANT_VIDS.join('|')}' } | Select-Object FriendlyName,InstanceId,Status | ConvertTo-Json`;

    const child = spawn('powershell.exe', ['-NoProfile', '-Command', psCmd], { windowsHide: true });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', () => resolve({ platform: 'win32', status: 'powershell_not_found' }));
    child.on('close', () => {
      if (!out.trim()) {
        resolve({ platform: 'win32', status: 'no_device_detected', devices: [] });
        return;
      }
      try {
        let parsed = JSON.parse(out);
        if (!Array.isArray(parsed)) parsed = [parsed];
        const anyOk = parsed.some((d) => d.Status === 'OK');
        const anyProblem = parsed.some((d) => d.Status && d.Status !== 'OK');
        resolve({
          platform: 'win32',
          status: anyOk ? 'installed' : anyProblem ? 'driver_problem' : 'unknown',
          devices: parsed,
        });
      } catch (e) {
        resolve({ platform: 'win32', status: 'parse_error', raw: out });
      }
    });
  });
}

function installDrivers({ onLog = () => {} } = {}) {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') {
      resolve({ ok: false, reason: 'not_windows' });
      return;
    }
    if (!fs.existsSync(SETUP_EXE)) {
      resolve({ ok: false, reason: 'setup_exe_not_found' });
      return;
    }

    onLog(t('b_driversRun'));
    const psCmd = `Start-Process -FilePath "${SETUP_EXE}" -ArgumentList "-i" -WorkingDirectory "${DRIVERS_DIR}" -Verb RunAs -Wait`;
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', psCmd], { windowsHide: true });

    child.on('error', (err) => resolve({ ok: false, reason: String(err) }));
    child.on('close', (code) => {
      if (code === 0) {
        onLog(t('b_driversDone'));
        resolve({ ok: true });
      } else {
        resolve({ ok: false, reason: `exit_code_${code}` });
      }
    });
  });
}

module.exports = { checkDriversStatus, installDrivers, DRIVERS_DIR };
