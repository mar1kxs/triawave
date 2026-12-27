import { useEffect, useRef } from "react";
import { isMotionDisabled } from "../../lib/motion/preferences";
import { animateTextFrames } from "../../lib/motion/textFrames";

/** Decode a number once, sharing frame updates with other labels. */
export function MotionNumber({ value, className = "" }: { value: string; className?: string }) {
  const displayRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const display = displayRef.current;
    if (!display || !/^\d+$/.test(value) || typeof IntersectionObserver === "undefined") return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stopFrames: (() => void) | undefined;
    let timer = 0;
    const reset = () => {
      window.clearTimeout(timer);
      stopFrames?.();
      stopFrames = undefined;
      if (display.textContent !== value) display.textContent = value;
    };
    const start = (duration: number, random: boolean) => {
      const started = performance.now();
      stopFrames = animateTextFrames(now => {
        const progress = Math.min(1, (now - started) / duration);
        if (progress === 1) { reset(); return false; }
        const settled = Math.floor((random ? Math.max(0, (progress - .65) / .35) : progress * 1.15) * value.length);
        const text = Array.from(value, (digit, index) => index < settled ? digit :
          !random && index > settled + 6 ? "·" : String(Math.floor(Math.random() * 10))).join("");
        if (display.textContent !== text) display.textContent = text;
        return true;
      });
    };
    const home = display.closest(".home-page");
    const number = display.closest(".motion-number");
    const decode = (event: Event) => {
      if (isMotionDisabled()) return;
      const { duration, delay } = (event as CustomEvent<{ duration: number; delay: number }>).detail;
      reset();
      display.textContent = value.replace(/\S/g, "·");
      timer = window.setTimeout(() => start(duration, false), delay);
    };
    if (home) {
      number?.addEventListener("triawave:decode-number", decode);
      number?.addEventListener("triawave:cancel-number", reset);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!isMotionDisabled()) start(650, true);
    }, { threshold: .5 });
    if (!home && !isMotionDisabled()) observer.observe(display);
    const onPreferenceChange = () => { if (isMotionDisabled()) reset(); };
    preference.addEventListener("change", onPreferenceChange);
    return () => {
      observer.disconnect();
      number?.removeEventListener("triawave:decode-number", decode);
      number?.removeEventListener("triawave:cancel-number", reset);
      preference.removeEventListener("change", onPreferenceChange);
      reset();
    };
  }, [value]);

  return <span className={`motion-number ${className}`.trim()}>
    <span ref={displayRef} aria-hidden="true">{value}</span>
    <span className="motion-number__label">{value}</span>
  </span>;
}
