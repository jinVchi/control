// The app's notion of "now". FOCUS_FAKE_NOW (a local time like 2026-11-21T01:59:57)
// starts the clock at that moment and lets it run normally, so tests can cross 2 AM quickly.
const fake = process.env.FOCUS_FAKE_NOW ? Date.parse(process.env.FOCUS_FAKE_NOW) : NaN;
const offset = Number.isNaN(fake) ? 0 : fake - Date.now();

const now = () => Date.now() + offset;

module.exports = { now };
