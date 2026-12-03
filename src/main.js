'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

const { appRoot } = require('./paths');
const { Detector } = require('./detect');
const mock = require('./mock');
const device = require('./device');
const adb = require('./adb');
const { unlockDevice, unlockWithFile, lockDevice } = require('./unlock');
const { inspectFirmware, flashFirmware } = require('./flash');
const { dumpCommonPartitions } = require('./dump');
const { checkDriversStatus, installDrivers } = require('./drivers');
const { launchScrcpy } = require('./scrcpy');
const { REQUESTS } = require('./archive_reference');
const models = require('./models');
const I18N = require('../ui/i18n.js');

const detector = new Detector({ intervalMs: 2000 });
let win = null;
let busy = null;
let lastInfo = null;
const t = I18N.make();
let modelCache = null;
const logBuffer = [];

function send(channel, data) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
}

function log(line) {
  const text = String(line).replace(/\r/g, '').trimEnd();
  if (!text) return;
  text.split('\n').forEach((l) => {
    const entry = `[${new Date().toLocaleTimeString()}] ${l}`;
    logBuffer.push(entry);
    if (logBuffer.length > 5000) logBuffer.shift();
    send('log', entry);
  });
}

function setBusy(name) {
  busy = name;
  send('busy', { busy: name });
}

async function exclusive(nameKey, fn) {
  if (busy) return { ok: false, reason: 'busy', message: t('why_busy', { op: busy }) };
  setBusy(t(nameKey));
  detector.pause();
  try {
    return await fn();
  } finally {
    setBusy(null);
    detector.resume();
    detector.tick().then(() => refreshInfo(true));
  }
}

function blocked(cap) {
  const st = detector.state;
  if (st.can[cap]) return null;
  return { ok: false, reason: 'blocked_by_mode', message: t('why_blocked_by_mode', { mode: t('mode_' + st.mode) }) };
}

async function confirm(opts) {
  const r = await dialog.showMessageBox(win, {
    type: opts.type || 'warning',
    buttons: [opts.ok || t('cOk'), t('cCancel')],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
    title: t('cTitle'),
    message: opts.message,
    detail: opts.detail,
  });
  return r.response === 0;
}

let infoToken = 0;
async function refreshInfo(force = false) {
  const st = detector.state;
  const key = `${st.mode}:${st.serial}`;
  if (!force && lastInfo && lastInfo.key === key) return;
  if (busy) return;
  const token = ++infoToken;

  let result = null;
  try {
    if (st.mode === 'fastboot') {
      if (mock.enabled) result = { kind: 'fastboot', data: mock.fastbootInfo };
      else {
        const all = await device.getAllVars();
        result = {
          kind: 'fastboot',
          data: {
            product: await device.getVar('product'),
            serial: (await device.getVar('serialno')) || st.serial,
            unlocked: await device.isUnlocked(),
            vars: all.vars,
            allVarsRaw: all.raw,
            deviceInfoRaw: await device.getDeviceInfo(),
          },
        };
      }
      result.model = models.strip(modelCache.get(st.serial));
    } else if (st.mode === 'adb' || st.mode === 'recovery') {
      const data = mock.enabled ? mock.adbSummary : { ok: true, ...(await adb.getDeviceSummary()) };
      const found = models.identify(data);
      if (found) {
        modelCache.set(st.serial, found);
        log(t('lModel', { model: found.name, conf: t('conf_' + found.confidence) }));
      }
      result = { kind: 'adb', data, model: models.strip(found) };
    }
  } catch (e) {
    result = null;
  }
  if (token !== infoToken) return;
  lastInfo = result ? { ...result, key } : null;
  send('info', lastInfo);
}

detector.on('state', (st) => {
  const prev = lastInfo;
  if (prev && prev.key !== `${st.mode}:${st.serial}`) {
    lastInfo = null;
    send('info', null);
  }
  send('state', st);
  log(st.mode === 'none' ? t('lGone') : t('lDetected', { mode: t('mode_' + st.mode), serial: st.serial ? ' (' + st.serial + ')' : '' }));
  if (!busy) refreshInfo();
});

function register() {
  const h = (ch, fn) => ipcMain.handle(ch, async (_e, args) => {
    try {
      return await fn(args || {});
    } catch (err) {
      return { ok: false, reason: 'exception', message: String((err && err.message) || err) };
    }
  });

  h('state:get', async () => ({ state: detector.state, info: lastInfo, busy, log: logBuffer.slice(-500), mock: mock.enabled }));
  h('theme:set', async ({ source }) => {
    nativeTheme.themeSource = ['light', 'dark'].includes(source) ? source : 'system';
    return { ok: true };
  });
  h('state:refresh', async () => {
    const st = await detector.tick();
    await refreshInfo(true);
    return st;
  });

  h('fb:reboot', async () => blocked('fbReboot') || exclusive('op_reboot', async () => {
    log(t('lReboot'));
    return mock.enabled ? { ok: true } : device.rebootNormal();
  }));
  h('fb:poweroff', async () => blocked('fbPoweroff') || exclusive('op_poweroff', async () => {
    log(t('lPoweroff'));
    return mock.enabled ? { ok: true } : device.powerOff();
  }));

  h('unlock', async () => {
    const b = blocked('unlock');
    if (b) return b;
    const ok = await confirm({ message: t('cUnlockMsg'), detail: t('cUnlockDetail'), ok: t('cUnlockOk') });
    if (!ok) return { ok: false, reason: 'cancelled' };
    return exclusive('op_unlock', () => (mock.enabled ? mock.simulate(log, (p) => send('progress', p), 3) : unlockDevice({ onLog: log })));
  });

  h('lock', async () => {
    const b = blocked('lock');
    if (b) return b;
    const ok = await confirm({ message: t('cLockMsg'), detail: t('cLockDetail'), ok: t('cLockOk') });
    if (!ok) return { ok: false, reason: 'cancelled' };
    return exclusive('op_lock', () => (mock.enabled ? { ok: true } : lockDevice({ onLog: log })));
  });

  h('unlock-file', async ({ filePath }) => {
    const b = blocked('unlockFile');
    if (b) return b;
    if (!filePath) return { ok: false, reason: 'file_not_found' };
    const ok = await confirm({ message: t('cFileMsg'), detail: t('cFileDetail', { file: filePath }), ok: t('cFileOk') });
    if (!ok) return { ok: false, reason: 'cancelled' };
    return exclusive('op_unlockFile', () => (mock.enabled ? { ok: true } : unlockWithFile(filePath, { onLog: log })));
  });

  h('flash:inspect', async ({ filePath }) => {
    if (!filePath) return { ok: false, reason: 'file_not_found' };
    try {
      const r = inspectFirmware(filePath);
      const m = lastInfo && lastInfo.model;
      if (r.ok && m) {
        r.mismatch = models.firmwareMismatch(models.MODELS[m.id], filePath);
        r.modelName = m.name;
      }
      return r;
    } catch (e) {
      return { ok: false, reason: 'bad_format', message: String(e.message || e) };
    }
  });

  h('flash:start', async ({ filePath }) => {
    const b = blocked('flash');
    if (b) return b;
    const info = inspectFirmware(filePath);
    if (!info.ok) return info;
    if (info.missing.length) return { ok: false, reason: 'missing_files', missing: info.missing };
    const mdl = lastInfo && lastInfo.model;
    const ok = await confirm({
      message: t('cFlashMsg'),
      detail:
        t('cFlashSummary', { n: info.count, p: info.partitions.length }) +
        (mdl ? '\n' + t('cFlashModel', { model: mdl.name }) : '') +
        (info.wipesData ? '\n' + t('cFlashWipe') : '') +
        (info.risky.length ? '\n' + t('cFlashRisky', { list: info.risky.join(', ') }) : '') +
        '\n\n' + t('cFlashWarn'),
      ok: t('cFlashOk'),
    });
    if (!ok) return { ok: false, reason: 'cancelled' };
    const onProgress = (p) => {
      send('progress', p);
      if (p.raw) log(p.raw);
    };
    return exclusive('op_flash', () => (mock.enabled ? mock.simulate(log, onProgress, 6) : flashFirmware(filePath, { onLog: log, onProgress })));
  });

  h('dump', async ({ outDir }) => {
    const b = blocked('dump');
    if (b) return b;
    if (!outDir) return { ok: false, reason: 'file_not_found' };
    return exclusive('op_dump', async () => {
      const results = mock.enabled
        ? { boot: { ok: false, reason: 'fetch_not_supported', hint: 'Simulado.' } }
        : await dumpCommonPartitions(outDir, { onLog: log, onProgress: (p) => send('progress', p) });
      return { ok: Object.values(results).every((r) => r.ok), results };
    });
  });

  const adbOp = (cap, name, fn, expect) => async () => {
    const b = blocked(cap);
    if (b) return b;
    return exclusive(name, async () => {
      log(`${t(name)}…`);
      const r = mock.enabled ? { ok: true } : await fn();
      if (r.ok && expect) detector.expect(expect);
      return { ok: r.ok, reason: r.reason, output: r.output };
    });
  };
  h('adb:to-bootloader', adbOp('adbToBootloader', 'op_toBootloader', adb.rebootToBootloader, 'fastboot'));
  h('adb:reboot', adbOp('adbReboot', 'op_adbReboot', adb.rebootSystem));
  h('adb:to-recovery', adbOp('adbToRecovery', 'op_toRecovery', adb.rebootRecovery, 'recovery'));
  h('scrcpy', async () => blocked('scrcpy') || (mock.enabled ? { ok: true } : launchScrcpy({ onLog: log })));

  h('info:refresh', async () => {
    await refreshInfo(true);
    return { ok: true };
  });

  h('drivers:status', async () => checkDriversStatus());
  h('drivers:install', async () => exclusive('op_drivers', () => installDrivers({ onLog: log })));
  h('reference', async () => ({ requests: REQUESTS }));

  h('dialog:file', async ({ kind }) => {
    const filters = {
      firmware: [{ name: t('fFirmware'), extensions: ['zip'] }],
      unlock: [{ name: t('fUnlock'), extensions: ['bin', 'json', 'key', '*'] }],
    }[kind] || [];
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters });
    return r.canceled ? null : r.filePaths[0];
  });
  h('dialog:dir', async ({ title }) => {
    const r = await dialog.showOpenDialog(win, { title, properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0];
  });
  h('log:save', saveLog);
  h('open:external', async ({ url }) => {
    if (/^https:\/\//i.test(url || '')) await shell.openExternal(url);
    return { ok: true };
  });
}

async function saveLog() {
  const r = await dialog.showSaveDialog(win, {
    defaultPath: `bq-flash-tool-${new Date().toISOString().slice(0, 10)}.log`,
    filters: [{ name: t('fLog'), extensions: ['log', 'txt'] }],
  });
  if (r.canceled) return { ok: false, reason: 'cancelled' };
  fs.writeFileSync(r.filePath, logBuffer.join('\n') + '\n', 'utf8');
  return { ok: true, file: r.filePath };
}

function buildMenu() {
  const template = [
    {
      label: t('mFile'),
      submenu: [
        { label: t('mSaveLog'), accelerator: 'CmdOrCtrl+S', click: () => saveLog() },
        { label: t('mOpenFolder'), click: () => shell.openPath(appRoot()) },
        { type: 'separator' },
        { role: 'quit', label: t('mQuit') },
      ],
    },
    {
      label: t('mView'),
      submenu: [
        { label: t('mRefresh'), accelerator: 'F5', click: () => detector.tick() },
        { type: 'separator' },
        { role: 'zoomIn', label: t('mZoomIn') },
        { role: 'zoomOut', label: t('mZoomOut') },
        { role: 'resetZoom', label: t('mZoomReset') },
        { type: 'separator' },
        { role: 'togglefullscreen', label: t('mFullscreen') },
        ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }]),
      ],
    },
    {
      label: t('mHelp'),
      submenu: [
        {
          label: t('mAbout'),
          click: () => dialog.showMessageBox(win, { type: 'info', title: 'BQ Flash Tool', message: t('aboutMsg'), detail: t('aboutDetail', { v: app.getVersion() }) }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 940,
    minHeight: 640,
    show: false,
    title: 'BQ Flash Tool',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#16181d' : '#f3f4f6',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    win = null;
  });

  win.loadFile(path.join(__dirname, '..', 'ui', 'index.html'));
  return win;
}

async function start() {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return null;
  }
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  await app.whenReady();
  modelCache = new models.ModelCache(app.getPath('userData'));
  register();
  buildMenu();
  createWindow();
  detector.start();
  app.on('window-all-closed', () => {
    detector.stop();
    app.quit();
  });
  return win;
}

if (!global.__BQ_HARNESS) start();

module.exports = { start, detector };
