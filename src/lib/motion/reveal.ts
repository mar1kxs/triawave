import { observeArtworkDepth } from "./artworkDepth";

/** Bring text into focus as it enters the viewport. */
export function animateReveal(element: HTMLElement, index: number, delay = 0) {
  const headingLine = element.classList.contains("motion-line-inner");
  const label = element.matches(".section-head, .inner-section-label, .strategy-breadcrumb");
  let frames: Keyframe[];

  if (headingLine) {
    frames = [
      { opacity: 0, transform: "translateY(40%) rotate(1deg)" },
      { opacity: 0.85, transform: "translateY(4%) rotate(0deg)", offset: 0.65 },
      { opacity: 1, transform: "translateY(0) rotate(0deg)" },
    ];
  } else if (label) {
    frames = [
      { opacity: 0, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ];
  } else {
    const entrance = [
      "translateY(24px)",
      "translateX(-22px)",
      "scale(0.97) translateY(12px)",
      "translateX(22px)",
    ][index % 4];
    frames = [
      { opacity: 0, transform: entrance },
      { opacity: 0.82, transform: "none", offset: 0.65 },
      { opacity: 1, transform: "none" },
    ];
  }

  return element.animate(frames, {
    duration: headingLine || element.matches("h1, h2") ? 950 : label ? 700 : 800,
    delay,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    fill: "backwards",
  });
}

/** Let an item's heading and copy follow its entrance in sequence. */
export function animateItemDetails(element: HTMLElement, delay = 0) {
  if (!element.matches(".audience-card, .outcome, .service-row, .expectation, .approach-row, .service-process-steps > article, .strategy-audiences > article")) return [];
  return Array.from(element.querySelectorAll<HTMLElement>("h3, p"), (detail, index) =>
    detail.animate([
      { opacity: 0.45, transform: "translateY(9px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], {
      duration: 650,
      delay: delay + 90 + index * 65,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "backwards",
    })
  );
}

/** Prepare offscreen elements before they enter view so they never flash. */
export function observeReveals(
  root: HTMLElement,
  targets: HTMLElement[],
  revealed: Set<Element>,
  play: (element: HTMLElement, index: number) => Animation[],
) {
  const pending = new Map<HTMLElement, string>();
  const playing = new Map<HTMLElement, Animation[]>();
  let disposed = false;
  const show = (element: HTMLElement, animate: boolean, index: number) => {
    if (!pending.has(element)) return;
    element.style.opacity = pending.get(element) ?? "";
    pending.delete(element);
    revealed.add(element);
    if (!animate) {
      element.removeAttribute("data-motion-reveal");
      return;
    }
    const animations = play(element, index);
    playing.set(element, animations);
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (disposed) return;
      playing.delete(element);
      element.removeAttribute("data-motion-reveal");
    });
  };
  const positions = new Map(targets.map((element, index) => [element, index]));
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const element = entry.target as HTMLElement;
      observer.unobserve(element);
      show(element, !element.contains(document.activeElement), positions.get(element) ?? 0);
    });
  }, { threshold: 0.08 });
  const focus = (event: FocusEvent) => {
    if (!(event.target instanceof Node)) return;
    pending.forEach((_, element) => {
      if (element.contains(event.target as Node)) {
        observer.unobserve(element);
        show(element, false, 0);
      }
    });
    playing.forEach((animations, element) => {
      if (element.contains(event.target as Node)) animations.forEach((animation) => animation.cancel());
    });
  };
  root.addEventListener("focusin", focus);
  const targetPositions = targets.map((element) => element.getBoundingClientRect().top);
  targets.forEach((element, index) => {
    if (revealed.has(element)) return;
    // Visible content stays visible through hydration and navigation.
    if (targetPositions[index] < window.innerHeight) {
      revealed.add(element);
      return;
    }
    pending.set(element, element.style.opacity);
    element.setAttribute("data-motion-reveal", "");
    element.style.opacity = "0";
    observer.observe(element);
  });
  return () => {
    disposed = true;
    observer.disconnect();
    root.removeEventListener("focusin", focus);
    pending.forEach((opacity, element) => {
      element.style.opacity = opacity;
      element.removeAttribute("data-motion-reveal");
    });
    playing.forEach((animations, element) => {
      animations.forEach((animation) => animation.cancel());
      element.removeAttribute("data-motion-reveal");
    });
  };
}

/** Fade and open project artwork from its center once it is ready. */
export function observeProjectImages(root: HTMLElement) {
  const animations = new Set<Animation>();
  const marked = new Set<HTMLElement>();
  const pending = new Map<HTMLElement, string>();
  const waiting = new Map<HTMLElement, () => void>();
  const show = (image: HTMLElement, fade: boolean) => {
    waiting.get(image)?.();
    waiting.delete(image);
    if (!pending.has(image)) return;
    image.style.opacity = pending.get(image) ?? "";
    pending.delete(image);
    if (!fade) {
      image.removeAttribute("data-motion-reveal");
      marked.delete(image);
      return;
    }
    const animation = image.animate([
      { opacity: 0, clipPath: "inset(0 42% 0 42%)" },
      { opacity: 0.75, clipPath: "inset(0 12% 0 12%)", offset: 0.55 },
      { opacity: 1, clipPath: "inset(0 0 0 0)" },
    ], {
      duration: 850, easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
    animations.add(animation);
    animation.onfinish = () => {
      animations.delete(animation);
      image.removeAttribute("data-motion-reveal");
      marked.delete(image);
    };
  };
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const image = entry.target as HTMLElement;
      observer.unobserve(image);
      if (!pending.has(image)) return;
      const artwork = image.querySelector("img");
      if (!artwork || artwork.complete) {
        show(image, true);
        return;
      }
      const loaded = () => show(image, true);
      artwork.addEventListener("load", loaded);
      artwork.addEventListener("error", loaded);
      waiting.set(image, () => {
        artwork.removeEventListener("load", loaded);
        artwork.removeEventListener("error", loaded);
      });
    });
  }, { threshold: 0.15 });
  const showFocused = (event: FocusEvent) => {
    pending.forEach((_, image) => {
      if (event.target instanceof Node && image.contains(event.target)) {
        observer.unobserve(image);
        show(image, false);
      }
    });
  };
  root.addEventListener("focusin", showFocused);
  const surfaces = Array.from(root.querySelectorAll<HTMLElement>(".work-image, .work-page-placeholder, .service-project-card"));
  const stopDepth = observeArtworkDepth(surfaces);
  const surfacePositions = surfaces.map((image) => image.getBoundingClientRect().top);
  surfaces.forEach((image, index) => {
    // Keep already visible artwork visible during hydration.
    if (surfacePositions[index] < window.innerHeight) return;
    pending.set(image, image.style.opacity);
    marked.add(image);
    image.setAttribute("data-motion-reveal", "");
    image.style.opacity = "0";
    observer.observe(image);
  });
  return () => {
    stopDepth();
    observer.disconnect();
    root.removeEventListener("focusin", showFocused);
    waiting.forEach((cleanup) => cleanup());
    pending.forEach((opacity, image) => { image.style.opacity = opacity; });
    animations.forEach((animation) => animation.cancel());
    marked.forEach((image) => image.removeAttribute("data-motion-reveal"));
  };
}
