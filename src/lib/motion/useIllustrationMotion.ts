import { useEffect } from "react";
import { createMotionKit, whenIntroReady } from "./kit";
import { isMotionDisabled } from "./preferences";
import "./illustration.css";

/** Artwork choreography for the pages outside the service engine. */
export function useIllustrationMotion(path: string) {
  useEffect(() => {
    if (path !== "/work" && path !== "/about") return;
    const root = document.querySelector<HTMLElement>("main");
    const hero = root?.querySelector<HTMLElement>(".work-page-hero, .about-hero");
    if (!root || !hero) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | undefined;

    const start = () => {
      const kit = createMotionKit(root);
      void (async () => {
        const about = path === "/about" ? await import("../../pages/about/motion/orbitMotion") : null;
        const work = path === "/work" ? await import("../../pages/work/motion/archiveMotion") : null;
        if (kit.isDisposed()) return;
        const art = about ? about.aboutHeroMotion(kit, root) : work?.archiveMotion(kit, root);
        if (about) void about.aboutSections(kit, root);
        work?.projectCards(kit, root);
        kit.watch(hero);
        let started = 0;
        kit.onTick((now) => { if (art && started && now >= started) art.tick(now - started, kit.visible.has(hero)); });
        whenIntroReady(kit, () => {
          art?.steps.forEach(([animation, delay]) => kit.run(animation, delay));
          started = performance.now();
        });
        kit.start();
      })().catch(() => kit.dispose());
      return () => kit.dispose();
    };
    const sync = () => {
      stop?.();
      stop = isMotionDisabled() ? undefined : start();
    };
    sync();
    preference.addEventListener("change", sync);
    return () => {
      stop?.();
      preference.removeEventListener("change", sync);
    };
  }, [path]);
}
