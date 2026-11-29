// Builds every icon from the logo geometry in src/core/iconStroke.js:
// - assets/icon.svg, assets/icon.png (256px) and assets/icon.ico (16–256px)
// - assets/tray/draw-NN.ico: tray frames of the logo being drawn (see src/core/trayAnimation.js)
// - assets/tray/paused.ico: the logo with pause bars
// Tray images are .ico like the app icon: Windows draws those itself, while PNGs go
// through Electron's own conversion and come out visibly darker in the tray.
// Run: npm run icon   (uses Electron's renderer, so no extra dependencies)
const path = require('node:path');
const fs = require('node:fs');
const { app, BrowserWindow } = require('electron');
const { iconSvg } = require('../src/core/iconStroke');
const { FRAME_COUNT } = require('../src/core/trayAnimation');

const ASSETS = path.join(__dirname, '..', 'assets');
const TRAY = path.join(ASSETS, 'tray');
const SIZES = [16, 24, 32, 48, 64, 128, 256];
// Tray icon sizes at 100%, 125%, 150%, 200% and 300% display scale.
const TRAY_SIZES = [16, 20, 24, 32, 48];

// Render once at a large size and scale down for every icon size. (Rendering
// each size in its own tiny window doesn't work: Windows enforces a minimum
// window size, so a 16px icon came out shrunk into the top-left corner.)
// 512 fits on any screen (bigger windows get clamped to the screen height) and is 2x the largest icon.
const MASTER = 512;

function renderMaster(svg) {
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      width: MASTER,
      height: MASTER,
      show: false,
      transparent: true,
      frame: false,
      webPreferences: { offscreen: true },
    });
    win.webContents.setFrameRate(1);
    const html = `<html><body style="margin:0;background:transparent;overflow:hidden">
      <img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${MASTER}" height="${MASTER}" style="display:block"></body></html>`;
    win.webContents.once('did-finish-load', async () => {
      try {
        await new Promise((r) => setTimeout(r, 300));
        const image = await win.webContents.capturePage({ x: 0, y: 0, width: MASTER, height: MASTER });
        win.destroy();
        const { width, height } = image.getSize();
        if (width !== height) throw new Error(`master render is not square: ${width}x${height}`);
        resolve(image);
      } catch (err) {
        reject(err);
      }
    });
    win.loadURL(`data:text/html;base64,${Buffer.from(html).toString('base64')}`);
  });
}

// ICO container with PNG-encoded entries (supported since Windows Vista).
function packIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, data } of pngs) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

// Each render window is destroyed when done; don't let that quit the app early.
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  const svg = iconSvg();
  fs.writeFileSync(path.join(ASSETS, 'icon.svg'), svg);
  const master = await renderMaster(svg);
  const pngs = SIZES.map((size) => ({ size, data: master.resize({ width: size, height: size, quality: 'best' }).toPNG() }));
  fs.writeFileSync(path.join(ASSETS, 'icon.png'), pngs.at(-1).data);
  fs.writeFileSync(path.join(ASSETS, 'icon.ico'), packIco(pngs));
  console.log('wrote assets/icon.svg, assets/icon.png and assets/icon.ico');

  fs.rmSync(TRAY, { recursive: true, force: true });
  fs.mkdirSync(TRAY, { recursive: true });
  const trayImages = [['paused', iconSvg({ paused: true })]];
  for (let k = 1; k <= FRAME_COUNT; k++) {
    trayImages.push([`draw-${String(k).padStart(2, '0')}`, iconSvg({ progress: k / FRAME_COUNT })]);
  }
  for (const [name, frameSvg] of trayImages) {
    const image = await renderMaster(frameSvg);
    const sizes = TRAY_SIZES.map((size) => ({ size, data: image.resize({ width: size, height: size, quality: 'best' }).toPNG() }));
    fs.writeFileSync(path.join(TRAY, `${name}.ico`), packIco(sizes));
  }
  console.log(`wrote ${trayImages.length} tray images to assets/tray`);
  app.quit();
}).catch((err) => {
  console.error(err);
  app.exit(1);
});
