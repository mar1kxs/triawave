import { useEffect, useRef } from "react";

/**
 * Keeps the phone work carousel status (counter and progress bar) in sync with
 * horizontal scrolling. Inert where the grid does not scroll horizontally.
 */
export function useWorkRail(total: number) {
  const gridRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = grid.scrollWidth - grid.clientWidth;
      if (max <= 1) return;
      const progress = Math.min(1, Math.max(0, grid.scrollLeft / max));
      const index = Math.min(total - 1, Math.round(progress * (total - 1)));
      if (countRef.current) countRef.current.textContent = String(index + 1).padStart(2, "0");
      if (barRef.current) barRef.current.style.transform = `scaleX(${(1 / total) + progress * (1 - 1 / total)})`;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    grid.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      grid.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [total]);

  return { gridRef, countRef, barRef };
}
