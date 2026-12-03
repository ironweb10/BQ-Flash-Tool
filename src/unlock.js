'use strict';

const { t } = require('./tr');

const fs = require('fs');
const { runFastboot } = require('./fastboot');
const { isUnlocked, hasCriticalPartition } = require('./device');

async function unlockDevice({ onLog = () => {} } = {}) {
  if (await isUnlocked()) {
    onLog(t('b_alreadyUnlocked'));
    return { ok: true, method: 'already-unlocked' };
  }

  const critical = await hasCriticalPartition();
  const cmd = critical
    ? ((await isUnlocked()) ? 'flashing unlock' : 'flashing unlock_critical')
    : 'flashing unlock';

  onLog(t('b_trying', { cmd }));
  let res = await runFastboot(cmd, { timeoutMs: 15000, onProgress: onLog });

  if (res.ok) {
    onLog(t('b_accepted'));
    return { ok: true, method: cmd };
  }
  if (res.reason === 'connection_error') {
    return { ok: false, reason: 'connection_error' };
  }

  onLog(t('b_tryOld'));
  res = await runFastboot('oem unlock-go', { timeoutMs: 15000, onProgress: onLog });

  if (res.ok) {
    return { ok: true, method: 'oem unlock-go' };
  }
  if (res.reason === 'connection_error') {
    return { ok: false, reason: 'connection_error' };
  }

  return {
    ok: false,
    reason: 'unlock_failed',
    hint: t('b_unlockHint'),
  };
}

async function unlockWithFile(filePath, { onLog = () => {} } = {}) {
  if (!fs.existsSync(filePath)) {
    return { ok: false, reason: 'file_not_found' };
  }
  onLog(t('b_applyFile', { file: filePath }));
  const res = await runFastboot(`flash unlock ${filePath}`, {
    timeoutMs: 20000,
    onProgress: onLog,
  });
  return { ok: res.ok, reason: res.ok ? undefined : res.reason || 'unlock_failed' };
}

async function lockDevice({ onLog = () => {} } = {}) {
  onLog(t('b_locking'));
  const res = await runFastboot('flashing lock', { timeoutMs: 15000, onProgress: onLog });
  return { ok: res.ok, output: res.output };
}

module.exports = { unlockDevice, unlockWithFile, lockDevice };
