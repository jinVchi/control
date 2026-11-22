const path = require('node:path');
const fs = require('node:fs');
const { app, shell } = require('electron');

// Windows only shows toast banners for an AppUserModelID that a Start Menu
// shortcut carries, and the taskbar takes its icon from that shortcut.
// Installers normally create it; the packaged Control.exe creates it itself.
function ensureStartMenuShortcut(appId, name, iconPath) {
  if (process.platform !== 'win32') return;
  const link = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', `${name}.lnk`);
  shell.writeShortcutLink(link, fs.existsSync(link) ? 'replace' : 'create', {
    target: process.execPath,
    args: '',
    appUserModelId: appId,
    description: name,
    icon: iconPath,
    iconIndex: 0,
  });
}

module.exports = { ensureStartMenuShortcut };
