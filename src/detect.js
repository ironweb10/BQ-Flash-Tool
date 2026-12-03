'use strict';

const { EventEmitter } = require('events');
const os = require('os');
const { spawn } = require('child_process');
const { runAdb } = require('./adb');
const { listDevices } = require('./device');
const mock = require('./mock');

const ALL_CAPS = [
  'unlock', 'lock', 'unlockFile', 'flash', 'dump', 'fbReboot', 'fbPoweroff', 'fbInfo',
  'adbToBootloader', 'adbReboot', 'adbToRecovery', 'scrcpy', 'adbInfo',
];

const CAPS_BY_MODE = {
  fastboot: ['unlock', 'lock', 'unlockFile', 'flash', 'dump', 'fbReboot', 'fbPoweroff', 'fbInfo'],
  adb: ['adbToBootloader', 'adbReboot', 'adbToRecovery', 'scrcpy', 'adbInfo'],
  recovery: ['adbToBootloader', 'adbReboot', 'adbInfo'],
  sideload: ['adbToBootloader', 'adbReboot'],
  'adb-unauthorized': [],
  'adb-offline': [],
  edl: [],
  none: [],
};

function capabilitiesFor(mode) {
  const enabled = new Set(CAPS_BY_MODE[mode] || []);
  const can = {};
  ALL_CAPS.forEach((c) => (can[c] = enabled.has(c)));
  return can;
}

async function readAdb() {
  const res = await runAdb(['devices', '-l'], { timeoutMs: 6000 });
  if (res.reason === 'not_found') return { available: false, list: [] };
  const lines = res.output.split(/\r?\n/);
  const start = lines.findIndex((l) => /^List of devices/i.test(l));
  const list = lines
    .slice(start + 1)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('*'))
    .map((l) => {
      const parts = l.split(/\s+/);
      let state = parts[1];
      if (state === 'no' && parts[2] === 'permissions') state = 'no-permissions';
      const model = (l.match(/model:(\S+)/) || [])[1];
      return { serial: parts[0], state, model };
    })
    .filter((d) => d.serial && d.state);
  return { available: true, list };
}

function readUsbWindows() {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') return resolve({ edl: false, problem: null });
    const ps =
      "Get-PnpDevice -PresentOnly | Where-Object { $_.InstanceId -match 'VID_(05C6|2A47|18D1)' } | " +
      'Select-Object FriendlyName,InstanceId,Status | ConvertTo-Json -Compress';
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true });
    let out = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({ edl: false, problem: null });
    }, 8000);
    child.stdout.on('data', (d) => (out += d));
    child.on('error', () => {
      clearTimeout(timer);
      resolve({ edl: false, problem: null });
    });
    child.on('close', () => {
      clearTimeout(timer);
      try {
        let arr = out.trim() ? JSON.parse(out) : [];
        if (!Array.isArray(arr)) arr = [arr];
        const edl = arr.some((d) => /VID_05C6&PID_9008/i.test(d.InstanceId || ''));
        const bad = arr.find((d) => d.Status && d.Status !== 'OK');
        resolve({ edl, problem: bad ? bad.FriendlyName || bad.InstanceId : null });
      } catch (e) {
        resolve({ edl: false, problem: null });
      }
    });
  });
}

const ADB_STATE_TO_MODE = {
  device: 'adb',
  unauthorized: 'adb-unauthorized',
  offline: 'adb-offline',
  'no-permissions': 'adb-offline',
  recovery: 'recovery',
  sideload: 'sideload',
};

function buildState(fb, adb, usb) {
  const adbDevs = adb.list;
  let mode = 'none';
  let serial = null;
  let model = null;

  if (fb.length) {
    mode = 'fastboot';
    serial = fb[0];
  } else if (adbDevs.length) {
    const rank = (d) => (d.state === 'device' ? 0 : d.state === 'recovery' || d.state === 'sideload' ? 1 : 2);
    const best = [...adbDevs].sort((a, b) => rank(a) - rank(b))[0];
    mode = ADB_STATE_TO_MODE[best.state] || 'adb-offline';
    serial = best.serial;
    model = best.model || null;
  } else if (usb && usb.edl) {
    mode = 'edl';
  }

  return {
    mode,
    serial,
    model,
    count: fb.length + adbDevs.length,
    usbProblem: mode === 'none' && usb ? usb.problem : null,
    can: capabilitiesFor(mode),
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sig = (s) => JSON.stringify([s.mode, s.serial, s.model, s.count, s.usbProblem]);

class Detector extends EventEmitter {
  constructor({ intervalMs = 2000 } = {}) {
    super();
    this.intervalMs = intervalMs;
    this.state = { mode: 'none', serial: null, model: null, count: 0, usbProblem: null, can: capabilitiesFor('none'), waiting: null };
    this.paused = false;
    this.running = false;
    this.ticking = false;
    this.candidate = null;
    this.candidateHits = 0;
    this.expected = null;
    this.usbCache = { at: 0, value: { edl: false, problem: null } };
  }

  start() {
    if (this.running) return;
    this.running = true;
    (async () => {
      while (this.running) {
        if (!this.paused) await this.tick();
        await sleep(this.intervalMs);
      }
    })();
  }

  stop() {
    this.running = false;
  }
  pause() {
    this.paused = true;
  }
  resume() {
    this.paused = false;
  }

  expect(mode, ms = 60000) {
    this.expected = { mode, until: Date.now() + ms };
    this.publish({ ...this.state });
  }

  async read() {
    if (mock.enabled) return mock.state();
    const [fb, adb] = await Promise.all([listDevices().catch(() => []), readAdb()]);
    let usb = null;
    if (!fb.length && !adb.list.length) {
      if (Date.now() - this.usbCache.at > 5000) {
        this.usbCache = { at: Date.now(), value: await readUsbWindows() };
      }
      usb = this.usbCache.value;
    }
    return buildState(fb, adb, usb);
  }

  waitingFor(state) {
    if (!this.expected) return null;
    if (Date.now() > this.expected.until || state.mode === this.expected.mode) {
      this.expected = null;
      return null;
    }
    return this.expected.mode;
  }

  publish(next) {
    next.waiting = this.waitingFor(next);
    if (sig(this.state) !== sig(next) || this.state.waiting !== next.waiting) {
      this.state = next;
      this.emit('state', next);
    }
  }

  async tick() {
    if (this.ticking) return this.state;
    this.ticking = true;
    try {
      const next = await this.read();
      const key = sig(next);
      const cur = sig(this.state);

      if (key === cur) {
        this.candidate = null;
        this.publish({ ...this.state });
      } else if (next.mode !== 'none' || this.expected) {
        this.candidate = null;
        this.publish(next);
      } else {
        if (this.candidate === key) this.candidateHits += 1;
        else {
          this.candidate = key;
          this.candidateHits = 1;
        }
        if (this.candidateHits >= 2) {
          this.candidate = null;
          this.publish(next);
        }
      }
    } catch (e) {
    } finally {
      this.ticking = false;
    }
    return this.state;
  }
}

module.exports = { Detector, capabilitiesFor, ALL_CAPS };
