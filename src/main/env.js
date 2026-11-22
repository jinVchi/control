// CONTROL_HEADLESS=1: run with nothing visible on the desktop (for automated tests).
// No window is shown (pages render off-screen), no toasts, no tray icon,
// no Start Menu changes, and data goes to a throwaway folder unless FOCUS_DATA_DIR is set.
const HEADLESS = process.env.CONTROL_HEADLESS === '1';

module.exports = { HEADLESS };
