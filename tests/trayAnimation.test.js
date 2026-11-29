const test = require('node:test');
const assert = require('node:assert/strict');
const { FRAME_COUNT, frameAt } = require('../src/core/trayAnimation');

// Spec: the stroke is drawn over 1.2 s, the full logo holds for 0.8 s, then it starts over.

test('drawing starts with a sliver of the stroke, never a blank icon', () => {
  assert.equal(frameAt(0), 1);
});

test('frames advance evenly while drawing and reach the full logo at 1.2 s', () => {
  const drawn = [0, 300, 600, 900, 1199].map(frameAt);
  assert.deepEqual([...drawn].sort((a, b) => a - b), drawn);
  assert.ok(drawn[4] === FRAME_COUNT || drawn[4] === FRAME_COUNT - 1);
  assert.equal(frameAt(1200), FRAME_COUNT);
});

test('the full logo holds until 2 s, then drawing starts over', () => {
  for (const ms of [1200, 1500, 1999]) assert.equal(frameAt(ms), FRAME_COUNT, `at ${ms} ms`);
  assert.equal(frameAt(2000), 1);
  assert.equal(frameAt(2000 + 600), frameAt(600));
  assert.equal(frameAt(10 * 2000 + 1500), FRAME_COUNT);
});
