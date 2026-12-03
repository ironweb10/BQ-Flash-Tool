'use strict';

const { t } = require('./tr');

const { runFastboot } = require('./fastboot');

async function listDevices() {
  const res = await runFastboot('devices', { timeoutMs: 8000 });
  return res.output
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('<') && l.includes('\t'))
    .map((l) => l.split('\t')[0]);
}

async function getVar(name) {
  const res = await runFastboot(`getvar ${name}`, { timeoutMs: 8000 });
  const m = res.output.match(new RegExp(name + ':\\s*(\\S+)'));
  return m ? m[1] : null;
}

async function getAllVars() {
  const res = await runFastboot('getvar all', { timeoutMs: 15000 });
  const vars = {};
  res.output.split('\n').forEach((line) => {
    const m = line.match(/\(bootloader\)\s*([\w.-]+):\s*(.*)/);
    if (m) vars[m[1].trim()] = m[2].trim();
  });
  return { raw: res.output, vars };
}

async function getDeviceInfo() {
  const res = await runFastboot('oem device-info', { timeoutMs: 8000 });
  return res.output;
}

async function getChipset() {
  return getVar('product');
}

async function rebootNormal() {
  const res = await runFastboot('reboot', { timeoutMs: 10000 });
  return { ok: res.ok, output: res.output };
}

async function powerOff() {
  const res = await runFastboot('oem poweroff', { timeoutMs: 10000 });
  return {
    ok: res.ok,
    output: res.output,
    hint: res.ok ? undefined : t('b_poweroffHint'),
  };
}

async function hasCriticalPartition() {
  const info = await getDeviceInfo();
  return /critical/i.test(info);
}

function parseUnlockFlags(deviceInfoOutput) {
  const tokens = deviceInfoOutput.split(/\s+/);
  let noCriticalUnlocked = false;
  let criticalUnlocked = false;

  tokens.forEach((tok, i) => {
    if (tok === 'unlocked:' && tokens[i - 1] !== 'critical' && tokens[i + 1] === 'true') {
      noCriticalUnlocked = true;
    }
    if (tok === 'critical' && tokens[i + 2] === 'true') {
      criticalUnlocked = true;
    }
  });

  return { noCriticalUnlocked, criticalUnlocked };
}

async function isUnlocked() {
  const direct = await getVar('unlocked');
  if (direct === 'yes' || direct === 'true') return true;
  if (direct === 'no' || direct === 'false') {
    if (await hasCriticalPartition()) {
      const info = await getDeviceInfo();
      const { criticalUnlocked } = parseUnlockFlags(info);
      return criticalUnlocked;
    }
    return false;
  }

  const info = await getDeviceInfo();
  if (!info || info.includes('connection_error')) return false;

  const { noCriticalUnlocked, criticalUnlocked } = parseUnlockFlags(info);
  if (await hasCriticalPartition()) {
    return noCriticalUnlocked && criticalUnlocked;
  }
  return noCriticalUnlocked;
}

module.exports = {
  listDevices,
  getVar,
  getAllVars,
  getDeviceInfo,
  getChipset,
  hasCriticalPartition,
  isUnlocked,
  parseUnlockFlags,
  rebootNormal,
  powerOff,
};
