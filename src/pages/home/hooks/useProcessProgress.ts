import { useEffect, useRef, useState } from "react";
import { isMotionDisabled } from "../../../lib/motion/preferences";
import { subscribeToScrollUpdates } from "../../../lib/motion/smoothScroll";

/**
 * Tracks active steps with scroll geometry on desktop and an observer on
 * mobile, avoiding a per-scroll handler on smaller devices.
 */
export function useProcessProgress(stepCount: number) {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const desktopQuery = window.matchMedia("(min-width: 901px)");
    let frame = 0;
    let resizeObserver: ResizeObserver | null = null;
    let stepObserver: IntersectionObserver | null = null;
    let unsubscribeScroll: (() => void) | null = null;
    let listening = false;
    let lastPublishedStep = 0;
    const section = sectionRef.current;
    const steps = section
      ? Array.from(section.querySelectorAll<HTMLElement>(".process-step")).slice(0, stepCount)
      : [];
    const intro = section?.querySelector<HTMLElement>(".process-intro") ?? null;
    let stepPositions: number[] = [];
    let introHeight = 0;

    const measurePositions = () => {
      stepPositions = steps.map((step) => step.getBoundingClientRect().top + window.scrollY);
      introHeight = intro?.offsetHeight ?? 0;
    };

    const publishStep = (nextStep: number) => {
      if (nextStep === lastPublishedStep) return;
      lastPublishedStep = nextStep;
      setActiveStep(nextStep);
    };

    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section || !motionQuery.matches || isMotionDisabled() || !desktopQuery.matches) return;

      const activationLine = Math.max(55, Math.min(
        window.innerHeight * 0.55,
        window.innerHeight - introHeight - 32,
      ));
      let nextStep = 0;
      stepPositions.forEach((position, index) => {
        if (position - window.scrollY <= activationLine) nextStep = index;
      });

      publishStep(nextStep);
    };

    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const measureAndSchedule = () => {
      measurePositions();
      scheduleUpdate();
    };

    const stopTracking = (reset = true) => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      unsubscribeScroll?.();
      unsubscribeScroll = null;
      window.removeEventListener("resize", measureAndSchedule);
      resizeObserver?.disconnect();
      resizeObserver = null;
      stepObserver?.disconnect();
      stepObserver = null;
      listening = false;
      if (reset) publishStep(0);
    };

    const syncTracking = () => {
      if (!motionQuery.matches || isMotionDisabled()) {
        stopTracking();
        return;
      }
      if (listening || !section) return;
      listening = true;
      if (desktopQuery.matches) {
        resizeObserver = new ResizeObserver(measureAndSchedule);
        resizeObserver.observe(section);
        unsubscribeScroll = subscribeToScrollUpdates(() => {
          if (frame) window.cancelAnimationFrame(frame);
          frame = 0;
          update();
        });
        window.addEventListener("resize", measureAndSchedule);
        measureAndSchedule();
      } else {
        stepObserver = new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          const activationLine = window.innerHeight * 0.5;
          let nextStep = 0;
          steps.forEach((step, index) => {
            if (step.getBoundingClientRect().top <= activationLine) nextStep = index;
          });
          publishStep(nextStep);
        }, { rootMargin: "-49% 0px -49% 0px", threshold: 0 });
        steps.forEach((step) => stepObserver?.observe(step));
      }
    };
    const syncBreakpoint = () => {
      stopTracking();
      syncTracking();
    };

    syncTracking();
    motionQuery.addEventListener("change", syncTracking);
    desktopQuery.addEventListener("change", syncBreakpoint);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      stopTracking(false);
      motionQuery.removeEventListener("change", syncTracking);
      desktopQuery.removeEventListener("change", syncBreakpoint);
    };
  }, [stepCount]);

  return { sectionRef, activeStep };
}
