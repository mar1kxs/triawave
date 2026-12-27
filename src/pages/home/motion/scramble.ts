const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#+×—";

/**
 * Decodes a label from random glyphs to its real text, left to right.
 * The final text is restored exactly; width is locked to avoid layout jitter.
 */
export function scrambleText(element: HTMLElement, { duration = 900, delay = 0 } = {}) {
  const finalText = element.dataset.hmText ?? element.textContent ?? "";
  element.dataset.hmText = finalText;
  if (!finalText.trim()) return () => undefined;

  const width = element.getBoundingClientRect().width;
  const previousMinWidth = element.style.minWidth;
  const previousDisplay = element.style.display;
  if (getComputedStyle(element).display === "inline") element.style.display = "inline-block";
  element.style.minWidth = `${width}px`;

  const chars = Array.from(finalText);
  let frame = 0;
  let start = 0;
  let lastSwap = 0;
  let cancelled = false;

  const finish = () => {
    element.textContent = finalText;
    element.style.minWidth = previousMinWidth;
    element.style.display = previousDisplay;
  };

  const render = (now: number) => {
    if (cancelled) return;
    if (!start) start = now;
    const progress = Math.min(1, (now - start) / duration);
    if (progress >= 1) {
      finish();
      return;
    }
    // Swap random glyphs at ~30 fps so the decode reads as deliberate, not noisy.
    if (now - lastSwap > 32) {
      lastSwap = now;
      const revealed = Math.floor(progress * chars.length * 1.15);
      element.textContent = chars.map((char, index) => {
        if (char === " " || index < revealed) return char;
        if (index > revealed + 6) return char === "/" ? "/" : "·";
        return GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }).join("");
    }
    frame = requestAnimationFrame(render);
  };

  element.textContent = chars.map((char) => (char === " " || char === "/" ? char : "·")).join("");
  const timer = window.setTimeout(() => {
    frame = requestAnimationFrame(render);
  }, delay);

  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
    finish();
  };
}
