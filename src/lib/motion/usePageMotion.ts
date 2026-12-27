import { useEffect } from "react";
import { isMotionDisabled } from "./preferences";

/** Give service section titles a reveal suited to their composition. */
function serviceTitleFrames(element: HTMLElement): Keyframe[] | undefined {
  if (!element.matches("h2") || !element.closest(".strategy-page")) return;
  if (element.matches(".strategy-projects-heading h2")) {
    return [
      { clipPath: "inset(-0.15em 49% -0.15em 49%)", opacity: 0.6, transform: "translateY(12px)" },
      { clipPath: "inset(-0.15em -0.08em -0.15em -0.08em)", opacity: 1, transform: "translateY(0)" },
    ];
  }
  if (element.matches(".strategy-start-copy h2, .strategy-deliverables-heading h2")) {
    return [
      { clipPath: "inset(-0.15em -0.08em 100% -0.08em)", opacity: 0.65, transform: "translateY(20px)", filter: "blur(4px)" },
      { clipPath: "inset(-0.15em -0.08em -0.15em -0.08em)", opacity: 1, transform: "translateY(0)", filter: "blur(0)" },
    ];
  }
  if (element.matches(".service-process-grid > h2, .strategy-faq-grid > h2")) {
    return [
      { clipPath: "inset(-0.15em 100% -0.15em -0.08em)", opacity: 0.7, transform: "translateX(-14px)" },
      { clipPath: "inset(-0.15em -0.08em -0.15em -0.08em)", opacity: 1, transform: "translateX(0)" },
    ];
  }
}

/** Reveal page content once, with the same timing and easing as Home. */
export function usePageMotion(path: string) {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("main:not(.home-page)");
    if (!root) return;
    // Webflow has its own desktop choreography (pages/wix/motion).
    if (root.matches(".webflow-page") && window.matchMedia("(min-width: 901px)").matches) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = new Set<Animation>();
    const revealed = new Set<Element>();
    let observer: IntersectionObserver | null = null;
    let titleObserver: IntersectionObserver | null = null;
    const selector = "h1, h2, p, .eyebrow, .section-head, .inner-section-label, .reveal, .inner-cubes, .work-page-placeholder, .strategy-project-placeholder, .strategy-deliverable, .strategy-project-strip > div, .strategy-faq details, .strategy-signature, .strategy-useful, .strategy-breadcrumb, .strategy-hero-meta, .inner-cta-copy, .button";
    // Animate a card as one unit instead of animating it and its text together.
    const targets = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
      // Sticky deliverables must remain visible, including their nested text.
      (element) => !element.closest(".strategy-deliverable, .work-projects-expansion") && !element.parentElement?.closest(selector),
    );

    const projectCards = targets.filter((element) => element.matches(".strategy-project-placeholder"));

    const reset = () => {
      observer?.disconnect();
      titleObserver?.disconnect();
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
          const titleFrames = serviceTitleFrames(element);
          const animation = element.animate(titleFrames ?? (isProject ? [
            { opacity: 0 },
            { opacity: 1 },
          ] : [
            { opacity: 0, transform: "translateY(18px)" },
            { opacity: 1, transform: "translateY(0)" },
          ]), {
            duration: titleFrames ? 1150 : element.matches("h1, h2") ? 950 : 800,
            delay: isProject ? 0 : Math.min(stagger++ * 70, 210),
            easing: titleFrames ? "cubic-bezier(0.22, 1, 0.36, 1)" : "cubic-bezier(0.25, 0.8, 0.3, 1)",
            fill: "backwards",
          });
          animations.add(animation);
          animation.onfinish = () => animations.delete(animation);
        });
      };
      observer = new IntersectionObserver(reveal, { threshold: 0.08 });
      // Start title masks just outside the viewport to avoid a visible reset.
      titleObserver = new IntersectionObserver(reveal, { rootMargin: "0px 0px 120px 0px", threshold: 0 });
      targets.forEach((element) => {
        if (!revealed.has(element)) {
          if (serviceTitleFrames(element)) titleObserver?.observe(element);
          else observer?.observe(element);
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
