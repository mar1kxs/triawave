import { useEffect, type RefObject } from "react";
import { isMotionDisabled } from "../../../lib/motion/preferences";
import { startWebflowMotion } from "./webflowMotion";

export const WEBFLOW_DESKTOP_QUERY = "(min-width: 901px)";

/** Desktop-only choreography; phones and tablets keep the shared page reveal. */
export function useWebflowMotion(pageRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const root = pageRef.current;
    if (!root || !enabled) return;
    const desktop = window.matchMedia(WEBFLOW_DESKTOP_QUERY);
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | null = null;
    const sync = () => {
      stop?.();
      stop = null;
      if (desktop.matches && !isMotionDisabled()) stop = startWebflowMotion(root);
      else document.documentElement.classList.remove("wf-pending");
    };
    sync();
    desktop.addEventListener("change", sync);
    preference.addEventListener("change", sync);
    return () => {
      stop?.();
      desktop.removeEventListener("change", sync);
      preference.removeEventListener("change", sync);
      document.documentElement.classList.remove("wf-pending");
    };
  }, [pageRef, enabled]);
}
