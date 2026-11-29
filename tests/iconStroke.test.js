const test = require('node:test');
const assert = require('node:assert/strict');
const { penAt, iconSvg } = require('../src/core/iconStroke');

// Known points of the logo in icon.svg coordinates (256x256, before the centering shift).
const CHECK_LEFT_END = [82, 120];
const CHECK_CORNER = [116, 154];
const CHECK_TIP = [203.36, 75.23]; // also the upper end of the C
const C_LEFTMOST = [36, 128];
const C_LOWER_END = [203.36, 180.77];

const near = ([x, y], [ex, ey]) => Math.hypot(x - ex, y - ey) < 0.5;

// First progress (0..1, in 1/2000 steps) where the pen is at the point, or -1.
function whenPenReaches(point) {
  for (let i = 0; i <= 2000; i++) if (near(penAt(i / 2000), point)) return i / 2000;
  return -1;
}

test('the stroke starts at the left end of the check and ends at the lower end of the C', () => {
  assert.ok(near(penAt(0), CHECK_LEFT_END), `starts at ${penAt(0)}`);
  assert.ok(near(penAt(1), C_LOWER_END), `ends at ${penAt(1)}`);
});

test('the pen draws the check first, then goes round the C from its upper end', () => {
  const order = [CHECK_CORNER, CHECK_TIP, C_LEFTMOST, C_LOWER_END].map(whenPenReaches);
  assert.ok(order.every((p) => p >= 0), `pen never reaches some point: ${order}`);
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test('the pen moves at an even speed along the whole stroke', () => {
  const steps = [];
  for (let i = 0; i < 200; i++) {
    const [ax, ay] = penAt(i / 200);
    const [bx, by] = penAt((i + 1) / 200);
    steps.push(Math.hypot(bx - ax, by - ay));
  }
  const median = [...steps].sort((a, b) => a - b)[100];
  // A step that cuts across one of the two corners is shorter; every other step is the same length.
  const uneven = steps.filter((s) => Math.abs(s - median) > median * 0.01);
  assert.ok(uneven.length <= 2, `${uneven.length} uneven steps: ${uneven} vs ${median}`);
});

const count = (svg, tag) => (svg.match(new RegExp(`<${tag}\\b`, 'g')) || []).length;

test('a frame draws only the part of the stroke done so far', () => {
  assert.equal(count(iconSvg({ progress: 0 }), 'path'), 0);
  assert.equal(count(iconSvg({ progress: 0.1 }), 'path'), 1); // part of the check, no C yet
  assert.equal(count(iconSvg({ progress: 1 }), 'path'), 2); // check and C
});

test('the paused icon is the full logo with two white pause bars', () => {
  const svg = iconSvg({ paused: true });
  assert.equal(count(svg, 'path'), 2);
  const bars = svg.match(/<rect\b[^>]*>/g) || [];
  assert.equal(bars.length, 2);
  for (const bar of bars) assert.match(bar, /fill="#fff(fff)?"/);
});
