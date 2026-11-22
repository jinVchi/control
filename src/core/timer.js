// One focus unit at a time. Time comes from the injected clock, so the
// countdown stays correct even if the UI tick is delayed or the window sleeps.
function createTimer({ durationMs, now = Date.now }) {
  // work = whatever is being timed; pausedMs = time spent paused so far;
  // pausedAt = when the current pause began (null while counting down).
  let current = null; // { work, startedAt, pausedMs, pausedAt }

  const pausedSoFar = () => current.pausedMs + (current.pausedAt === null ? 0 : now() - current.pausedAt);
  const endsAt = () => current.startedAt + durationMs + pausedSoFar();
  const remainingMs = () => Math.max(0, endsAt() - now());

  return {
    start(work) {
      current = { work, startedAt: now(), pausedMs: 0, pausedAt: null };
    },

    state() {
      if (!current) return { running: false };
      return {
        running: true,
        paused: current.pausedAt !== null,
        work: current.work,
        startedAt: current.startedAt,
        remainingMs: remainingMs(),
      };
    },

    pause() {
      if (current && current.pausedAt === null) current.pausedAt = now();
    },

    resume() {
      if (!current || current.pausedAt === null) return;
      current.pausedMs += now() - current.pausedAt;
      current.pausedAt = null;
    },

    isDue() {
      return current !== null && current.pausedAt === null && remainingMs() === 0;
    },

    // Returns the completed unit, or null if it is not due yet (early stops are never recorded).
    // endedAt is when it actually ended, so it includes any time spent paused.
    finish() {
      if (!this.isDue()) return null;
      const unit = { work: current.work, startedAt: new Date(current.startedAt), endedAt: new Date(endsAt()) };
      current = null;
      return unit;
    },

    cancel() {
      current = null;
    },
  };
}

module.exports = { createTimer };
