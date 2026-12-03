'use strict';

const { t } = require('./tr');

const path = require('path');
const fs = require('fs');
const { runFastboot } = require('./fastboot');

async function dumpPartition(partitionName, outDir, { onLog = () => {} } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${partitionName}.img`);

  onLog(t('b_tryFetch', { part: partitionName, file: outFile }));
  const res = await runFastboot(`fetch ${partitionName} ${outFile}`, {
    timeoutMs: 120000,
    onProgress: onLog,
  });

  if (res.ok && fs.existsSync(outFile) && fs.statSync(outFile).size > 0) {
    return { ok: true, file: outFile };
  }

  return {
    ok: false,
    reason: 'fetch_not_supported',
    hint: t('b_fetchHint'),
  };
}

async function dumpCommonPartitions(outDir, { onLog = () => {}, onProgress = () => {} } = {}) {
  const partitions = ['boot', 'recovery', 'system', 'userdata', 'persist', 'modem'];
  const results = {};
  for (let i = 0; i < partitions.length; i += 1) {
    const p = partitions[i];
    results[p] = await dumpPartition(p, outDir, { onLog });
    onProgress({ percent: Math.round(((i + 1) / partitions.length) * 100), partition: p });
    if (!results[p].ok) {
      if (results[p].reason === 'fetch_not_supported') break;
    }
  }
  return results;
}

module.exports = { dumpPartition, dumpCommonPartitions };
