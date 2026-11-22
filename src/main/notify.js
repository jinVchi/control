const { Notification } = require('electron');
const { HEADLESS } = require('./env');

// Keep a reference to the latest toast so it is not garbage-collected while on screen.
let lastToast = null;

const escapeXml = (s) =>
  String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);

// A toast that stays until dismissed (reminder scenario). Its 關閉 button is handled by Windows
// itself (activationType="system"), so it only closes the toast.
function persistentToastXml(title, body) {
  return `<toast scenario="reminder">
  <visual><binding template="ToastGeneric"><text>${escapeXml(title)}</text><text>${escapeXml(body)}</text></binding></visual>
  <actions><action content="關閉" arguments="dismiss" activationType="system"/></actions>
</toast>`;
}

// Windows toast in the bottom-right corner. Clicking it does nothing (no app window is brought up).
// In headless mode it is printed to stdout instead ("[notify] {...}") so tests can see it without anything popping up.
function notify({ title, body, persistent = false }) {
  if (HEADLESS) {
    console.log(`[notify] ${JSON.stringify({ title, body })}`);
    return;
  }
  if (!Notification.isSupported()) return;
  lastToast = new Notification(persistent ? { toastXml: persistentToastXml(title, body) } : { title, body });
  lastToast.show();
}

// End-of-unit alert. It stays until dismissed, in case you stepped away.
function showCompletionPopup(label, minutes) {
  notify({
    title: '單位完成',
    body: `「${label}」完成一個單位（${minutes} 分鐘）。休息一下，再開始下一個。`,
    persistent: true,
  });
}

module.exports = { showCompletionPopup };
