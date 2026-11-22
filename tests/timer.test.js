const test = require('node:test');
const assert = require('node:assert/strict');
const { createTimer } = require('../src/core/timer');

const MIN = 60 * 1000;

function fakeClock(start) {
  let t = start;
  return { now: () => t, advance: (ms) => { t += ms; } };
}

test('a started unit counts down 30 minutes and then becomes due', () => {
  const clock = fakeClock(new Date(2026, 10, 20, 9, 0).getTime());
  const timer = createTimer({ durationMs: 30 * MIN, now: clock.now });

  timer.start({ categoryId: 1, taskId: 7 });
  clock.advance(10 * MIN);
  assert.equal(timer.state().remainingMs, 20 * MIN);
  assert.equal(timer.isDue(), false);

  clock.advance(20 * MIN);
  assert.equal(timer.state().remainingMs, 0);
  assert.equal(timer.isDue(), true);
});

test('finishing a due unit hands back its times and frees the timer', () => {
  const start = new Date(2026, 10, 20, 9, 0).getTime();
  const clock = fakeClock(start);
  const timer = createTimer({ durationMs: 30 * MIN, now: clock.now });

  timer.start({ categoryId: 1, taskId: 7 });
  clock.advance(30 * MIN);

  assert.deepEqual(timer.finish(), {
    work: { categoryId: 1, taskId: 7 },
    startedAt: new Date(2026, 10, 20, 9, 0),
    endedAt: new Date(2026, 10, 20, 9, 30),
  });
  assert.equal(timer.state().running, false);
});

test('a unit stopped early produces nothing to record', () => {
  const clock = fakeClock(new Date(2026, 10, 20, 9, 0).getTime());
  const timer = createTimer({ durationMs: 30 * MIN, now: clock.now });

  timer.start({ categoryId: 1, taskId: 7 });
  clock.advance(12 * MIN);
  assert.equal(timer.finish(), null);

  timer.cancel();
  assert.equal(timer.state().running, false);
});

test('a paused unit stops counting down and picks up where it left off when resumed', () => {
  const clock = fakeClock(new Date(2026, 10, 20, 9, 0).getTime());
  const timer = createTimer({ durationMs: 30 * MIN, now: clock.now });

  timer.start({ categoryId: 1, taskId: 7 });
  clock.advance(10 * MIN);
  timer.pause();
  clock.advance(15 * MIN);
  assert.equal(timer.state().paused, true);
  assert.equal(timer.state().remainingMs, 20 * MIN);
  assert.equal(timer.isDue(), false);

  timer.resume();
  assert.equal(timer.state().paused, false);
  clock.advance(19 * MIN);
  assert.equal(timer.state().remainingMs, 1 * MIN);

  clock.advance(1 * MIN);
  assert.deepEqual(timer.finish(), {
    work: { categoryId: 1, taskId: 7 },
    startedAt: new Date(2026, 10, 20, 9, 0),
    endedAt: new Date(2026, 10, 20, 9, 45),
  });
});
