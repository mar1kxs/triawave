import { useEffect, useRef } from "react";
import { isMotionDisabled } from "../../../lib/motion/preferences";
import { startDesktopMotion } from "../motion/desktopMotion";
import { startMobileMotion } from "../motion/mobileMotion";

const DESKTOP_QUERY = "(min-width: 901px)";

export function useHomeMotion() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia(DESKTOP_QUERY);
    let stop: (() => void) | null = null;
    document.documentElement.classList.add("home-motion-page");

    const start = () => {
      stop?.();
      stop = null;
      if (isMotionDisabled()) {
        document.documentElement.classList.remove("hm-pending");
        return;
      }
      // Desktop and phones each get their own choreography (see pages/home/motion).
      stop = desktop.matches ? startDesktopMotion(root) : startMobileMotion(root);
    };

    start();
    preference.addEventListener("change", start);
    desktop.addEventListener("change", start);
    return () => {
      stop?.();
      preference.removeEventListener("change", start);
      desktop.removeEventListener("change", start);
      document.documentElement.classList.remove("home-motion-page", "hm-pending");
    };
  }, []);

  return rootRef;
}
