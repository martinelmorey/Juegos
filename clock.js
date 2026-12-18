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
    if (active()) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
