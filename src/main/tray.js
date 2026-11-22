const { Tray, Menu } = require('electron');

const pad = (n) => String(n).padStart(2, '0');
const fmtClock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

// Tray icon in the bottom-right corner: click to open, right-click for the menu,
// hover to see the countdown.
function createTray({ iconPath, onShow, onTogglePause, onCancel, onQuit }) {
  const tray = new Tray(iconPath);
  let menuKey = null;

  tray.on('click', onShow);

  function update(state) {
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

  return { update, destroy: () => tray.destroy() };
}

module.exports = { createTray };
