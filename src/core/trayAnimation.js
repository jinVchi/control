// Rhythm of the tray icon while a unit is running: the logo is drawn in one
// stroke, holds for a moment, then starts over. Frame k (1..FRAME_COUNT) shows
// k / FRAME_COUNT of the stroke; frame images are built by scripts/build-icon.js.

const FRAME_COUNT = 24;
const DRAW_MS = 1200;
const HOLD_MS = 800;
const FRAME_MS = DRAW_MS / FRAME_COUNT;

// Which frame to show `elapsedMs` after the animation started.
function frameAt(elapsedMs) {
  const t = elapsedMs % (DRAW_MS + HOLD_MS);
  if (t >= DRAW_MS) return FRAME_COUNT;
  return Math.floor(t / FRAME_MS) + 1;
}

module.exports = { FRAME_COUNT, FRAME_MS, frameAt };
