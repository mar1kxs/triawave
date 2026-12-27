import { useEffect } from "react";
import { isMotionDisabled } from "./preferences";

/** Small, one-time accents for service sections that sit outside the main reveals. */
export function useServiceDetailsMotion(path: string) {
  useEffect(() => {
    if (!path.startsWith("/services/")) return;
    const root = document.querySelector<HTMLElement>("main.strategy-page");
    if (!root || !("animate" in Element.prototype)) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 901px)");
    const running = new Set<Animation>();
    let observer: IntersectionObserver | null = null;
    const easing = "cubic-bezier(0.22, 1, 0.36, 1)";

    const clear = () => {
      observer?.disconnect();
      running.forEach(animation => animation.cancel());
      running.clear();
    };
    const animate = (element: Element | null, frames: Keyframe[], duration: number, delay = 0) => {
      if (!element || element.contains(document.activeElement)) return;
      const animation = element.animate(frames, { duration, delay, easing, fill: "backwards" });
      running.add(animation);
      animation.onfinish = () => running.delete(animation);
    };
    const start = () => {
      clear();
      // Desktop Webflow already has its own detailed choreography.
      if (isMotionDisabled() || (root.matches(".webflow-page") && desktop.matches)) return;

      const effects = new Map<Element, () => void>();
      root.querySelectorAll<HTMLElement>(".service-project-card").forEach(card => {
        const image = card.querySelector(".service-project-card-image");
        effects.set(card, () => animate(image, [
          { clipPath: "inset(0 16%)", opacity: 0.75 },
          { clipPath: "inset(0 0%)", opacity: 1 },
        ], 1100));
      });
      root.querySelectorAll<HTMLElement>(".strategy-audiences > article, .service-process-steps > article").forEach(item => {
        const delay = item.matches(".strategy-audiences > article")
          ? Array.from(item.parentElement?.children ?? []).indexOf(item) * 90
          : 0;
        effects.set(item, () => {
          animate(item.querySelector(".strategy-number, .service-process-number"), [
            { opacity: 0.25, transform: "translateX(-10px)", filter: "blur(3px)" },
            { opacity: 1, transform: "translateX(0)", filter: "blur(0)" },
          ], 700, delay);
          animate(item.querySelector("h3"), [
            { opacity: 0, transform: "translateY(12px)" },
            { opacity: 1, transform: "translateY(0)" },
          ], 800, delay + 90);
        });
      });
      const cta = root.querySelector(".inner-cta .inner-cubes");
      if (cta) effects.set(cta, () => {
        cta.querySelectorAll(".ic-cube").forEach((cube, index) => animate(cube, [
          { opacity: 0.35, transform: "translateY(-18px)" },
          { opacity: 1, transform: "translateY(0)" },
        ], 1000, index * 110));
      });

      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          observer?.unobserve(entry.target);
          effects.get(entry.target)?.();
        });
      }, { rootMargin: "0px 0px 80px 0px", threshold: 0 });
      effects.forEach((_, element) => observer?.observe(element));
    };

    start();
    preference.addEventListener("change", start);
    desktop.addEventListener("change", start);
    return () => {
      clear();
      preference.removeEventListener("change", start);
      desktop.removeEventListener("change", start);
    };
  }, [path]);
}
