import { useEffect } from "react";
import { createMotionKit, ctaMotion } from "./kit";
import { isMotionDisabled } from "./preferences";

/** Reuse the Home CTA sequence on Work and About. */
export function useClosingCtaMotion(path: string) {
  useEffect(() => {
    if (path !== "/work" && path !== "/about") return;
    const root = document.querySelector<HTMLElement>("main");
    const cta = root?.querySelector<HTMLElement>(".inner-cta");
    if (!root || !cta) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let kit: ReturnType<typeof createMotionKit> | undefined;
    const sync = () => {
      kit?.dispose();
      kit = undefined;
      if (isMotionDisabled()) return;
      kit = createMotionKit(root);
      ctaMotion(kit, cta);
      kit.start();
    };
    sync();
    preference.addEventListener("change", sync);
    return () => {
      kit?.dispose();
      preference.removeEventListener("change", sync);
    };
  }, [path]);
}
