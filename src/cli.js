'use strict';

const { program } = require('commander');
const { FASTBOOT_PATH } = require('./fastboot');
const device = require('./device');
const { unlockDevice, unlockWithFile, lockDevice } = require('./unlock');
const { flashFirmware } = require('./flash');
const { checkDriversStatus, installDrivers } = require('./drivers');
const { getDeviceSummary, rebootToBootloader, listAdbDevices } = require('./adb');
const { launchScrcpy } = require('./scrcpy');

program
  .name('bq-flash')
  .description(
    'Flashing and unlock tool for BQ (Qualcomm) smartphones. Works without BQ servers. Uses the fastboot binary: ' +
      FASTBOOT_PATH
  )
  .version('1.0.0');

program
  .command('devices')
  .description('List devices connected in fastboot mode')
  .action(async () => {
    const devs = await device.listDevices();
    if (devs.length === 0) {
      console.log('No device detected in fastboot mode.');
      console.log('Check the USB cable, the installed drivers, and that the phone is in fastboot/bootloader mode.');
      return;
    }
    devs.forEach((d) => console.log(d));
  });

program
  .command('info')
  .description('Show product, serial number and unlock state')
  .action(async () => {
    const product = await device.getVar('product');
    const serial = await device.getVar('serialno');
    const unlocked = await device.isUnlocked();
    console.log(`Chipset/product: ${product || '(unknown)'}`);
    console.log(`Serial number:   ${serial || '(unknown)'}`);
    console.log(`Unlocked:        ${unlocked ? 'yes' : 'no'}`);
  });

program
  .command('info-all')
  .description('Dump all device variables (fastboot getvar all + oem device-info)')
  .action(async () => {
    const all = await device.getAllVars();
    console.log('--- fastboot getvar all ---');
    console.log(all.raw.trim());
    console.log('\n--- fastboot oem device-info ---');
    console.log((await device.getDeviceInfo()).trim());
  });

program
  .command('drivers-status')
  .description('Check whether the BQ USB/ADB drivers are installed (Windows)')
  .action(async () => {
    console.log(JSON.stringify(await checkDriversStatus(), null, 2));
  });

program
  .command('drivers-install')
  .description('Install the original BQ USB/ADB drivers (asks for administrator rights)')
  .action(async () => {
    const res = await installDrivers({ onLog: (l) => console.log(l) });
    if (!res.ok) {
      console.error(`FAILED: ${res.reason}`);
      process.exitCode = 1;
    }
  });

program
  .command('unlock')
  .description('Unlock the bootloader with the local methods (no BQ server)')
  .action(async () => {
    const res = await unlockDevice({ onLog: (l) => console.log(l) });
    if (res.ok) {
      console.log(`OK. Method used: ${res.method}`);
    } else {
      console.error(`FAILED (${res.reason}).`);
      if (res.hint) console.error(res.hint);
      process.exitCode = 1;
    }
  });

program
  .command('unlock-file <path>')
  .description('Apply an existing unlock-code.bin file')
  .action(async (filePath) => {
    const res = await unlockWithFile(filePath, { onLog: (l) => console.log(l) });
    if (!res.ok) {
      console.error(`FAILED (${res.reason}).`);
      process.exitCode = 1;
    }
  });

program
  .command('lock')
  .description('Lock the bootloader again')
  .action(async () => {
    const res = await lockDevice({ onLog: (l) => console.log(l) });
    if (!res.ok) process.exitCode = 1;
  });

program
  .command('flash <firmwarePath>')
  .description('Flash a firmware package (.zip or an extracted folder containing a .bat)')
  .action(async (firmwarePath) => {
    console.log('Flashing started. This can take several minutes. Do NOT unplug the cable.');
    const res = await flashFirmware(firmwarePath, {
      onLog: (l) => console.log(l),
      onProgress: ({ percent }) => process.stdout.write(`\rProgress: ${percent}%   `),
    });
    console.log('');
    if (res.ok) {
      console.log('Flashing completed successfully.');
    } else {
      console.error(`FAILED at command #${res.at ?? '?'} (${res.command ?? ''}): ${res.reason}`);
      if (res.output) console.error(res.output);
      process.exitCode = 1;
    }
  });

program
  .command('reboot')
  .description('Leave fastboot and boot Android')
  .action(async () => {
    const r = await device.rebootNormal();
    if (!r.ok) {
      console.error('Reboot failed.');
      process.exitCode = 1;
    }
  });

program
  .command('poweroff')
  .description('Power the phone off from fastboot (if the bootloader supports it)')
  .action(async () => {
    const r = await device.powerOff();
    if (!r.ok) {
      console.error(r.hint || 'Not supported by this bootloader.');
      process.exitCode = 1;
    }
  });

program
  .command('adb-devices')
  .description('List devices connected over ADB (Android booted normally, not fastboot)')
  .action(async () => {
    const devs = await listAdbDevices();
    devs.length ? devs.forEach((d) => console.log(d)) : console.log('No ADB device detected.');
  });

program
  .command('adb-reboot-bootloader')
  .description('Reboot the phone into fastboot over ADB')
  .action(async () => {
    const res = await rebootToBootloader();
    if (!res.ok) {
      console.error('FAILED:', res.output || res.reason);
      process.exitCode = 1;
    }
  });

program
  .command('device-summary')
  .description('Read model, manufacturer, RAM and storage from the phone over ADB (requires Android, not fastboot)')
  .action(async () => {
    const r = await getDeviceSummary();
    console.log(JSON.stringify(r, null, 2));
  });

program
  .command('control')
  .description('Open scrcpy to view and control the phone screen from the PC')
  .action(async () => {
    const res = await launchScrcpy({ onLog: (l) => console.log(l) });
    if (!res.ok) {
      console.error('FAILED:', res.reason);
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv);
