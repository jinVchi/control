// Remembers the main window's size, place, maximized and minimized state in window-state.json
// (in the data folder), and opens the window that way the next time Control starts.
const fs = require('node:fs');
const path = require('node:path');
const { app, screen } = require('electron');
const { restoreWindow } = require('../core/windowState');

const SAVE_DELAY_MS = 500; // after the last move/resize, so dragging doesn't write on every pixel

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function readSaved() {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
  } catch {
    return null; // first run, or a damaged file
  }
}

// Size and place for the BrowserWindow options, plus how to show it once made.
function loadWindowState(defaults) {
  const workAreas = screen.getAllDisplays().map((d) => d.workArea);
  return restoreWindow(readSaved(), workAreas, defaults);
}

// Shows a window made with `show: false` the way it was saved, and keeps the file up to date.
function trackWindowState(win, { maximized, minimized }) {
  let wasMaximized = maximized; // what a minimized window goes back to when restored
  win.on('maximize', () => (wasMaximized = true));
  win.on('unmaximize', () => (wasMaximized = false));

  if (minimized) {
    if (maximized) win.once('restore', () => win.maximize());
    win.minimize(); // shows it minimized on the taskbar
  } else if (maximized) {
    win.maximize();
  } else {
    win.show();
  }

  let timer = null;
  const save = () => {
    clearTimeout(timer);
    if (win.isDestroyed() || !win.isVisible()) return; // a hidden window keeps the state it was hidden in
    const isMin = win.isMinimized();
    const state = { bounds: win.getNormalBounds(), maximized: isMin ? wasMaximized : win.isMaximized(), minimized: isMin };
    try {
      fs.writeFileSync(stateFile(), JSON.stringify(state));
    } catch (err) {
      console.error('could not save the window state', err);
    }
  };
  const saveSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_DELAY_MS);
  };
  for (const event of ['resize', 'move', 'maximize', 'unmaximize', 'minimize', 'restore']) win.on(event, saveSoon);
  win.on('close', save); // before it is hidden to the tray, or destroyed on quit
}

module.exports = { loadWindowState, trackWindowState };
