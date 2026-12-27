import { useEffect, useRef, useState } from "react";
import { isMotionDisabled } from "../../../lib/motion/preferences";
import { subscribeToScrollUpdates } from "../../../lib/motion/smoothScroll";

/** Advance the existing process line as the steps pass the viewport. */
export function useProcessProgress(stepCount: number) {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const track = section?.querySelector<HTMLElement>(".process-track");
    const steps = Array.from(section?.querySelectorAll<HTMLElement>(".process-step") ?? []).slice(0, stepCount);
    if (!section || !track || !steps.length) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let positions: number[] = [];
    let resizeObserver: ResizeObserver | undefined;
    let unsubscribe: (() => void) | undefined;
    let trackTop = 0;
    let trackHeight = 0;
    let activeOffset = 0;
    let published = 0;

    const publish = (step: number) => {
      if (step === published) return;
      published = step;
      setActiveStep(step);
    };

    const update = () => {
      if (!positions.length) return;
      const line = window.scrollY + activeOffset;
      const progress = Math.max(0, Math.min(1, (line - trackTop) / Math.max(1, trackHeight)));
      track.style.setProperty("--process-progress", String(progress));
      let step = 0;
      positions.forEach((position, index) => { if (position <= line) step = index; });
      publish(step);
    };

    const measure = () => {
      const rect = track.getBoundingClientRect();
      trackTop = rect.top + window.scrollY;
      trackHeight = rect.height;
      const introHeight = section.querySelector(".process-intro")?.getBoundingClientRect().height ?? 0;
      activeOffset = window.innerWidth <= 900 ? window.innerHeight * .5
        : Math.max(55, Math.min(window.innerHeight * .55, window.innerHeight - introHeight - 32));
      positions = steps.map((step) => step.getBoundingClientRect().top + window.scrollY);
      update();
    };

    const stop = () => {
      unsubscribe?.();
      unsubscribe = undefined;
      resizeObserver?.disconnect();
      resizeObserver = undefined;
      window.removeEventListener("resize", measure);
    };

    const sync = () => {
      stop();
      if (isMotionDisabled()) {
        track.style.setProperty("--process-progress", "1");
        publish(stepCount - 1);
        return;
      }
      measure();
      unsubscribe = subscribeToScrollUpdates(update);
      resizeObserver = new ResizeObserver(measure);
      resizeObserver.observe(section);
      resizeObserver.observe(document.body);
      window.addEventListener("resize", measure);
    };

    sync();
    preference.addEventListener("change", sync);
    return () => {
      stop();
      preference.removeEventListener("change", sync);
      track.style.removeProperty("--process-progress");
    };
  }, [stepCount]);

  return { sectionRef, activeStep };
}
