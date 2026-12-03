'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { appRoot } = require('./paths');

function resolveAdbPath() {
  if (process.env.BQ_ADB_PATH && fs.existsSync(process.env.BQ_ADB_PATH)) {
    return process.env.BQ_ADB_PATH;
  }
  const exeName = os.platform() === 'win32' ? 'adb.exe' : 'adb';
  const bundled = path.join(appRoot(), 'tools', 'scrcpy', exeName);
  if (fs.existsSync(bundled)) return bundled;
  return 'adb';
}

const ADB_PATH = resolveAdbPath();

function runAdb(args, { timeoutMs = 15000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(ADB_PATH, args, { windowsHide: true });
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({ ok: false, output, reason: 'timeout_error' });
    }, timeoutMs);

    child.stdout.on('data', (d) => (output += d.toString()));
    child.stderr.on('data', (d) => (output += d.toString()));
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ ok: false, output: String(err), reason: 'not_found' });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, output, reason: code === 0 ? undefined : 'failed' });
    });
  });
}

async function listAdbDevices() {
  const res = await runAdb(['devices']);
  return res.output
    .split('\n')
    .slice(1)
    .map((l) => l.trim())
    .filter((l) => l && l.endsWith('device'))
    .map((l) => l.split('\t')[0]);
}

async function rebootToBootloader() {
  return runAdb(['reboot', 'bootloader']);
}

async function rebootSystem() {
  return runAdb(['reboot']);
}

async function rebootRecovery() {
  return runAdb(['reboot', 'recovery']);
}

async function getProp(prop) {
  const res = await runAdb(['shell', 'getprop', prop], { timeoutMs: 8000 });
  return res.ok ? res.output.trim() : null;
}

const UNIT = { '': 1, K: 1024, M: 1024 ** 2, G: 1024 ** 3, T: 1024 ** 4 };
const toBytes = (num, unit, defUnit = '') => parseFloat(num) * UNIT[(unit || defUnit).toUpperCase()];

function parseDf(text) {
  if (!text) return null;
  const tb = text.match(/([\d.]+)\s*([KMGT]?)\s+total,\s*([\d.]+)\s*([KMGT]?)\s+used,\s*([\d.]+)\s*([KMGT]?)\s+available/i);
  let total;
  let used;
  let avail;
  if (tb) {
    total = toBytes(tb[1], tb[2]);
    used = toBytes(tb[3], tb[4]);
    avail = toBytes(tb[5], tb[6]);
  } else {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const hi = lines.findIndex((l) => /^Filesystem/i.test(l));
    if (hi < 0 || hi === lines.length - 1) return null;
    const header = lines[hi];
    const defUnit = /1K-blocks|1k-blocks/i.test(header) ? 'K' : /512-blocks/i.test(header) ? '' : /Size/i.test(header) ? '' : 'K';
    const tokens = lines.slice(hi + 1).join(' ').split(/\s+/);
    const nums = tokens.filter((t) => /^[\d.]+[KMGT]?$/i.test(t));
    if (nums.length < 3) return null;
    const val = (t) => toBytes(t.match(/[\d.]+/)[0], (t.match(/[KMGT]$/i) || [''])[0], defUnit);
    [total, used, avail] = [val(nums[0]), val(nums[1]), val(nums[2])];
  }
  if (![total, used, avail].every(Number.isFinite) || total <= 0) return null;
  const gb = (n) => (n / 1024 ** 3).toFixed(1);
  return { totalGB: gb(total), usedGB: gb(used), availableGB: gb(avail) };
}

async function readStorage() {
  for (const target of ['/data', '/storage/emulated', '/sdcard']) {
    const r = await runAdb(['shell', 'df', target], { timeoutMs: 8000 });
    const parsed = r.ok ? parseDf(r.output) : null;
    if (parsed) return parsed;
  }
  return null;
}

async function getDeviceSummary() {
  const props = ['ro.product.model', 'ro.product.manufacturer', 'ro.product.brand', 'ro.product.device', 'ro.product.name',
    'ro.board.platform', 'ro.build.version.release', 'ro.build.display.id'];
  const [vals, memInfo, storage] = await Promise.all([
    Promise.all(props.map(getProp)),
    runAdb(['shell', 'cat', '/proc/meminfo'], { timeoutMs: 8000 }),
    readStorage(),
  ]);
  const [model, manufacturer, brand, device, productName, platform, androidVersion, buildId] = vals;

  let ramTotalMB = null;
  if (memInfo.ok) {
    const m = memInfo.output.match(/MemTotal:\s*(\d+)\s*kB/);
    if (m) ramTotalMB = Math.round(parseInt(m[1], 10) / 1024);
  }
  return { model, manufacturer, brand, device, productName, platform, androidVersion, buildId, ramTotalMB, storage };
}

module.exports = { runAdb, listAdbDevices, rebootToBootloader, rebootSystem, rebootRecovery, getProp, getDeviceSummary, parseDf, ADB_PATH };
