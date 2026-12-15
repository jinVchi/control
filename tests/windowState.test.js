const test = require('node:test');
const assert = require('node:assert/strict');
const { restoreWindow } = require('../src/core/windowState');

const DEFAULTS = { width: 960, height: 680 };
const SCREEN = [{ x: 0, y: 0, width: 1920, height: 1040 }];

test('with nothing saved the window opens at the default size, neither maximized nor minimized', () => {
  assert.deepEqual(restoreWindow(null, SCREEN, DEFAULTS), { width: 960, height: 680, maximized: false, minimized: false });
});

test('a window closed at its normal size opens with the same size and place', () => {
  const saved = { bounds: { x: 100, y: 50, width: 1200, height: 800 }, maximized: false, minimized: false };
  assert.deepEqual(restoreWindow(saved, SCREEN, DEFAULTS), { x: 100, y: 50, width: 1200, height: 800, maximized: false, minimized: false });
});

test('a window closed maximized opens maximized, keeping the size it returns to', () => {
  const saved = { bounds: { x: 100, y: 50, width: 1200, height: 800 }, maximized: true, minimized: false };
  assert.deepEqual(restoreWindow(saved, SCREEN, DEFAULTS), { x: 100, y: 50, width: 1200, height: 800, maximized: true, minimized: false });
});

test('a window closed minimized opens minimized, and remembers whether it was maximized underneath', () => {
  const normal = { bounds: { x: 100, y: 50, width: 1200, height: 800 }, maximized: false, minimized: true };
  assert.deepEqual(restoreWindow(normal, SCREEN, DEFAULTS), { x: 100, y: 50, width: 1200, height: 800, maximized: false, minimized: true });
  const maxed = { ...normal, maximized: true };
  assert.deepEqual(restoreWindow(maxed, SCREEN, DEFAULTS), { x: 100, y: 50, width: 1200, height: 800, maximized: true, minimized: true });
});

test('a window last placed on a screen that is gone keeps its size but not its place', () => {
  const saved = { bounds: { x: 2500, y: 100, width: 1200, height: 800 }, maximized: false, minimized: false };
  assert.deepEqual(restoreWindow(saved, SCREEN, DEFAULTS), { width: 1200, height: 800, maximized: false, minimized: false });
  const secondScreen = [...SCREEN, { x: 1920, y: 0, width: 2560, height: 1400 }];
  assert.deepEqual(restoreWindow(saved, secondScreen, DEFAULTS), { x: 2500, y: 100, width: 1200, height: 800, maximized: false, minimized: false });
});

test('a damaged saved state falls back to the default size', () => {
  for (const saved of [{}, { bounds: { width: 'x', height: 800 } }, { bounds: { width: -5, height: 800 } }, 'junk']) {
    assert.deepEqual(restoreWindow(saved, SCREEN, DEFAULTS), { width: 960, height: 680, maximized: false, minimized: false }, JSON.stringify(saved));
  }
});
