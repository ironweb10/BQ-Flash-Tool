'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { appRoot } = require('./paths');

function resolveFastbootPath() {
  if (process.env.BQ_FASTBOOT_PATH && fs.existsSync(process.env.BQ_FASTBOOT_PATH)) {
    return process.env.BQ_FASTBOOT_PATH;
  }

  const exeName = os.platform() === 'win32' ? 'fastboot.exe' : 'fastboot';
  const bundled = path.join(appRoot(), 'bin', exeName);
  if (fs.existsSync(bundled)) {
    return bundled;
  }

  return 'fastboot';
}

const FASTBOOT_PATH = resolveFastbootPath();

function runFastboot(line, opts = {}) {
  const { timeoutMs = 20000, cwd = process.cwd(), onProgress = () => {} } = opts;

  const tokens = line.trim().split(/\s+/);
  const last = tokens[tokens.length - 1];
  if (/^[\w.-]+\.\w{2,4}$/.test(last)) {
    tokens[tokens.length - 1] = path.join(cwd, last);
  }

  return new Promise((resolve) => {
    let attempt = 0;

    const attemptOnce = () => {
      attempt += 1;
      let output = '';
      let settled = false;
      let waitingSeenOnce = attempt > 1;

      const child = spawn(FASTBOOT_PATH, tokens, { cwd, windowsHide: true });

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          child.kill();
          resolve({ ok: false, output, reason: 'timeout_error' });
        }
      }, timeoutMs);

      const handleChunk = (buf) => {
        const text = buf.toString();
        output += text;
        onProgress(text);
        if (/< ?waiting for device ?>/.test(text)) {
          if (!waitingSeenOnce) {
            waitingSeenOnce = true;
            clearTimeout(timer);
            child.kill();
            if (!settled) {
              settled = true;
              attemptOnce();
            }
          } else {
            clearTimeout(timer);
            child.kill();
            if (!settled) {
              settled = true;
              resolve({ ok: false, output, reason: 'connection_error' });
            }
          }
        }
      };

      child.stdout.on('data', handleChunk);
      child.stderr.on('data', handleChunk);

      child.on('error', (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve({ ok: false, output: String(err), reason: 'not_found' });
        }
      });

      child.on('close', (code) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          const ok = /OKAY/.test(output) && !/FAILED/.test(output);
          resolve({ ok, output, reason: ok ? undefined : 'failed' });
        }
      });
    };

    attemptOnce();
  });
}

module.exports = { runFastboot, FASTBOOT_PATH };
