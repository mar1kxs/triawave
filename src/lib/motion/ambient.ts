/** Schedule ambient drawing at 30 Hz, with immediate frames for interaction. */
export function createAmbientLoop(draw: (now: number) => void) {
  let frame = 0;
  let timer = 0;
  let last = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = timer = last = 0;
  };
  const request = () => {
    timer = 0;
    frame = requestAnimationFrame(now => {
      frame = 0;
      last = now;
      draw(now);
    });
  };
  const wake = (interactive = false) => {
    if (frame) return;
    if (interactive && timer) { clearTimeout(timer); timer = 0; }
    if (timer) return;
    const wait = interactive || !last ? 0 : Math.max(0, 1000 / 30 - (performance.now() - last));
    if (wait > 1) timer = window.setTimeout(request, wait);
    else request();
  };
  return { wake, stop };
}
