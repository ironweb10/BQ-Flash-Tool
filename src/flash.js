'use strict';

const { t } = require('./tr');

const fs = require('fs');
const path = require('path');
const os = require('os');
const AdmZip = require('adm-zip');
const { runFastboot } = require('./fastboot');
const { listDevices } = require('./device');

function findFlashBat(rootDir) {
  const stack = [rootDir];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (/\.bat$/i.test(entry.name)) {
        return full;
      }
    }
  }
  return null;
}

function prepareFirmwareFolder(inputPath) {
  const stat = fs.statSync(inputPath);
  if (stat.isDirectory()) {
    return { folder: inputPath, cleanup: () => {} };
  }

  if (/\.zip$/i.test(inputPath)) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bq-fw-'));
    const zip = new AdmZip(inputPath);
    zip.extractAllTo(tmpDir, true);
    return {
      folder: tmpDir,
      cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }),
    };
  }

  throw new Error('Firmware must be an extracted folder or a .zip file');
}

function parseFlashBat(batPath) {
  const content = fs.readFileSync(batPath, 'utf8');
  return content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.toLowerCase().startsWith('fastboot') && l.split(/\s+/).length > 2)
    .map((l) => l.replace(/^fastboot\s+/i, ''));
}

async function flashFirmware(inputPath, { onProgress = () => {}, onLog = () => {} } = {}) {
  const { folder, cleanup } = prepareFirmwareFolder(inputPath);

  try {
    const batFile = findFlashBat(folder);
    if (!batFile) {
      return { ok: false, reason: 'bat_not_found' };
    }

    const flashFolder = path.dirname(batFile);
    const commands = parseFlashBat(batFile);
    if (commands.length === 0) {
      return { ok: false, reason: 'bat_empty' };
    }

    onLog(t('b_manifest', { bat: batFile, n: commands.length }));

    for (let i = 0; i < commands.length; i += 1) {
      const cmd = commands[i];

      const devices = await listDevices();
      if (devices.length === 0) {
        return { ok: false, reason: 'device_not_detected', at: i };
      }

      if (cmd.startsWith('flash')) {
        const partition = cmd.split(/\s+/)[1];
        onLog(t('b_flashPart', { part: partition }));
      }

      onProgress({ percent: Math.round((i / commands.length) * 100), index: i + 1, total: commands.length, command: cmd });

      const res = await runFastboot(cmd, {
        timeoutMs: 600000,
        cwd: flashFolder,
        onProgress: (chunk) =>
          onProgress({ percent: Math.round((i / commands.length) * 100), index: i + 1, total: commands.length, command: cmd, raw: chunk }),
      });

      if (!res.ok) {
        return { ok: false, reason: res.reason || 'flash_command_failed', at: i, command: cmd, output: res.output };
      }
    }

    onProgress({ percent: 100, index: commands.length, total: commands.length, command: 'fin' });
    return { ok: true };
  } finally {
    cleanup();
  }
}

function parseBatText(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.toLowerCase().startsWith('fastboot') && l.split(/\s+/).length > 2)
    .map((l) => l.replace(/^fastboot\s+/i, ''));
}

function inspectFirmware(inputPath) {
  if (!fs.existsSync(inputPath)) return { ok: false, reason: 'file_not_found' };
  let batName = null;
  let commands = [];
  let available = new Set();

  const stat = fs.statSync(inputPath);
  if (stat.isDirectory()) {
    const bat = findFlashBat(inputPath);
    if (!bat) return { ok: false, reason: 'bat_not_found' };
    batName = path.basename(bat);
    commands = parseBatText(fs.readFileSync(bat, 'utf8'));
    fs.readdirSync(path.dirname(bat)).forEach((f) => available.add(f.toLowerCase()));
  } else if (/\.zip$/i.test(inputPath)) {
    const zip = new AdmZip(inputPath);
    const entries = zip.getEntries().filter((e) => !e.isDirectory);
    const batEntry = entries.find((e) => /\.bat$/i.test(e.entryName));
    if (!batEntry) return { ok: false, reason: 'bat_not_found' };
    batName = path.basename(batEntry.entryName);
    commands = parseBatText(batEntry.getData().toString('utf8'));
    entries.forEach((e) => available.add(path.basename(e.entryName).toLowerCase()));
  } else {
    return { ok: false, reason: 'bad_format' };
  }

  if (!commands.length) return { ok: false, reason: 'bat_empty' };

  const flashCmds = commands.filter((c) => /^flash\s/i.test(c));
  const partitions = [...new Set(flashCmds.map((c) => c.split(/\s+/)[1]))];
  const erases = commands.filter((c) => /^erase\s/i.test(c)).map((c) => c.split(/\s+/)[1]);
  const missing = flashCmds
    .map((c) => c.split(/\s+/).pop())
    .filter((f) => /\.\w{2,4}$/.test(f) && !available.has(path.basename(f).toLowerCase()));
  const risky = partitions.filter((p) => /^(aboot|emmc_appsboot|sbl1?|rpm|tz|hyp|partition|gpt|prog_emmc)/i.test(p));
  const wipesData = erases.some((p) => /^(userdata|cache)$/i.test(p)) || partitions.some((p) => /^userdata$/i.test(p));

  return { ok: true, bat: batName, count: commands.length, partitions, erases, missing, risky, wipesData };
}

module.exports = { inspectFirmware, flashFirmware, findFlashBat, parseFlashBat, prepareFirmwareFolder };
