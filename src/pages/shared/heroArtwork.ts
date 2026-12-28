import type { MotionKit } from "../../lib/motion/kit";
import { inlineIllustration, type Choreography, type Illustration } from "../../lib/motion/illustration";

/**
 * Which service hero gets which choreography. Modules are loaded on demand, so
 * a page never downloads another page's timeline. Webflow is not listed: its
 * Designer is wired directly in serviceMotion.ts.
 */
type Entry = {
  host: string;
  /** Detailed mock-ups are too small to read on phones and stay static there. */
  desktopOnly: boolean;
  start: (kit: MotionKit, host: HTMLElement) => Promise<Illustration | null>;
};

const inlined = (source: string, load: () => Promise<Choreography>): Entry["start"] => async (kit, host) => {
  const choreography = load();
  choreography.catch(() => undefined);
  return inlineIllustration(kit, host.querySelector<HTMLImageElement>(":scope > img"), source, await choreography);
};

const ENTRIES: Entry[] = [
  { host: ".wix-studio-art", desktopOnly: true, start: inlined("/wix-studio-editor.svg", () => import("../wix/motion/studioMotion").then((m) => m.studioMotion)) },
  { host: ".commerce-store", desktopOnly: true, start: inlined("/ecommerce-storefront.svg", () => import("../commerce/motion/storefrontMotion").then((m) => m.storefrontMotion)) },
  { host: ".custom-editor", desktopOnly: true, start: inlined("/custom-app-editor.svg", () => import("../custom/motion/codeMotion").then((m) => m.codeMotion)) },
  { host: ".landing-flow", desktopOnly: true, start: inlined("/landing-live-leads.svg", () => import("../landing/motion/funnelMotion").then((m) => m.funnelMotion)) },
  { host: ".support-dashboard", desktopOnly: true, start: inlined("/site-monitor.svg", () => import("../support/motion/monitorMotion").then((m) => m.monitorMotion)) },
  { host: ".strategy-signature", desktopOnly: false, start: inlined("/assets/strategy-signature.svg", () => import("../strategy/motion/clarityMotion").then((m) => m.clarityMotion)) },
  {
    host: ".uiux-hero-cubes",
    desktopOnly: false,
    start: async (kit, host) => {
      const { flowMotion } = await import("../uiux/motion/flowMotion");
      return kit.isDisposed() ? null : flowMotion(kit, host as unknown as SVGSVGElement);
    },
  },
];

export function findHeroArtwork(hero: HTMLElement | null, desktop: boolean) {
  for (const entry of ENTRIES) {
    const host = desktop || !entry.desktopOnly ? hero?.querySelector<HTMLElement>(entry.host) : null;
    if (host) return { host, detailed: entry.desktopOnly, start: (kit: MotionKit) => entry.start(kit, host).catch(() => null) };
  }
  return null;
}
