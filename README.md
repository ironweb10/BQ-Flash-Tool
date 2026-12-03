# BQ Flash Tool

Desktop tool to unlock and flash BQ Aquaris smartphones (Qualcomm) over fastboot, without any of BQ's servers.

The official BQ tools (`QTFlashTool.exe` and `bq_flash_tool.exe`) depended on BQ's Google App Engine backends and Cloud Storage buckets for login, firmware downloads and signed unlock codes. Those services have been offline for years, so the original tools no longer work. This project replaces them with a local tool that only needs `fastboot`, `adb` and a firmware package you already have.

## Features

- Detects the phone mode automatically: no device, Android (ADB), ADB unauthorized/offline, recovery, sideload, fastboot and EDL (9008).
- Enables only the actions that make sense for the detected mode and explains why the rest are locked.
- Identifies the BQ Aquaris E5 4G over ADB and remembers it by serial number for when the phone is in fastboot.
- Bootloader unlock and lock with the local methods (`flashing unlock`, `unlock_critical`, `oem unlock-go`) or with an existing `unlock-code.bin`.
- Flashes firmware packages (.zip or folder with the fastboot `.bat`, the original BQ format), after checking the package contents.
- Reads real device data over ADB (model, Android version, RAM, storage) and shows all fastboot variables.
- Bundles the original BQ USB drivers and [scrcpy](https://github.com/Genymobile/scrcpy) for screen control.
- Light, dark and system themes.
- Command line interface with the same core functions.

## Limitations

- Models that required a server-signed unlock code cannot be unlocked: the code needed BQ's private key.
- Dumping partitions needs EDL (Sahara/Firehose), which is a different protocol. See [bkerler/edl](https://github.com/bkerler/edl).
- `fastboot fetch` is not supported by the bootloaders of these phones.

## Usage

Download `BQFlashTool.exe` from the releases page (or from the build artifacts) and run it. It is a single portable file that unpacks itself to a temporary folder on start, so the first seconds are slower than a normal application.

Install the drivers from the Drivers page if Windows does not recognise the phone.

## Building

```bash
npm ci
npm start        # run in development
npm run dist     # build dist/BQFlashTool.exe (portable, Windows x64)
```

`bin/` (fastboot and adb), `drivers/` and `tools/scrcpy/` are bundled into the executable. The GitHub Actions workflow in `.github/workflows/build.yml` builds the executable on every push and attaches it to releases created from `v*` tags.

Set `BQ_MOCK` to `none`, `adb`, `unauthorized`, `fastboot`, `edl` or `recovery` to run the interface with a simulated device.

## Command line

```
node src/cli.js devices
node src/cli.js info
node src/cli.js unlock
node src/cli.js flash <firmware.zip | folder>
node src/cli.js adb-reboot-bootloader
node src/cli.js --help
```

## Layout

| Path | Purpose |
|---|---|
| `src/main.js` | Electron main process, IPC, confirmations |
| `src/detect.js` | Device mode detection |
| `src/models.js` | Model identification |
| `src/fastboot.js`, `src/adb.js`, `src/device.js` | Tool wrappers |
| `src/unlock.js`, `src/flash.js`, `src/dump.js` | Operations |
| `ui/` | Window interface (HTML, CSS, JS) |
| `bin/`, `drivers/`, `tools/` | Bundled binaries |
