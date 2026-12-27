const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";

export type PreparedMotion = {
  readonly playState: AnimationPlayState;
  play: (delay?: number) => void;
  hold: () => void;
  release: () => void;
};

/** Construct the browser animation only when its entrance actually starts. */
export function deferMotion(
  element: Element, frames: Keyframe[],
  timing: { duration: number; easing?: string; delay?: number },
  active: Set<Animation>, isDisposed: () => boolean,
): PreparedMotion {
  let animation: Animation | undefined;
  let restore: (() => void) | undefined;
  const release = () => { restore?.(); restore = undefined; };
  return {
    get playState() { return animation?.playState ?? "paused"; },
    hold() {
      if (restore || !(element instanceof HTMLElement || element instanceof SVGElement)) return;
      const style = element.style;
      const previous: Array<[string, string, string]> = [];
      for (const [key, value] of Object.entries(frames[0] ?? {})) {
        if (value == null || ["offset", "easing", "composite"].includes(key)) continue;
        const property = key.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
        previous.push([property, style.getPropertyValue(property), style.getPropertyPriority(property)]);
        style.setProperty(property, String(value));
      }
      restore = () => previous.forEach(([property, value, priority]) => {
        if (value) style.setProperty(property, value, priority);
        else style.removeProperty(property);
      });
    },
    release,
    play(delay) {
      if (isDisposed() || animation) return;
      release();
      animation = new Animation(new KeyframeEffect(element, frames, {
        duration: timing.duration, delay: delay ?? timing.delay ?? 0,
        easing: timing.easing ?? EXPO, fill: "backwards",
      }), document.timeline);
      active.add(animation);
      const current = animation;
      current.onfinish = () => { active.delete(current); current.cancel(); };
      current.play();
    },
  };
}

/** Keep below-fold entrances hidden until their existing trigger enters view. */
export function observeMotionUnits(units: Array<{ trigger: Element; play: () => void }>) {
  const byTrigger = new Map<Element, Array<() => void>>();
  for (const unit of units) {
    const callbacks = byTrigger.get(unit.trigger) ?? [];
    callbacks.push(unit.play);
    byTrigger.set(unit.trigger, callbacks);
  }
  const pending = new Set<Element>();
  // Read all positions before changing styles.
  const positions = Array.from(byTrigger.keys(), element => [element, element.getBoundingClientRect().top] as const);
  for (const [element, top] of positions) {
    if (top >= window.innerHeight && !element.contains(document.activeElement)) {
      element.setAttribute("data-home-motion-pending", "");
      pending.add(element);
    }
  }
  const show = (element: Element) => {
    observer.unobserve(element);
    element.removeAttribute("data-home-motion-pending");
    pending.delete(element);
    byTrigger.get(element)?.forEach(play => play());
  };
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      .forEach(entry => show(entry.target));
  }, { rootMargin: "0px 0px -10% 0px" });
  byTrigger.forEach((_, element) => observer.observe(element));
  const focus = (event: FocusEvent) => {
    if (!(event.target instanceof Node)) return;
    for (const element of pending) {
      if (!element.contains(event.target)) continue;
      show(element);
      element.getAnimations({ subtree: true }).forEach(animation => {
        if (animation.playState === "running") animation.finish();
      });
    }
  };
  document.addEventListener("focusin", focus);
  return () => {
    observer.disconnect();
    document.removeEventListener("focusin", focus);
    pending.forEach(element => element.removeAttribute("data-home-motion-pending"));
  };
}
