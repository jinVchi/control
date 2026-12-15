// How the main window opens, from the state it was saved in when last closed.
//   saved:     { bounds: { x, y, width, height }, maximized, minimized } or anything else (ignored)
//              bounds are the normal (restored) bounds, also when maximized or minimized;
//              maximized while minimized means it goes back to maximized when restored.
//   workAreas: [{ x, y, width, height }] of the screens now attached
//   defaults:  { width, height } for a first run or a damaged state
// Returns { width, height, x?, y?, maximized, minimized }. The place is dropped (the window is
// centred) when it would not be on any screen now, e.g. after unplugging a monitor.

const MIN_VISIBLE = 50; // px of the window that must be on a screen to keep its place

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

function restoreWindow(saved, workAreas, defaults) {
  const b = saved?.bounds;
  if (!b || !isNum(b.width) || !isNum(b.height) || b.width <= 0 || b.height <= 0) {
    return { width: defaults.width, height: defaults.height, maximized: false, minimized: false };
  }
  const size = { width: Math.round(b.width), height: Math.round(b.height) };
  const place = isNum(b.x) && isNum(b.y) && workAreas.some((a) => overlaps(b, a)) ? { x: Math.round(b.x), y: Math.round(b.y) } : {};
  return { ...place, ...size, maximized: saved.maximized === true, minimized: saved.minimized === true };
}

function overlaps(r, a) {
  const w = Math.min(r.x + r.width, a.x + a.width) - Math.max(r.x, a.x);
  const h = Math.min(r.y + r.height, a.y + a.height) - Math.max(r.y, a.y);
  return w >= MIN_VISIBLE && h >= MIN_VISIBLE;
}

module.exports = { restoreWindow };
