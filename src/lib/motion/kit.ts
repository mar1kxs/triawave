import { subscribeToScrollUpdates } from "./smoothScroll";
import { scrambleText } from "../../pages/home/motion/scramble";
import { createAmbientLoop } from "./ambient";

/**
 * Shared toolkit for desktop page choreography.
 * Hidden states are paused WAAPI frames (fill: backwards); every inline style,
 * class and DOM wrapper written through the kit is undone by dispose().
 */

export const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";
export const QUART = "cubic-bezier(0.25, 1, 0.5, 1)";
export const IN_OUT = "cubic-bezier(0.76, 0, 0.24, 1)";
export const SPRING = "cubic-bezier(0.34, 1.45, 0.64, 1)";

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

type Timing = { duration: number; easing?: string; delay?: number };
type Unit = { trigger: Element; play: () => void };

export function createMotionKit(root: HTMLElement) {
  const cleanups: Array<() => void> = [];
  const animations = new Set<Animation>();
  const styled = new Map<HTMLElement | SVGElement, Set<string>>();
  const classed = new Map<Element, Set<string>>();
  const units: Unit[] = [];
  const scrollHandlers: Array<(y: number) => void> = [];
  const measureHandlers: Array<() => void> = [];
  const tickHandlers: Array<(now: number, y: number) => void> = [];
  let disposed = false;

  const prepare = (element: Element | null | undefined, keyframes: Keyframe[], timing: Timing) => {
    if (!element || disposed) return null;
    const animation = (element as HTMLElement).animate(keyframes, {
      duration: timing.duration,
      delay: timing.delay ?? 0,
      easing: timing.easing ?? EXPO,
      fill: "backwards",
    });
    animation.pause();
    animation.currentTime = 0;
    animations.add(animation);
    animation.onfinish = () => animations.delete(animation);
    return animation;
  };

  const run = (animation: Animation | null, delay?: number) => {
    if (!animation) return;
    if (delay !== undefined) animation.effect?.updateTiming({ delay });
    animation.play();
  };

  const fadeUp = (element: Element | null | undefined, distance = 28, duration = 1000, blur = 6) => prepare(element, blur ? [
    { opacity: 0, transform: `translateY(${distance}px)`, filter: `blur(${blur}px)` },
    { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
  ] : [
    { opacity: 0, transform: `translateY(${distance}px)` },
    { opacity: 1, transform: "translateY(0)" },
  ], { duration });

  const setStyle = (element: HTMLElement | SVGElement, property: string, value: string) => {
    if (disposed) return;
    const set = styled.get(element) ?? new Set<string>();
    set.add(property);
    styled.set(element, set);
    element.style.setProperty(property, value);
  };

  const addClass = (element: Element | null | undefined, name: string) => {
    if (!element) return;
    element.classList.add(name);
    const set = classed.get(element) ?? new Set<string>();
    set.add(name);
    classed.set(element, set);
  };

  const scramble = (element: Element | null, options?: { duration?: number; delay?: number }) => {
    if (!element || disposed) return;
    cleanups.push(scrambleText(element as HTMLElement, options));
  };

  const all = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = root) =>
    Array.from(scope.querySelectorAll<T>(selector));

  const unit = (trigger: Element | null, play: () => void) => {
    if (trigger) units.push({ trigger, play });
  };

  /** Wraps each <br>-separated line in a mask; restores the original nodes on dispose. */
  const splitLines = (heading: Element) => {
    if (heading.querySelector(".motion-line-inner")) return all(".motion-line-inner", heading);
    const groups: ChildNode[][] = [[]];
    Array.from(heading.childNodes).forEach((node) => {
      if (node.nodeName === "BR") groups.push([]);
      else groups[groups.length - 1].push(node);
    });
    const original = Array.from(heading.childNodes);
    const inners: HTMLElement[] = [];
    heading.replaceChildren(...groups.map((nodes, index) => {
      const line = document.createElement("span");
      line.className = "km-line";
      const inner = document.createElement("span");
      inner.className = "km-line-inner";
      inner.append(...nodes);
      line.append(inner);
      if (index < groups.length - 1) line.append(" ");
      inners.push(inner);
      return line;
    }));
    cleanups.push(() => heading.replaceChildren(...original));
    return inners;
  };

  /** Wraps every character of a plain-text element; restores the text node on dispose. */
  const splitChars = (element: Element) => {
    const original = Array.from(element.childNodes);
    const text = element.textContent ?? "";
    const chars = Array.from(text).map((char) => {
      const span = document.createElement("span");
      span.className = "km-char";
      span.textContent = char === " " ? "\u00a0" : char;
      return span;
    });
    element.setAttribute("aria-label", text);
    element.replaceChildren(...chars);
    chars.forEach((char) => char.setAttribute("aria-hidden", "true"));
    cleanups.push(() => {
      element.replaceChildren(...original);
      element.removeAttribute("aria-label");
    });
    return chars;
  };

  const lines = (heading: Element, duration = 1250) => splitLines(heading).map((line) => prepare(line, [
    { transform: "translateY(112%) rotate(2.5deg)" },
    { transform: "translateY(0) rotate(0deg)" },
  ], { duration }));

  const playAll = (list: Array<Animation | null>, start = 0, step = 95) =>
    list.forEach((animation, index) => run(animation, start + index * step));

  /** Section label rule draws, then its coordinates decode. */
  const label = (element: Element | null) => {
    if (!element) return;
    const wipe = prepare(element, [
      { clipPath: "inset(-2px 100% 0 0)" },
      { clipPath: "inset(-2px 0% 0 0)" },
    ], { duration: 1300, easing: IN_OUT });
    const spans = Array.from(element.children);
    unit(element, () => {
      run(wipe, 0);
      spans.forEach((span, index) => scramble(span, { duration: 850, delay: 200 + index * 260 }));
    });
  };

  const onScroll = (handler: (y: number) => void) => scrollHandlers.push(handler);
  const onMeasure = (handler: () => void) => measureHandlers.push(handler);
  const onTick = (handler: (now: number, y: number) => void) => tickHandlers.push(handler);

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const visible = new Set<Element>();
  let ambient: ReturnType<typeof createAmbientLoop> | undefined;
  const loopObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) visible.add(entry.target);
    else visible.delete(entry.target);
    if (visible.size) ambient?.wake(true);
  }), { rootMargin: "100px 0px" });
  const watch = (element: Element | null) => { if (element) loopObserver.observe(element); };

  const docTop = (element: Element) => element.getBoundingClientRect().top + window.scrollY;

  /** Starts observers, scroll and frame loops once all units are registered. */
  const start = () => {
    const byTrigger = new Map<Element, Unit[]>();
    units.forEach((item) => byTrigger.set(item.trigger, [...(byTrigger.get(item.trigger) ?? []), item]));
    const revealObserver = new IntersectionObserver((entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        .forEach((entry) => {
          revealObserver.unobserve(entry.target);
          byTrigger.get(entry.target)?.forEach((item) => item.play());
        });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0 });
    byTrigger.forEach((_, trigger) => revealObserver.observe(trigger));

    const scroll = () => {
      if (disposed) return;
      const y = window.scrollY;
      scrollHandlers.forEach((handler) => handler(y));
    };
    const measure = () => {
      if (disposed) return;
      measureHandlers.forEach((handler) => handler());
      scroll();
    };
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(root);
    window.addEventListener("resize", measure);
    window.addEventListener("load", measure);
    const unsubscribe = subscribeToScrollUpdates(scroll);

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.x = event.clientX / window.innerWidth * 2 - 1;
      pointer.y = event.clientY / window.innerHeight * 2 - 1;
      if (visible.size) ambient?.wake(true);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const tick = (now: number) => {
      if (disposed || document.hidden || !visible.size) return;
      pointer.sx = lerp(pointer.sx, pointer.x, 0.06);
      pointer.sy = lerp(pointer.sy, pointer.y, 0.06);
      const y = window.scrollY;
      tickHandlers.forEach((handler) => handler(now, y));
      ambient?.wake();
    };
    if (tickHandlers.length) {
      ambient = createAmbientLoop(tick);
      if (visible.size) ambient.wake();
    }
    const onVisibility = () => { if (!document.hidden && visible.size) ambient?.wake(true); };
    document.addEventListener("visibilitychange", onVisibility);

    cleanups.push(() => {
      revealObserver.disconnect();
      loopObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("load", measure);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribe();
      ambient?.stop();
    });
    measure();
  };

  const dispose = () => {
    disposed = true;
    cleanups.splice(0).reverse().forEach((cleanup) => cleanup());
    animations.forEach((animation) => animation.cancel());
    animations.clear();
    styled.forEach((properties, element) => properties.forEach((property) => element.style.removeProperty(property)));
    styled.clear();
    classed.forEach((names, element) => names.forEach((name) => element.classList.remove(name)));
    classed.clear();
  };

  return {
    prepare, run, fadeUp, setStyle, addClass, scramble, all, unit, splitLines, splitChars, lines, playAll, label,
    onScroll, onMeasure, onTick, watch, visible, pointer, docTop, start, dispose,
    addCleanup: (cleanup: () => void) => cleanups.push(cleanup),
    isDisposed: () => disposed,
  };
}

export type MotionKit = ReturnType<typeof createMotionKit>;

/** Header entrance shared by page intros. */
export function prepareHeaderIntro(kit: MotionKit) {
  const header = document.querySelector<HTMLElement>(".site-header");
  const referral = document.querySelector<HTMLElement>(".referral-bar");
  return [
    kit.prepare(header, [
      { opacity: 0, transform: "translateY(-100%)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 1100 }),
    kit.prepare(referral, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: QUART }),
  ];
}

/** Runs the intro once the site preloader lifts (or right away when it is not shown). */
export function whenIntroReady(kit: MotionKit, start: () => void) {
  const html = document.documentElement;
  const opened = (window as Window & { TW_PRELOADER_OPENED?: boolean }).TW_PRELOADER_OPENED;
  let done = false;
  const go = () => {
    if (done || kit.isDisposed()) return;
    done = true;
    window.removeEventListener("tw:preloader-open", onOpen);
    start();
  };
  const onOpen = () => window.setTimeout(go, 180);
  if (html.classList.contains("twp-lock") && !opened) {
    window.addEventListener("tw:preloader-open", onOpen);
    const fallback = window.setTimeout(go, 7000);
    kit.addCleanup(() => {
      window.clearTimeout(fallback);
      window.removeEventListener("tw:preloader-open", onOpen);
    });
  } else {
    requestAnimationFrame(go);
  }
}

/** Closing CTA shared with Home: headline, copy, button, falling cubes and a light sheen. */
export function ctaMotion(kit: MotionKit, cta: HTMLElement | null) {
  if (!cta) return;
  const heading = kit.prepare(cta.querySelector("h2"), [
    { opacity: 0, transform: "translateY(60px)", filter: "blur(10px)" },
    { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
  ], { duration: 1300 });
  const copy = kit.fadeUp(cta.querySelector(".inner-cta-copy p"));
  const button = kit.prepare(cta.querySelector(".button"), [
    { opacity: 0, transform: "scale(0.86)" },
    { opacity: 1, transform: "scale(1)" },
  ], { duration: 1000, easing: SPRING });
  const cubes = kit.all<SVGGElement>(".ic-cube", cta);
  const drops = cubes.map((cube, index) => kit.prepare(cube, [
    { opacity: 0, transform: `translateY(-220px) rotate(${index % 2 ? 16 : -14}deg)` },
    { opacity: 1, transform: "translateY(10px) rotate(0deg)", offset: 0.72 },
    { opacity: 1, transform: "translateY(0) rotate(0deg)" },
  ], { duration: 1300, easing: "cubic-bezier(0.5, 0, 0.3, 1)" }));
  kit.unit(cta, () => {
    kit.run(heading, 0);
    kit.run(copy, 260);
    kit.run(button, 420);
    drops.forEach((drop, index) => kit.run(drop, 200 + index * 170));
    const sheen = window.setTimeout(() => kit.addClass(cta.querySelector("h2"), "km-in"), 700);
    kit.addCleanup(() => window.clearTimeout(sheen));
  });
  kit.watch(cta);
  kit.onTick((now) => {
    if (!kit.visible.has(cta)) return;
    cubes.forEach((cube, index) => {
      const fy = Math.sin(now * (0.0007 + index * 0.00013) + index * 1.9) * (8 + index * 3);
      const mx = kit.pointer.sx * (14 + index * 12);
      const my = kit.pointer.sy * (10 + index * 8);
      kit.setStyle(cube, "translate", `${mx.toFixed(2)}px ${(fy + my).toFixed(2)}px`);
    });
  });
}

/** Reading progress bar appended to <body>, removed on dispose. */
export function progressBar(kit: MotionKit) {
  const bar = document.createElement("div");
  bar.className = "km-progress";
  bar.setAttribute("aria-hidden", "true");
  const fill = document.createElement("span");
  bar.append(fill);
  document.body.append(bar);
  kit.addCleanup(() => bar.remove());
  let max = 1;
  kit.onMeasure(() => { max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); });
  kit.onScroll((y) => kit.setStyle(fill, "transform", `scaleX(${clamp(y / max)})`));
}
