// Simulate at 60 Hz, independently of the display. Discard long background gaps.
function fixedClock(step) {
  let last,
    bank = 0;
  const frame = 1000 / 60;
  return (time) => {
    if (last != null) bank += Math.max(0, Math.min(time - last, 100));
    last = time;
    while (bank + 1e-8 >= frame) {
      bank -= frame;
      step(frame, time - bank);
    }
  };
}
function fixedLoop(draw, active) {
  const advance = fixedClock((dt, time) => {
    if (active()) draw(time);
  });
  function tick(time) {
    if (!active()) return;
    advance(time);
    if (active()) playClock.frame(tick);
  }
  playClock.frame(tick);
}
// Only game time stops. Menus, network requests and page animations keep running.
const playClock = (() => {
  let frozen = null,
    offset = 0;
  const pending = new Set();
  const now = () => (frozen ?? performance.now()) - offset;
  function schedule(job) {
    job.id = setTimeout(
      () => {
        if (pending.delete(job)) job.fn();
      },
      Math.max(0, job.at - now()),
    );
  }
  function later(fn, delay) {
    const job = { fn, at: now() + delay };
    pending.add(job);
    if (frozen === null) schedule(job);
    return job;
  }
  function cancel(job) {
    if (pending.delete(job)) clearTimeout(job.id);
  }
  function pause() {
    if (frozen !== null) return;
    frozen = performance.now();
    for (const job of pending) clearTimeout(job.id);
  }
  function resume() {
    if (frozen === null) return;
    offset += performance.now() - frozen;
    frozen = null;
    for (const job of pending) schedule(job);
  }
  function frame(fn) {
    const task = {};
    function tick(time) {
      if (frozen === null) fn(time - offset);
      else task.id = requestAnimationFrame(tick);
    }
    task.id = requestAnimationFrame(tick);
    return task;
  }
  return {
    pause,
    resume,
    later,
    cancel,
    now,
    frame,
    cancelFrame: (t) => cancelAnimationFrame(t?.id),
    get paused() {
      return frozen !== null;
    },
  };
})();
