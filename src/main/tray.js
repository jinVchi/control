const path = require('node:path');
const { Tray, Menu, nativeImage } = require('electron');
const { FRAME_COUNT, FRAME_MS, frameAt } = require('../core/trayAnimation');

const pad = (n) => String(n).padStart(2, '0');
const fmtClock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

// Tray icon in the bottom-right corner: click to open, right-click for the menu,
// hover to see the countdown. While a unit runs the logo keeps drawing itself
// (frames from `frameDir`, built by npm run icon); paused shows pause bars.
function createTray({ iconPath, frameDir, onShow, onTogglePause, onCancel, onQuit }) {
  const tray = new Tray(iconPath);
  let menuKey = null;

  // .ico, not PNG: Windows draws .ico tray icons itself; PNGs come out darker than the idle icon.
  const load = (name) => nativeImage.createFromPath(path.join(frameDir, `${name}.ico`));
  const frames = Array.from({ length: FRAME_COUNT }, (_, i) => load(`draw-${pad(i + 1)}`));
  const pausedImage = load('paused');

  let mode = 'idle';
  let animation = null;

  function stopAnimation() {
    clearInterval(animation);
    animation = null;
  }

  function startAnimation() {
    const startedAt = Date.now();
    let shown = 0;
    const step = () => {
      const frame = frameAt(Date.now() - startedAt);
      if (frame === shown) return;
      shown = frame;
      tray.setImage(frames[frame - 1]);
    };
    step();
    animation = setInterval(step, FRAME_MS);
  }

  function setMode(next) {
    if (next === mode) return;
    mode = next;
    stopAnimation();
    if (mode === 'running') startAnimation();
    else tray.setImage(mode === 'paused' ? pausedImage : iconPath);
  }

  tray.on('click', onShow);

  function update(state) {
    setMode(!state.running ? 'idle' : state.paused ? 'paused' : 'running');

    const left = state.running ? `${state.label} ${state.paused ? '已暫停，' : ''}剩 ${fmtClock(state.remainingMs)}` : null;
    tray.setToolTip(left ? `Control — ${left}` : 'Control — 閒置');

    // Only rebuild the menu when what it shows changes, not every second.
    const key = state.running ? `run:${state.label}:${state.paused}` : 'idle';
    if (key === menuKey) return;
    menuKey = key;
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: state.running ? `${state.paused ? '已暫停' : '計時中'}：${state.label}` : '閒置', enabled: false },
        { type: 'separator' },
        { label: '打開 Control', click: onShow },
        { label: state.paused ? '繼續' : '暫停', enabled: state.running, click: onTogglePause },
        { label: '停止目前單位（不記錄）', enabled: state.running, click: onCancel },
        { type: 'separator' },
        { label: '退出', click: onQuit },
      ]),
    );
  }

  return {
    update,
    destroy: () => {
      stopAnimation();
      tray.destroy();
    },
  };
}

module.exports = { createTray };
