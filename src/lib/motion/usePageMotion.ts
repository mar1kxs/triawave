import { useEffect } from "react";
import { isMotionDisabled } from "./preferences";

/** Reveal page content once, with the same timing and easing as Home. */
export function usePageMotion(path: string) {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("main:not(.home-page)");
    if (!root) return;
    // Service pages use the shared service choreography.
    if (root.matches(".strategy-page")) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = new Set<Animation>();
    const revealed = new Set<Element>();
    let observer: IntersectionObserver | null = null;
    const selector = "h1, h2, p, .eyebrow, .section-head, .inner-section-label, .reveal, .inner-cubes, .work-page-placeholder, .strategy-project-placeholder, .strategy-deliverable, .strategy-project-strip > div, .strategy-faq details, .strategy-signature, .strategy-useful, .strategy-breadcrumb, .strategy-hero-meta, .inner-cta-copy, .button";
    // Animate a card as one unit instead of animating it and its text together.
    const targets = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
      // Sticky deliverables must remain visible, including their nested text.
      (element) => !element.closest(".strategy-deliverable, .work-projects-expansion")
        && !(["/work", "/about"].includes(path) && element.closest(".inner-cta"))
        && !element.parentElement?.closest(selector),
    );

    const projectCards = targets.filter((element) => element.matches(".strategy-project-placeholder"));

    const reset = () => {
      observer?.disconnect();
      animations.forEach((animation) => animation.cancel());
      animations.clear();
      projectCards.forEach((card) => card.style.removeProperty("opacity"));
    };
    const start = () => {
      reset();
      if (isMotionDisabled()) return;
      // Hide before intersection, not after the card has already become visible.
      projectCards.forEach((card) => {
        if (!revealed.has(card)) card.style.opacity = "0";
      });
      const reveal = (entries: IntersectionObserverEntry[], source: IntersectionObserver) => {
        let stagger = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting || revealed.has(entry.target)) return;
          const element = entry.target as HTMLElement;
          revealed.add(element);
          source.unobserve(element);
          // Do not animate a control while the user is interacting with it.
          if (element.contains(document.activeElement)) return;
          const isProject = element.matches(".strategy-project-placeholder");
          if (isProject) element.style.removeProperty("opacity");
          const animation = element.animate(isProject ? [
            { opacity: 0 },
            { opacity: 1 },
          ] : [
            { opacity: 0, transform: "translateY(18px)" },
            { opacity: 1, transform: "translateY(0)" },
          ], {
            duration: element.matches("h1, h2") ? 950 : 800,
            delay: isProject ? 0 : Math.min(stagger++ * 70, 210),
            easing: "cubic-bezier(0.25, 0.8, 0.3, 1)",
            fill: "backwards",
          });
          animations.add(animation);
          animation.onfinish = () => animations.delete(animation);
        });
      };
      observer = new IntersectionObserver(reveal, { threshold: 0.08 });
      targets.forEach((element) => {
        if (!revealed.has(element)) {
          observer?.observe(element);
        }
      });
    };

    start();
    preference.addEventListener("change", start);
    return () => {
      reset();
      preference.removeEventListener("change", start);
    };
  }, [path]);
}
