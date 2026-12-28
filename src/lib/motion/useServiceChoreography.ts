import { useEffect } from "react";
import { startServiceMotion } from "../../pages/shared/serviceMotion";
import { isMotionDisabled } from "./preferences";

export function useServiceChoreography(path: string, desktop: boolean) {
  useEffect(() => {
    if (!path.startsWith("/services/")) return;
    const root = document.querySelector<HTMLElement>("main.strategy-page");
    if (!root) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | undefined;
    const sync = () => {
      stop?.();
      stop = undefined;
      if (!isMotionDisabled()) stop = startServiceMotion(root, desktop);
      else document.documentElement.classList.remove("wf-pending", "art-pending");
    };
    sync();
    preference.addEventListener("change", sync);
    return () => {
      stop?.();
      preference.removeEventListener("change", sync);
    };
  }, [path, desktop]);
}
