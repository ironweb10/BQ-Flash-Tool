(function (root) {
  'use strict';

  const en = {
    mock: 'SIMULATED', themeSystem: 'System theme', themeLight: 'Light theme', themeDark: 'Dark theme',
    rescan: 'Scan', rescanTip: 'Scan again now (F5)',
    grpDevice: 'Device', grpBootloader: 'Bootloader', grpTools: 'Tools',
    navHome: 'Home', navUnlock: 'Unlock', navFlash: 'Flash', navDump: 'Extract', navRemote: 'Remote control', navDrivers: 'USB drivers', navRef: 'BQ servers',

    mode_none: 'No device', mode_adb: 'Android (ADB)', 'mode_adb-unauthorized': 'ADB unauthorized', 'mode_adb-offline': 'ADB offline',
    mode_recovery: 'Recovery', mode_sideload: 'Sideload', mode_fastboot: 'Fastboot', mode_edl: 'EDL (9008)',
    mtitle_none: 'No phone connected', mtitle_adb: 'Phone in Android with USB debugging', 'mtitle_adb-unauthorized': 'The phone is waiting for your authorization',
    'mtitle_adb-offline': 'ADB sees the phone but it is not responding', mtitle_recovery: 'Phone in recovery mode', mtitle_sideload: 'Phone in recovery (sideload)',
    mtitle_fastboot: 'Phone in bootloader (fastboot)', mtitle_edl: 'Phone in emergency download mode',
    needs_fastboot: 'Fastboot mode', needs_adb: 'Android with USB debugging (ADB)',
    capReq: 'Requires {need}', busyTip: 'An operation is in progress',

    chipNone: 'Connect the phone via USB', chipUsbProblem: 'Windows sees a USB device with a driver problem', chipWaiting: 'Waiting for it to change mode…',
    chipUnauth: 'Accept “Allow USB debugging” on the phone', chipEdl: 'Fastboot and ADB do not work in this mode',
    bootUnlocked: 'bootloader unlocked', bootLocked: 'bootloader locked',
    waitingFor: 'Waiting for the phone to show up in {mode}… (detected automatically)',

    homeTitle: 'Home', homeSub: 'The app detects the phone’s mode by itself and only enables what that mode allows.',
    homeNone: 'Connect the phone via USB. Once it appears, this screen shows its mode and details automatically.',
    homeFb: 'You can unlock, flash firmware and leave fastboot. Android (ADB) functions are locked.',
    homeAdb: 'You can reboot to bootloader or recovery and control the screen. Fastboot functions are locked until it enters the bootloader.',
    homeRec: 'Only reboot actions are available in this mode.',
    homeUnauth: 'The phone is connected but this PC must be authorized: look at its screen and tap <b>Allow USB debugging</b> (tick “Always allow”).',
    homeOffline: 'Unplug and reconnect the cable. If it persists, try another USB port or reinstall the drivers.',
    homeEdl: 'Qualcomm emergency download mode (VID 05C6 / PID 9008). This tool does not speak that protocol (Sahara/Firehose): use <a href="#" data-ext="https://github.com/bkerler/edl">bkerler/edl</a>. To leave it, hold Power for about 10 s.',
    multiDev: '{n} devices are connected. Leave only one to avoid mistakes.',
    factProduct: 'Chipset / product', factSerial: 'Serial number', factBootloader: 'Bootloader', factState: 'Status', factModel: 'Model', factCodename: 'Codename',
    factAndroid: 'Android', factRam: 'RAM', factStorage: 'Storage', factReading: 'Reading data…', unknown: '(unknown)',
    storageFmt: '{total} GB total · {free} GB free', pillUnlocked: 'Unlocked', pillLocked: 'Locked',
    quickTitle: 'Quick actions', quickDesc: 'Buttons are enabled according to the detected mode.', quickAdb: 'Phone in Android', quickFb: 'Phone in bootloader',
    actToBootloader: 'Reboot to bootloader (fastboot)', actToRecovery: 'Reboot to recovery', actReboot: 'Reboot Android', actScreen: 'View and control the screen',
    actFbReboot: 'Leave fastboot (boot Android)', actPoweroff: 'Power off the phone', actGoUnlock: 'Go to unlock…', actGoFlash: 'Go to flashing…',
    photoTitle: 'Model photo', photoDesc: 'Fastboot does not expose the marketing name. In ADB mode it is filled in automatically; otherwise type it. Visual reference only (Wikipedia).',
    photoPh: 'e.g. BQ Aquaris E5 4G', photoBtn: 'Find photo', photoSearching: 'Searching…', photoNone: 'No Wikipedia results for that name.',
    rawTitle: 'All bootloader data',

    modelTitle: 'Identified model', conf_high: 'Confirmed', conf_probable: 'Probable', modelRemembered: 'identified earlier over ADB',
    modelFbUnknown: 'Fastboot only reports the chipset ({chip}). Connect it once over ADB so the exact model can be identified.',
    modelNotQualcomm: 'This model uses a MediaTek chip: this tool (Qualcomm fastboot) is not compatible.',
    modelChipset: 'Chipset', modelKeys: 'How to enter each mode',
    keysBootloader: 'Bootloader: with the phone off, hold Vol− + Power; when it vibrates release Power, wait a second, then release Vol−.',
    keysRecovery: 'Recovery: with the phone off, hold Vol+ + Power; when it vibrates release Power, wait a second, then release Vol+.',
    tipUnlockGo: 'This bootloader has no “flashing unlock”: the unlock that works is “oem unlock-go” (the app tries them all).',
    tipNoFetch: 'Extraction over fastboot is not supported by this bootloader.',
    guideAdbTitle: 'Android mode', guideFbTitle: 'Bootloader mode',
    guideAdb1: 'Boot the phone normally.', guideAdb2: 'Settings → About phone → tap “Build number” 7 times.',
    guideAdb3: 'Developer options → enable “USB debugging” (and “OEM unlocking” if present).', guideAdb4: 'Connect the cable and accept the prompt on the screen.',
    guideFb1: 'Power the phone off.', guideFb2: 'Hold your model’s key combination (usually Vol− + Power).', guideFb3: 'Connect the cable to the PC.',
    guideFb4: 'Or, from Android with ADB, use “Reboot to bootloader”.',

    bnNoneTitle: 'No phone is connected', bnNoneText: 'This section needs {need}.', bnHowConnect: 'How to connect it',
    bnUsbTitle: 'Windows sees a USB device with a problem', bnUsbText: '“{name}”. Usually the driver is missing.', bnInstallDrivers: 'Install drivers',
    bnUnauthTitle: 'The phone has not authorized this PC', bnUnauthText: 'Look at the phone screen and tap “Allow USB debugging”.', bnSearchAgain: 'Scan again',
    bnOfflineTitle: 'ADB sees the phone but it is not responding', bnOfflineText: 'Unplug and reconnect the cable (and try another USB port).',
    bnEdlTitle: 'The phone is in EDL mode (9008)', bnEdlText: 'Fastboot and ADB do not work in this mode. Hold Power for about 10 s to reboot it, or use an EDL tool (e.g. bkerler/edl).',
    bnNeedFbTitle: 'You are in {mode}. This needs Fastboot mode', bnNeedFbText: 'Reboot the phone into the bootloader; it will be detected automatically.', bnToBootloader: 'Reboot to bootloader',
    bnNeedAdbTitle: 'You are in {mode}. This needs Android with USB debugging', bnNeedAdbText: 'Boot the phone normally with USB debugging enabled.', bnLeaveFastboot: 'Leave fastboot',

    tDetected: 'Detected: {mode}', tDisconnected: 'Device disconnected', tLogCopied: 'Log copied', tLogSaved: 'Log saved',
    rOk: '{label}: done', rErr: 'ERROR {label}: {msg}',
    lblToBootloader: 'Reboot to bootloader', lblToRecovery: 'Reboot to recovery', lblReboot: 'Reboot Android', lblScreen: 'Screen control',
    lblFbReboot: 'Leave fastboot', lblPoweroff: 'Power off', lblUnlock: 'Unlock', lblLock: 'Lock', lblUnlockFile: 'Unlock file',
    lblFlash: 'Flashing', lblDump: 'Extraction', lblDrivers: 'Install drivers',
    okToBootloader: 'Rebooting… it will be detected in fastboot automatically', okToRecovery: 'Rebooting to recovery', okReboot: 'Rebooting Android', okScreen: 'scrcpy opened in another window',
    okFbReboot: 'Rebooting to Android', okPoweroff: 'Powering off', okUnlock: 'Bootloader unlocked (confirm on the phone if it asks)', okLock: 'Bootloader locked',
    okFlash: 'Flashing complete. You can now reboot the phone.',
    why_connection_error: 'The phone is not detected in fastboot. Check the cable and drivers.', why_timeout_error: 'The operation timed out.',
    why_not_found: 'The required tool (fastboot/adb/scrcpy) was not found.', why_bat_not_found: 'The package contains no fastboot .bat file.',
    why_bat_empty: 'The .bat contains no flashing commands.', why_device_not_detected: 'The phone stopped being detected during the process.',
    why_missing_files: 'Images missing from the package: {list}', why_scrcpy_not_found: 'scrcpy is not in tools/scrcpy.', why_setup_exe_not_found: 'drivers/Setup.exe not found.',
    why_unknown: 'Unknown error', why_blocked_by_mode: 'This action is not available in the current mode ({mode}).', why_busy: 'An operation is already in progress ({op}).',

    unlockTitle: 'Bootloader unlock', unlockSub: 'Local fastboot methods. They do not use any BQ server.',
    unlockCard1: 'Unlock / lock',
    unlockDesc1: 'Tries <code>flashing unlock</code>, <code>unlock_critical</code> and <code>oem unlock-go</code>. <b>It erases all data on the phone.</b> If your model required the code signed by BQ’s server, it cannot be generated (see “BQ servers”).',
    btnUnlock: 'Unlock', btnLock: 'Lock again', unlockCard2: 'Unlock with a file',
    unlockDesc2: 'If you saved an <code>unlock-code.bin</code> from when BQ’s service worked, it is applied here offline.',
    noFile: 'No file selected', choose: 'Choose…', apply: 'Apply', pillBlUnlocked: 'Bootloader unlocked', pillBlLocked: 'Bootloader locked', pillBlUnknown: 'Unknown status',

    flashTitle: 'Flash firmware', flashSub: '.zip package or folder with the fastboot .bat (original BQ format).',
    dropTitle: 'Drop the firmware here', dropKinds: '(.zip or folder)', pickZip: 'Choose .zip…', pickDir: 'Choose folder…',
    dropHint: 'You can load it with the phone in any mode; only flashing requires fastboot.', btnFlash: 'Flash',
    fwAnalyzing: 'Analyzing package…', fwValid: 'Valid package · {bat}', fwInvalid: 'Invalid package',
    fwNoBat: 'No fastboot .bat found in the package.', fwBatEmpty: 'The .bat has no flashing commands.', fwBadFormat: 'Invalid format: use a .zip or a folder.', fwNotFound: 'That path does not exist.',
    nCommands: '{n} commands', nPartitions: '{n} partitions',
    fwMissing: 'Images referenced by the .bat are missing: {list}. It cannot be flashed.', fwWipes: 'This package erases the phone’s data (userdata/cache).',
    fwRisky: 'It touches sensitive bootloader partitions: {list}. A failure here can brick the phone.', fwAllOk: 'All referenced images are in the package.',
    fwMismatch: 'The package name looks like another model ({other}) and your phone is {model}. Make sure it is the right firmware.',

    dumpTitle: 'Extract firmware', dumpSub: 'Tries to dump partitions with <code>fastboot fetch</code>.',
    dumpDesc: 'On bootloaders from this era (Qualcomm MSM89xx, ~2015-2017) it is usually <b>not supported</b>: fastboot is mostly a write protocol. The real route is EDL (9008) with Sahara/Firehose, e.g. <a href="#" data-ext="https://github.com/bkerler/edl">bkerler/edl</a>.',
    outFolder: 'Output folder', chooseFolder: 'Choose folder…', btnDump: 'Try to extract',

    remoteTitle: 'Remote control (ADB)', remoteSub: 'Requires Android booted with USB debugging enabled and authorized on this PC.',
    rebootOther: 'Reboot into another mode', btnBootloader: 'Bootloader (fastboot)', screenTitle: 'View and control the screen',
    screenDesc: 'Opens <a href="#" data-ext="https://github.com/Genymobile/scrcpy">scrcpy</a> (open source, Genymobile, included) in a separate window: the PC mouse and keyboard control the phone.',
    screenBtn: 'Open phone screen',

    driversTitle: 'USB drivers', driversSub: 'Original BQ drivers (ADB / fastboot), bundled with the app.', recheck: 'Check again', installDrivers: 'Install BQ drivers',
    driversNote: 'Installation asks for administrator rights (UAC). With no phone connected there is no way to tell whether they are already installed.',
    drvChecking: 'Checking…', drv_installed: 'Drivers installed and working', drv_driver_problem: 'A USB device has a driver problem',
    drv_no_device_detected: 'No phone connected: cannot check', drv_unknown: 'Unknown status', drv_not_applicable: 'Only needed on Windows', drv_powershell_not_found: 'Could not query Windows (PowerShell)',

    refTitle: 'BQ servers', refSub: 'What the original tools requested, whether they are still alive and where a useful copy remains.', refStatus: 'Status', refArchive: 'Archive.org', refWayback: 'Search the Wayback Machine',

    log: 'Log', copy: 'Copy', saveEllipsis: 'Save…', clear: 'Clear', logCount: '{n} lines', logStarted: 'App started. Scanning for devices automatically…',
    stepOf: 'Step {i}/{n}', searching: 'Scanning for devices…',

    op_reboot: 'Rebooting', op_poweroff: 'Powering off', op_unlock: 'Unlocking', op_lock: 'Locking', op_unlockFile: 'Applying unlock file',
    op_flash: 'Flashing firmware', op_dump: 'Extracting partitions', op_drivers: 'Installing drivers', op_toBootloader: 'Rebooting to bootloader',
    op_adbReboot: 'Rebooting Android', op_toRecovery: 'Rebooting to recovery',
    cOk: 'Continue', cCancel: 'Cancel', cTitle: 'Confirm',
    cUnlockMsg: 'Unlock the bootloader?', cUnlockDetail: 'Unlocking ERASES all data on the phone (factory reset) and may void the warranty.\n\nIf the phone asks, confirm on its screen too.', cUnlockOk: 'Unlock',
    cLockMsg: 'Lock the bootloader again?', cLockDetail: 'If the installed firmware is not the original signed one, the phone may stop booting. It also erases the data.', cLockOk: 'Lock',
    cFileMsg: 'Apply this unlock file?', cFileDetail: '{file}\n\nUnlocking erases the phone’s data.', cFileOk: 'Apply',
    cFlashMsg: 'Flash this firmware?', cFlashSummary: '{n} commands ({p} partitions).', cFlashWipe: '• This package ERASES the phone’s data.', cFlashRisky: '• It includes sensitive bootloader partitions: {list}.',
    cFlashModel: '• Detected model: {model}.',
    cFlashWarn: 'Do not unplug the cable or turn off the PC during the process. An interrupted or wrong flash can brick the phone.', cFlashOk: 'Flash',
    fFirmware: 'Firmware (zip)', fUnlock: 'Unlock file', fLog: 'Log',
    mFile: 'File', mSaveLog: 'Save log…', mOpenFolder: 'Open application folder', mQuit: 'Quit', mView: 'View', mRefresh: 'Refresh status',
    mZoomIn: 'Zoom in', mZoomOut: 'Zoom out', mZoomReset: 'Actual size', mFullscreen: 'Full screen', mHelp: 'Help', mAbout: 'About',
    aboutMsg: 'BQ Flash Tool', aboutDetail: 'Version {v}\nfastboot/adb: Google · scrcpy: Genymobile',
    lReboot: 'Rebooting to Android…', lPoweroff: 'Powering off (oem poweroff)…', lDetected: 'Device detected: {mode}{serial}', lGone: 'No device detected any more.',
    lModel: 'Model identified: {model} ({conf})',
    b_alreadyUnlocked: 'The device is already unlocked.', b_trying: 'Trying: fastboot {cmd}',
    b_accepted: 'Command accepted. Confirm on the phone screen and press Volume+ / Accept.',
    b_tryOld: '“flashing unlock” failed or is not supported. Trying the old method: fastboot oem unlock-go',
    b_unlockHint: 'Neither local method worked. Check that “OEM unlocking” is enabled in Settings > Developer options before entering fastboot. If your model requires the file signed by BQ (the old server method), it cannot be generated without BQ’s original backend.',
    b_applyFile: 'Applying local unlock file: {file}', b_locking: 'Locking bootloader: fastboot flashing lock',
    b_tryFetch: 'Trying: fastboot fetch {part} {file}',
    b_fetchHint: 'Your bootloader does not support “fastboot fetch” (expected on a BQ of this era). Dumping partitions on a Qualcomm needs EDL mode (9008) with Sahara/Firehose, a different protocol from fastboot. The reference open-source tool is bkerler/edl (github.com/bkerler/edl).',
    b_driversRun: 'Launching the BQ driver installer (it will ask for administrator rights)...', b_driversDone: 'Driver installer finished.',
    b_scrcpy: 'Launching scrcpy (remote screen control)...',
    b_poweroffHint: 'Not supported by this bootloader. Hold the power button for about 8-10 seconds to turn it off manually.',
    b_manifest: 'Flash manifest: {bat} ({n} commands)', b_flashPart: 'Flashing partition: {part}',
  };

  const DICT = { en };

  function make() {
    return function t(key, vars) {
      let s = en[key] != null ? en[key] : key;
      if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
      return s;
    };
  }

  const api = { DICT, make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I18N = api;
})(typeof window !== 'undefined' ? window : globalThis);
