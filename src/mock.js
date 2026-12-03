'use strict';

const MODE = process.env.BQ_MOCK || '';

function caps(mode) {
  return require('./detect').capabilitiesFor(mode);
}

function state() {
  const m = { unauthorized: 'adb-unauthorized' }[MODE] || MODE;
  const serial = m === 'none' || m === 'edl' ? null : 'ABCD1234EF';
  return { mode: m, serial, model: m === 'adb' ? 'Aquaris_E5_4G' : null, count: serial ? 1 : 0, usbProblem: null, can: caps(m) };
}

const fastbootInfo = {
  product: 'MSM8916',
  serial: 'ABCD1234EF',
  unlocked: false,
  vars: { 'version-bootloader': 'LK-1.0.8', 'max-download-size': '0x10000000', secure: 'yes', 'serialno': 'ABCD1234EF' },
  allVarsRaw: '(bootloader) version-bootloader: LK-1.0.8\n(bootloader) max-download-size: 0x10000000\n(bootloader) secure: yes\n(bootloader) serialno: ABCD1234EF\nfinished. total time: 0.012s',
  deviceInfoRaw: '(bootloader) Device tampered: false\n(bootloader) Device unlocked: false',
};

const adbSummary = {
  ok: true, model: 'Aquaris E5 4G', manufacturer: 'bq', brand: 'bq', device: 'Aquaris_E5_4G',
  androidVersion: '6.0.1', buildId: 'MMB29M', ramTotalMB: 1862, storage: { totalGB: '5.1', usedGB: '2.3', availableGB: '2.8' },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function simulate(onLog, onProgress, steps = 6) {
  for (let i = 1; i <= steps; i += 1) {
    onProgress({ percent: Math.round(((i - 1) / steps) * 100), index: i, total: steps, command: `flash part${i} part${i}.img` });
    onLog(`(simulated) flash part${i}`);
    await sleep(700);
  }
  onProgress({ percent: 100, index: steps, total: steps, command: 'fin' });
  return { ok: true };
}

module.exports = { enabled: !!MODE, mode: MODE, state, fastbootInfo, adbSummary, simulate };
