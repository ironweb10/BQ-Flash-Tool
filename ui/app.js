(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const invoke = (ch, args) => window.bq.invoke(ch, args);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ic = (name, cls = '') => `<svg class="i ${cls}"><use href="#i-${name}"/></svg>`;

  const store = {
    get: (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {  } },
  };
  const P = { theme: store.get('bq.theme', 'system') };
  const t = I18N.make();
  const dark = window.matchMedia('(prefers-color-scheme: dark)');

  function applyTheme() {
    const resolved = P.theme === 'system' ? (dark.matches ? 'dark' : 'light') : P.theme;
    document.documentElement.dataset.theme = resolved;
    $$('#themeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.themeSet === P.theme));
    invoke('theme:set', { source: P.theme });
  }
  dark.addEventListener('change', () => { if (P.theme === 'system') applyTheme(); });

  function applyStatic() {
    $$('[data-i18n]').forEach((e) => { e.textContent = t(e.dataset.i18n); });
    $$('[data-i18n-html]').forEach((e) => { e.innerHTML = t(e.dataset.i18nHtml); });
    $$('[data-i18n-ph]').forEach((e) => { e.placeholder = t(e.dataset.i18nPh); });
    $$('[data-i18n-title]').forEach((e) => { e.title = t(e.dataset.i18nTitle); });
    $('#logCount').textContent = logLines ? t('logCount', { n: logLines }) : '';
  }

  const S = {
    state: { mode: 'none', serial: null, model: null, count: 0, usbProblem: null, can: {}, waiting: null },
    info: null, busy: null, tab: 'home', fw: null, unlockPath: null, dumpDir: null, photoFor: null, progress: null, drivers: null,
  };

  const MODE_ICON = { none: 'usb', adb: 'phone', 'adb-unauthorized': 'key', 'adb-offline': 'alert', recovery: 'wrench', sideload: 'wrench', fastboot: 'zap', edl: 'cpu' };
  const CAP_NEEDS = {
    unlock: 'fastboot', lock: 'fastboot', unlockFile: 'fastboot', flash: 'fastboot', dump: 'fastboot', fbReboot: 'fastboot', fbPoweroff: 'fastboot', fbInfo: 'fastboot',
    adbToBootloader: 'adb', adbReboot: 'adb', adbToRecovery: 'adb', scrcpy: 'adb', adbInfo: 'adb',
  };
  const PAGE_CAPS = {
    unlock: ['unlock', 'lock', 'unlockFile'], flash: ['flash'], dump: ['dump'],
    remote: ['adbToBootloader', 'adbReboot', 'adbToRecovery', 'scrcpy'],
  };
  const modeLabel = (m) => t('mode_' + m);

  function toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = ic(kind === 'err' ? 'xcircle' : kind === 'warn' ? 'alert' : kind === 'ok' ? 'check' : 'info') + `<span>${esc(msg)}</span>`;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), kind === 'err' ? 7000 : 4000);
  }

  const logBody = $('#logbody');
  let logLines = 0;
  function addLog(line) {
    const div = document.createElement('div');
    if (/error|failed/i.test(line)) div.className = 'err';
    else if (/\b(ok|detected|done)\b/i.test(line)) div.className = 'okl';
    div.textContent = line;
    const stick = logBody.scrollTop + logBody.clientHeight >= logBody.scrollHeight - 30;
    logBody.appendChild(div);
    logLines += 1;
    if (logBody.childElementCount > 1500) logBody.firstChild.remove();
    if (stick) logBody.scrollTop = logBody.scrollHeight;
    $('#logCount').textContent = t('logCount', { n: logLines });
  }
  const note = (msg) => addLog(`[${new Date().toLocaleTimeString()}] ${msg}`);

  function go(tab) {
    S.tab = tab;
    $$('.nav').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.page').forEach((p) => p.classList.toggle('active', p.id === 'page-' + tab));
    $('#content').scrollTop = 0;
    if (tab === 'drivers') checkDrivers();
    if (tab === 'ref') loadRef();
  }
  $$('.nav').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));

  const fbData = () => (S.info && S.info.kind === 'fastboot' ? S.info.data : null);
  const adbData = () => (S.info && S.info.kind === 'adb' && S.info.data && S.info.data.ok ? S.info.data : null);
  const model = () => (S.info && S.info.model) || null;

  function chipSub() {
    const st = S.state;
    if (st.waiting) return t('chipWaiting');
    const fb = fbData();
    const ad = adbData();
    const mdl = model();
    switch (st.mode) {
      case 'none': return st.usbProblem ? t('chipUsbProblem') : t('chipNone');
      case 'fastboot': return [mdl ? mdl.name : fb && fb.product, st.serial, fb ? (fb.unlocked ? t('bootUnlocked') : t('bootLocked')) : ''].filter(Boolean).join(' · ');
      case 'adb':
      case 'recovery': return [mdl ? mdl.name : ad ? `${ad.manufacturer || ''} ${ad.model || ''}`.trim() : st.model, st.serial].filter(Boolean).join(' · ');
      case 'adb-unauthorized': return t('chipUnauth');
      case 'edl': return t('chipEdl');
      default: return st.serial || '';
    }
  }

  function applyCaps() {
    const st = S.state;
    $$('[data-cap]').forEach((el) => {
      const cap = el.dataset.cap;
      const allowed = !!st.can[cap];
      el.disabled = !allowed || !!S.busy || el.dataset.hold === '1';
      if (!allowed) el.title = t('capReq', { need: t('needs_' + CAP_NEEDS[cap]) });
      else if (S.busy) el.title = t('busyTip');
      else el.removeAttribute('title');
    });
    $$('[data-act="drivers-install"]').forEach((el) => { el.disabled = !!S.busy; });
  }

  function bannerFor(page) {
    const needs = $('#page-' + page).dataset.needs;
    const st = S.state;
    if ((PAGE_CAPS[page] || []).some((c) => st.can[c])) return null;
    const need = t('needs_' + needs);
    if (st.mode === 'none') {
      return st.usbProblem
        ? { cls: 'warn', icon: 'usb', title: t('bnUsbTitle'), text: t('bnUsbText', { name: st.usbProblem }), action: [t('bnInstallDrivers'), 'go-drivers'] }
        : { cls: 'warn', icon: 'usb', title: t('bnNoneTitle'), text: t('bnNoneText', { need }), action: [t('bnHowConnect'), 'go-home'] };
    }
    if (st.mode === 'adb-unauthorized') return { cls: 'warn', icon: 'key', title: t('bnUnauthTitle'), text: t('bnUnauthText'), action: [t('bnSearchAgain'), 'rescan'] };
    if (st.mode === 'adb-offline') return { cls: 'warn', icon: 'alert', title: t('bnOfflineTitle'), text: t('bnOfflineText'), action: [t('bnSearchAgain'), 'rescan'] };
    if (st.mode === 'edl') return { cls: 'edl', icon: 'cpu', title: t('bnEdlTitle'), text: t('bnEdlText') };
    if (needs === 'fastboot') {
      return { cls: 'fb', icon: 'zap', title: t('bnNeedFbTitle', { mode: modeLabel(st.mode) }), text: t('bnNeedFbText'), action: st.can.adbToBootloader ? [t('bnToBootloader'), 'adb-to-bootloader'] : null };
    }
    return { cls: 'adb', icon: 'phone', title: t('bnNeedAdbTitle', { mode: modeLabel(st.mode) }), text: t('bnNeedAdbText'), action: st.can.fbReboot ? [t('bnLeaveFastboot'), 'fb-reboot'] : null };
  }

  function renderBanners() {
    Object.keys(PAGE_CAPS).forEach((page) => {
      const el = $('#page-' + page + ' .banner');
      const b = bannerFor(page);
      if (!b) { el.hidden = true; return; }
      el.hidden = false;
      el.className = 'banner ' + b.cls;
      el.innerHTML = `<span class="bicon">${ic(b.icon)}</span><div class="btext"><b>${esc(b.title)}</b>${esc(b.text || '')}</div>` +
        (b.action ? `<button class="btn primary" data-act="${b.action[1]}">${esc(b.action[0])}</button>` : '');
    });
  }

  function renderNav() {
    $$('.nav[data-needs]').forEach((n) => n.classList.toggle('locked', !(PAGE_CAPS[n.dataset.tab] || []).some((c) => S.state.can[c])));
  }

  function renderHeader() {
    const st = S.state;
    $('#devChip').dataset.mode = st.mode;
    $('#chipMode').textContent = modeLabel(st.mode);
    $('#chipSub').textContent = chipSub();
    $('#waitStrip').hidden = !st.waiting;
    if (st.waiting) $('#waitText').textContent = t('waitingFor', { mode: modeLabel(st.waiting) });
  }

  const row = (k, v) => `<span class="k">${esc(t(k))}</span><span>${v}</span>`;
  const pill = (cls, icon, text) => `<span class="pill ${cls}">${ic(icon)}${esc(text)}</span>`;

  function guideHtml() {
    const steps = (p, n) => Array.from({ length: n }, (_, i) => `<li>${esc(t(p + (i + 1)))}</li>`).join('');
    return `<div class="guide">
      <div><h3><span class="tag adb">ADB</span> ${esc(t('guideAdbTitle'))}</h3><ol>${steps('guideAdb', 4)}</ol></div>
      <div><h3><span class="tag fb">FASTBOOT</span> ${esc(t('guideFbTitle'))}</h3><ol>${steps('guideFb', 4)}</ol></div></div>`;
  }

  function profileHtml() {
    const m = model();
    const st = S.state;
    const fb = fbData();
    if (!m) {
      if (st.mode === 'fastboot' && fb && fb.product) return `<div class="profile">${ic('info')} ${esc(t('modelFbUnknown', { chip: fb.product }))}</div>`;
      return '';
    }
    const conf = m.confidence === 'high' ? pill('ok', 'check', t('conf_high')) : pill('warn', 'info', t('conf_probable'));
    let h = `<div class="profile"><h3>${ic('phone')} ${esc(t('modelTitle'))}: <b>${esc(m.name)}</b> ${conf}${m.remembered ? ` <span class="muted small">(${esc(t('modelRemembered'))})</span>` : ''}</h3>`;
    h += `<div class="muted">${esc(t('modelChipset'))}: ${esc(m.chipset)}</div>`;
    if (!m.qualcomm) h += `<ul><li style="color:var(--bad)">${esc(t('modelNotQualcomm'))}</li></ul>`;
    if (m.family === 'vegetalte') {
      h += `<ul><li>${esc(t('keysBootloader'))}</li><li>${esc(t('keysRecovery'))}</li><li>${esc(t('tipUnlockGo'))}</li><li>${esc(t('tipNoFetch'))}</li></ul>`;
    }
    return h + '</div>';
  }

  function renderHome() {
    const st = S.state;
    let body = '';
    let facts = '';
    const dsc = (key) => `<p class="desc" style="margin:8px 0 0">${t(key)}</p>`;

    if (st.mode === 'none') body = dsc('homeNone') + guideHtml();
    else if (st.mode === 'fastboot') {
      body = dsc('homeFb');
      const fb = fbData();
      facts = fb
        ? row('factProduct', esc(fb.product || t('unknown'))) + row('factSerial', esc(fb.serial || st.serial)) +
          row('factBootloader', fb.unlocked ? pill('ok', 'unlock', t('pillUnlocked')) : pill('warn', 'lock', t('pillLocked')))
        : row('factSerial', esc(st.serial)) + row('factState', `<span class="muted">${esc(t('factReading'))}</span>`);
    } else if (st.mode === 'adb' || st.mode === 'recovery' || st.mode === 'sideload') {
      body = dsc(st.mode === 'adb' ? 'homeAdb' : 'homeRec');
      const ad = adbData();
      facts = ad
        ? row('factModel', esc(`${ad.manufacturer || ''} ${ad.model || ''}`.trim() || t('unknown'))) + row('factCodename', esc(ad.device || '—')) +
          row('factAndroid', esc(`${ad.androidVersion || '—'} (${ad.buildId || '—'})`)) + row('factRam', ad.ramTotalMB ? ad.ramTotalMB + ' MB' : '—') +
          row('factStorage', ad.storage ? esc(t('storageFmt', { total: ad.storage.totalGB, free: ad.storage.availableGB })) : '—') + row('factSerial', esc(st.serial))
        : row('factSerial', esc(st.serial)) + row('factState', `<span class="muted">${esc(t('factReading'))}</span>`);
    } else if (st.mode === 'adb-unauthorized') body = dsc('homeUnauth');
    else if (st.mode === 'adb-offline') body = dsc('homeOffline');
    else if (st.mode === 'edl') body = dsc('homeEdl');
    if (st.count > 1) body += `<p class="desc" style="margin:10px 0 0;color:var(--warn)">${ic('alert')} ${esc(t('multiDev', { n: st.count }))}</p>`;

    $('#homeStatus').innerHTML =
      `<div class="hero m-${st.mode}"><div class="big">${ic(MODE_ICON[st.mode] || 'usb')}</div><div style="flex:1"><h2>${esc(t('mtitle_' + st.mode))}</h2>${body}</div></div>` +
      (facts ? `<div class="facts">${facts}</div>` : '') + profileHtml();

    const fb = fbData();
    $('#rawCard').hidden = !fb;
    if (fb) $('#rawVars').textContent = (fb.allVarsRaw || '') + '\n--- oem device-info ---\n' + (fb.deviceInfoRaw || '');

    const ad = adbData();
    const name = model() ? model().name : ad && ad.model ? `${ad.manufacturer || ''} ${ad.model}`.trim() : null;
    if (name && S.photoFor !== name) {
      S.photoFor = name;
      $('#modelInput').value = name;
      lookupPhoto(name);
    }
  }

  function renderUnlock() {
    const fb = fbData();
    $('#lockPill').innerHTML = fb
      ? (fb.unlocked ? pill('ok', 'unlock', t('pillBlUnlocked')) : pill('warn', 'lock', t('pillBlLocked')))
      : pill('', 'info', t('pillBlUnknown'));
    $('#btnUnlockFile').dataset.hold = S.unlockPath ? '0' : '1';
  }

  function renderOp() {
    $('#opbar').hidden = !S.busy;
    if (S.busy) {
      $('#opName').textContent = S.busy + '…';
      if (!S.progress) { $('#opProg').removeAttribute('value'); $('#opStep').textContent = ''; }
    } else S.progress = null;
  }

  function renderFw() {
    if (!S.fw) return;
    const r = S.fw.res;
    $('#fwCard').hidden = false;
    $('#fwPath').textContent = S.fw.path;
    if (!r) { $('#fwTitle').textContent = t('fwAnalyzing'); $('#fwSummary').innerHTML = ''; return; }
    if (!r.ok) {
      const msg = { bat_not_found: 'fwNoBat', bat_empty: 'fwBatEmpty', bad_format: 'fwBadFormat', file_not_found: 'fwNotFound' }[r.reason];
      $('#fwTitle').textContent = t('fwInvalid');
      $('#fwSummary').innerHTML = `<ul class="warnlist"><li class="bad">${ic('xcircle')}${esc(msg ? t(msg) : r.message || r.reason)}</li></ul>`;
      return;
    }
    $('#fwTitle').textContent = t('fwValid', { bat: r.bat });
    let h = `<div class="row" style="margin:10px 0"><span class="pill">${esc(t('nCommands', { n: r.count }))}</span><span class="pill">${esc(t('nPartitions', { n: r.partitions.length }))}</span></div>` +
      `<div>${r.partitions.map((p) => `<span class="chip">${esc(p)}</span>`).join('')}</div><ul class="warnlist">`;
    if (r.missing.length) h += `<li class="bad">${ic('xcircle')}${esc(t('fwMissing', { list: r.missing.join(', ') }))}</li>`;
    if (r.mismatch) h += `<li class="warn">${ic('alert')}${esc(t('fwMismatch', { other: r.mismatch, model: r.modelName }))}</li>`;
    if (r.wipesData) h += `<li class="warn">${ic('alert')}${esc(t('fwWipes'))}</li>`;
    if (r.risky.length) h += `<li class="warn">${ic('alert')}${esc(t('fwRisky', { list: r.risky.join(', ') }))}</li>`;
    if (!r.missing.length) h += `<li class="ok">${ic('check')}${esc(t('fwAllOk'))}</li>`;
    $('#fwSummary').innerHTML = h + '</ul>';
  }

  function renderDrivers() {
    const r = S.drivers;
    if (!r) { $('#driversPill').innerHTML = pill('', 'info', t('drvChecking')); return; }
    const cls = { installed: ['ok', 'check'], driver_problem: ['bad', 'alert'], unknown: ['warn', 'info'], powershell_not_found: ['warn', 'info'] }[r.status] || ['', 'info'];
    $('#driversPill').innerHTML = pill(cls[0], cls[1], t('drv_' + r.status) === 'drv_' + r.status ? r.status : t('drv_' + r.status));
    const d = $('#driversDump');
    d.hidden = !(r.devices && r.devices.length);
    if (!d.hidden) d.textContent = r.devices.map((x) => `${x.FriendlyName || '(?)'}  [${x.Status}]\n  ${x.InstanceId}`).join('\n');
  }

  function render() {
    renderHeader(); renderNav(); renderBanners(); renderHome(); renderUnlock(); renderOp(); renderFw(); renderDrivers(); applyCaps();
    $('#btnFlash').dataset.hold = S.fw && S.fw.res && S.fw.res.ok && !S.fw.res.missing.length ? '0' : '1';
    applyCaps();
  }

  function report(labelKey, r, okKey) {
    if (!r || r.reason === 'cancelled') return;
    const label = t(labelKey);
    if (r.ok) { toast(okKey ? t(okKey) : t('rOk', { label }), 'ok'); note(t('rOk', { label })); return; }
    let msg;
    if (r.reason === 'missing_files') msg = t('why_missing_files', { list: (r.missing || []).join(', ') });
    else if (r.reason === 'unlock_failed') msg = r.hint || t('why_unknown');
    else if (r.reason === 'blocked_by_mode' || r.reason === 'busy') msg = r.message;
    else msg = I18N.DICT.en['why_' + r.reason] ? t('why_' + r.reason) : r.message || r.reason || t('why_unknown');
    toast(`${label}: ${msg}`, 'err');
    note(t('rErr', { label, msg }) + (r.command ? ` (${r.command})` : ''));
    if (r.output) addLog(r.output.trim());
  }

  async function pickFirmware(path) {
    S.fw = { path, res: null };
    render();
    const r = await invoke('flash:inspect', { filePath: path });
    S.fw = { path, res: r };
    render();
  }

  async function checkDrivers() {
    S.drivers = null; renderDrivers();
    S.drivers = await invoke('drivers:status');
    renderDrivers();
  }

  async function lookupPhoto(name) {
    const box = $('#photoResult');
    if (!name) return;
    box.innerHTML = `<p class="muted small">${esc(t('photoSearching'))}</p>`;
    try {
      const resp = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/` + encodeURIComponent(name.replace(/\s+/g, '_')));
      if (!resp.ok) throw new Error('nf');
      const d = await resp.json();
      const img = d.thumbnail ? d.thumbnail.source : null;
      box.innerHTML = `<div class="model-photo">${img ? `<img src="${esc(img)}" alt="" />` : ''}<div class="txt"><b style="color:var(--text)">${esc(d.title)}</b><br>${esc(d.extract || '')}</div></div>`;
    } catch (e) {
      box.innerHTML = `<p class="muted small">${esc(t('photoNone'))}</p>`;
    }
  }

  let refData = null;
  async function loadRef() {
    if (!refData) refData = (await invoke('reference')).requests;
    $('#refList').innerHTML = refData.map((q) => `<div class="req"><h3>${esc(q.name)}</h3>
      <div class="url">${esc(q.method)} ${esc(q.url)}</div>${q.altUrl ? `<div class="url">alt: ${esc(q.altUrl)}</div>` : ''}
      <div class="meta"><span class="dead">${esc(t('refStatus'))}:</span> ${esc(q.status)}</div>
      <div class="meta"><b>${esc(t('refArchive'))}:</b> ${esc(q.archiveNote || '')}</div>
      ${q.waybackSearch ? `<div class="meta"><a href="#" data-ext="${esc(q.waybackSearch)}">${esc(t('refWayback'))} ${ic('external')}</a></div>` : ''}</div>`).join('');
  }

  const ACTIONS = {
    'go-home': () => go('home'),
    'go-drivers': () => go('drivers'),
    rescan: async () => { note(t('searching')); await invoke('state:refresh'); },
    'adb-to-bootloader': async () => report('lblToBootloader', await invoke('adb:to-bootloader'), 'okToBootloader'),
    'adb-to-recovery': async () => report('lblToRecovery', await invoke('adb:to-recovery'), 'okToRecovery'),
    'adb-reboot': async () => report('lblReboot', await invoke('adb:reboot'), 'okReboot'),
    scrcpy: async () => report('lblScreen', await invoke('scrcpy'), 'okScreen'),
    'fb-reboot': async () => report('lblFbReboot', await invoke('fb:reboot'), 'okFbReboot'),
    'fb-poweroff': async () => {
      const r = await invoke('fb:poweroff');
      if (!r.ok && r.hint) { toast(r.hint, 'warn'); note(r.hint); } else report('lblPoweroff', r, 'okPoweroff');
    },
    unlock: async () => report('lblUnlock', await invoke('unlock'), 'okUnlock'),
    lock: async () => report('lblLock', await invoke('lock'), 'okLock'),
    'pick-unlock': async () => {
      const p = await invoke('dialog:file', { kind: 'unlock' });
      if (p) { S.unlockPath = p; $('#unlockPath').value = p; render(); }
    },
    'unlock-file': async () => report('lblUnlockFile', await invoke('unlock-file', { filePath: S.unlockPath })),
    'pick-fw-zip': async () => { const p = await invoke('dialog:file', { kind: 'firmware' }); if (p) pickFirmware(p); },
    'pick-fw-dir': async () => { const p = await invoke('dialog:dir', { title: t('pickDir') }); if (p) pickFirmware(p); },
    flash: async () => report('lblFlash', await invoke('flash:start', { filePath: S.fw && S.fw.path }), 'okFlash'),
    'pick-dump': async () => {
      const p = await invoke('dialog:dir', { title: t('outFolder') });
      if (p) { S.dumpDir = p; $('#dumpDir').value = p; $('#btnDump').dataset.hold = '0'; applyCaps(); }
    },
    dump: async () => {
      const r = await invoke('dump', { outDir: S.dumpDir });
      if (r.reason === 'cancelled') return;
      const res = r.results || {};
      const lines = Object.entries(res).map(([k, v]) => (v.ok ? `OK     ${k} -> ${v.file}` : `ERROR  ${k}: ${v.reason}`));
      const hint = Object.values(res).map((v) => v.hint).find(Boolean);
      $('#dumpResult').innerHTML = `<pre class="dump">${esc(lines.join('\n') + (hint ? '\n\n' + hint : ''))}</pre>`;
      report('lblDump', r);
    },
    'drivers-status': () => checkDrivers(),
    'drivers-install': async () => { report('lblDrivers', await invoke('drivers:install')); checkDrivers(); },
  };

  document.addEventListener('click', (e) => {
    const ext = e.target.closest('[data-ext]');
    if (ext) { e.preventDefault(); invoke('open:external', { url: ext.dataset.ext }); return; }
    const g = e.target.closest('[data-goto]');
    if (g && !g.disabled) { go(g.dataset.goto); return; }
    const a = e.target.closest('[data-act]');
    if (a && !a.disabled && ACTIONS[a.dataset.act]) ACTIONS[a.dataset.act]();
  });

  $('#btnRescan').addEventListener('click', () => ACTIONS.rescan());
  $('#btnPhoto').addEventListener('click', () => lookupPhoto($('#modelInput').value.trim()));
  $('#modelInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') lookupPhoto(e.target.value.trim()); });

  $$('#themeSeg button').forEach((b) => b.addEventListener('click', () => { P.theme = b.dataset.themeSet; store.set('bq.theme', P.theme); applyTheme(); }));

  $('#btnLogToggle').addEventListener('click', () => {
    const d = $('#logdock');
    d.classList.toggle('collapsed');
    $('#logChev').innerHTML = `<use href="#i-${d.classList.contains('collapsed') ? 'chevr' : 'chevd'}"/>`;
  });
  $('#btnLogClear').addEventListener('click', () => { logBody.textContent = ''; logLines = 0; $('#logCount').textContent = ''; });
  $('#btnLogCopy').addEventListener('click', async () => { await navigator.clipboard.writeText(logBody.innerText); toast(t('tLogCopied'), 'ok'); });
  $('#btnLogSave').addEventListener('click', async () => { const r = await invoke('log:save'); if (r.ok) toast(t('tLogSaved'), 'ok'); });

  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach((ev) => window.addEventListener(ev, (e) => { e.preventDefault(); if (S.tab === 'flash') drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => window.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  window.addEventListener('drop', (e) => {
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (!f) return;
    const p = window.bq.pathForFile(f);
    if (p) { go('flash'); pickFirmware(p); }
  });

  window.bq.on('state', (st) => {
    const prev = S.state.mode;
    S.state = st;
    render();
    if (st.mode !== prev && !S.busy) {
      if (st.mode === 'none') toast(t('tDisconnected'));
      else toast(t('tDetected', { mode: modeLabel(st.mode) }), st.mode.startsWith('adb-') || st.mode === 'edl' ? 'warn' : 'ok');
    }
  });
  window.bq.on('info', (info) => { S.info = info; render(); });
  window.bq.on('busy', ({ busy }) => { S.busy = busy; render(); });
  window.bq.on('log', addLog);
  window.bq.on('progress', (p) => {
    S.progress = p;
    if (typeof p.percent === 'number') $('#opProg').value = p.percent;
    $('#opStep').textContent = p.total ? `${t('stepOf', { i: p.index, n: p.total })} · ${p.command || ''}` : p.partition || '';
  });

  (async () => {
    applyStatic();
    applyTheme();
    const init = await invoke('state:get');
    S.state = init.state;
    S.info = init.info;
    S.busy = init.busy;
    $('#mockBadge').hidden = !init.mock;
    (init.log || []).forEach(addLog);
    note(t('logStarted'));
    render();
  })();
})();
