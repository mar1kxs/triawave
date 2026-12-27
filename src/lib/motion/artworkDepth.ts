import { subscribeToScrollUpdates } from "./smoothScroll";

/** Give visible project artwork a small, scroll-linked depth shift. */
export function observeArtworkDepth(surfaces: HTMLElement[]) {
  const pointer = window.matchMedia("(min-width: 901px) and (hover: hover) and (pointer: fine)");
  let stop: (() => void) | undefined;

  const sync = () => {
    stop?.();
    stop = undefined;
    if (!pointer.matches || !surfaces.length) return;

    const active = new Set<HTMLElement>();
    const geometry = new Map<HTMLElement, { center: number; height: number }>();
    let frame = 0;
    const render = () => {
      frame = 0;
      const viewport = window.innerHeight;
      const shifts = Array.from(active, (surface) => {
        const rect = geometry.get(surface)!;
        const distance = Math.max(-1, Math.min(1, (viewport / 2 - (rect.center - window.scrollY)) / (viewport / 2 + rect.height / 2)));
        const travel = Math.min(14, rect.height * 0.016);
        return [surface, `${(distance * travel).toFixed(1)}px`] as const;
      });
      shifts.forEach(([surface, shift]) => surface.style.setProperty("--art-depth-y", shift));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(render); };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        const surface = target as HTMLElement;
        if (isIntersecting) {
          const rect = surface.getBoundingClientRect();
          geometry.set(surface, { center: rect.top + window.scrollY + rect.height / 2, height: rect.height });
          active.add(surface);
          surface.setAttribute("data-art-depth", "");
        } else {
          active.delete(surface);
          geometry.delete(surface);
          surface.removeAttribute("data-art-depth");
          surface.style.removeProperty("--art-depth-y");
        }
      });
      schedule();
    }, { rootMargin: "100px 0px" });
    surfaces.forEach((surface) => observer.observe(surface));
    const unsubscribe = subscribeToScrollUpdates(schedule);
    const resize = () => {
      active.forEach((surface) => {
        const rect = surface.getBoundingClientRect();
        geometry.set(surface, { center: rect.top + window.scrollY + rect.height / 2, height: rect.height });
      });
      schedule();
    };
    const layoutObserver = new ResizeObserver(resize);
    layoutObserver.observe(document.body);
    window.addEventListener("resize", resize);
    stop = () => {
      observer.disconnect();
      layoutObserver.disconnect();
      unsubscribe();
      window.removeEventListener("resize", resize);
      if (frame) window.cancelAnimationFrame(frame);
      active.forEach((surface) => {
        surface.removeAttribute("data-art-depth");
        surface.style.removeProperty("--art-depth-y");
      });
    };
  };
  sync();
  pointer.addEventListener("change", sync);
  return () => {
    pointer.removeEventListener("change", sync);
    stop?.();
  };
}
