// The logo as one continuous pen stroke: the check mark from its left end, then
// the C-shaped clock face from its upper-right end (where the check ends), round
// the left side, to its lower-right end. Coordinates are icon.svg's 256x256 space.

const CHECK = [[82, 120], [116, 154], [203.36, 75.23]];
const CENTER = [128, 128];
const RADIUS = 92;
// The C runs from its upper end (-35°) counterclockwise on screen to its lower end (-325° = +35°).
const RING_START = Math.atan2(75.23 - 128, 203.36 - 128);
const RING_SWEEP = -(2 * Math.PI - 2 * Math.abs(RING_START));

const dist = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
const CHECK_LENGTHS = [dist(CHECK[0], CHECK[1]), dist(CHECK[1], CHECK[2])];
const CHECK_LENGTH = CHECK_LENGTHS[0] + CHECK_LENGTHS[1];
const RING_LENGTH = RADIUS * Math.abs(RING_SWEEP);
const TOTAL = CHECK_LENGTH + RING_LENGTH;

const lerp = ([ax, ay], [bx, by], t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
const ringPoint = (angle) => [CENTER[0] + RADIUS * Math.cos(angle), CENTER[1] + RADIUS * Math.sin(angle)];

// Where the pen is after drawing `progress` (0..1) of the stroke, at an even speed.
function penAt(progress) {
  const d = Math.min(Math.max(progress, 0), 1) * TOTAL;
  if (d <= CHECK_LENGTHS[0]) return lerp(CHECK[0], CHECK[1], d / CHECK_LENGTHS[0]);
  if (d <= CHECK_LENGTH) return lerp(CHECK[1], CHECK[2], (d - CHECK_LENGTHS[0]) / CHECK_LENGTHS[1]);
  return ringPoint(RING_START + RING_SWEEP * ((d - CHECK_LENGTH) / RING_LENGTH));
}

const COLOR = '#14b8a6';
const PAUSE_OUTLINE = '#053a34';
const fmt = (n) => Number(n.toFixed(2));
const pt = ([x, y]) => `${fmt(x)} ${fmt(y)}`;

// The check drawn up to `d` along it (d > 0).
function checkPath(d) {
  if (d <= CHECK_LENGTHS[0]) return `M${pt(CHECK[0])} L${pt(penAt(d / TOTAL))}`;
  return `M${pt(CHECK[0])} L${pt(CHECK[1])} L${pt(penAt(Math.min(d, CHECK_LENGTH) / TOTAL))}`;
}

// The C drawn up to `d` along it (d > 0), as an SVG arc from its upper end.
function ringPath(d) {
  const sweep = RING_SWEEP * Math.min(d / RING_LENGTH, 1);
  const largeArc = Math.abs(sweep) > Math.PI ? 1 : 0;
  return `M${pt(ringPoint(RING_START))} A${RADIUS} ${RADIUS} 0 ${largeArc} 0 ${pt(ringPoint(RING_START + sweep))}`;
}

// The logo as an SVG, drawn up to `progress` (0..1) of the stroke. `paused` adds
// white pause bars in the bottom-right corner, outlined so they show on light taskbars too.
function iconSvg({ progress = 1, paused = false } = {}) {
  const d = Math.min(Math.max(progress, 0), 1) * TOTAL;
  const paths = [];
  if (d > 0) paths.push(`<path d="${checkPath(d)}" stroke-width="24"/>`);
  if (d > CHECK_LENGTH) paths.push(`<path d="${ringPath(d - CHECK_LENGTH)}" stroke-width="28"/>`);
  const bars = paused
    ? [146, 206].map((x) => `<rect x="${x}" y="136" width="42" height="110" rx="6" fill="#ffffff" stroke="${PAUSE_OUTLINE}" stroke-width="16"/>`).join('')
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">`
    // Ring + caps span x 22..217 (opening on the right); shift right so the shape is optically centered.
    + `<g transform="translate(8.3 0)" fill="none" stroke="${COLOR}" stroke-linecap="round" stroke-linejoin="round">${paths.join('')}</g>`
    + `${bars}</svg>\n`;
}

module.exports = { penAt, iconSvg };
