// Launches Control headless (nothing shown on the desktop) and drives its page over
// the Chrome DevTools Protocol. Set E2E_EXE to test a packaged Control.exe instead of the source.
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const APP_ROOT = path.join(__dirname, '..', '..');
const SHOTS_DIR = path.join(os.tmpdir(), 'control-e2e');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(check, { timeout = 10000, interval = 100, what = 'condition' } = {}) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    last = await check();
    if (last) return last;
    await sleep(interval);
  }
  throw new Error(`timed out waiting for ${what} (last value: ${JSON.stringify(last)})`);
}

// env: extra environment variables, e.g. FOCUS_FAKE_NOW to start the app's clock at a given local time.
async function launchApp({ unitMinutes = 0.05, env = {} } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'control-e2e-data-'));
  const exe = process.env.E2E_EXE || require('electron');
  const args = [...(process.env.E2E_EXE ? [] : [APP_ROOT]), '--remote-debugging-port=0'];
  const child = spawn(exe, args, {
    env: { ...process.env, CONTROL_HEADLESS: '1', FOCUS_DATA_DIR: dataDir, FOCUS_UNIT_MINUTES: String(unitMinutes), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const notifications = [];
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (chunk) => {
    for (const line of chunk.split(/\r?\n/)) {
      const m = line.match(/^\[notify\] (.*)$/);
      if (m) notifications.push(JSON.parse(m[1]));
    }
  });
  child.stderr.setEncoding('utf8').on('data', (chunk) => {
    stderr += chunk;
  });

  const port = await waitFor(() => stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1], {
    what: 'DevTools port',
  });
  const pageWs = await waitFor(
    async () => {
      const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).catch(() => []);
      return targets.find((t) => t.type === 'page' && t.url.endsWith('index.html'))?.webSocketDebuggerUrl;
    },
    { what: 'app page' },
  );

  const ws = new WebSocket(pageWs);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let nextId = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++nextId;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });

  // Evaluate a JS expression in the page and return its value.
  async function evaluate(expression) {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.result?.exceptionDetails) throw new Error(res.result.exceptionDetails.exception?.description ?? 'page error');
    return res.result?.result?.value;
  }

  // The page sets data-ready once React has drawn it and the first data has loaded.
  await waitFor(() => evaluate(`document.documentElement?.dataset.ready === '1'`), { what: 'page ready' });

  return {
    notifications,
    send, // raw DevTools Protocol call, e.g. send("Emulation.setDeviceMetricsOverride", {...})
    evaluate,
    waitFor,
    text: (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? null`),
    click: (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`),
    async screenshot(name) {
      const res = await send('Page.captureScreenshot');
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
      const file = path.join(SHOTS_DIR, `${name}.png`);
      fs.writeFileSync(file, Buffer.from(res.result.data, 'base64'));
      return file;
    },
    async close() {
      ws.close();
      if (child.exitCode === null) {
        const exited = new Promise((r) => child.once('exit', r));
        try {
          execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        } catch {
          child.kill();
        }
        await Promise.race([exited, sleep(5000)]);
      }
      // Child processes can hold the database for a moment after the kill.
      for (let i = 0; i < 20; i++) {
        try {
          fs.rmSync(dataDir, { recursive: true, force: true });
          return;
        } catch {
          await sleep(250);
        }
      }
      console.warn(`could not remove test data folder ${dataDir}`);
    },
  };
}

module.exports = { launchApp, sleep };
