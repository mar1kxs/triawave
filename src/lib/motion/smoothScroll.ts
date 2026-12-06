import Lenis from "lenis";
import { isMotionDisabled } from "./preferences";

let controller: Lenis | null = null;
let scrollPaused = false;
const scrollSubscribers = new Set<() => void>();
let subscribedController: Lenis | null = null;
let unsubscribeLenisScroll: (() => void) | null = null;
let nativeScrollAttached = false;

function emitScrollUpdate() {
  scrollSubscribers.forEach((callback) => callback());
}

function syncScrollSource() {
  if (subscribedController !== controller) {
    unsubscribeLenisScroll?.();
    unsubscribeLenisScroll = null;
    subscribedController = controller;
    if (controller) unsubscribeLenisScroll = controller.on("scroll", emitScrollUpdate);
  }

  const shouldListenToNativeScroll = !controller && scrollSubscribers.size > 0;
  if (shouldListenToNativeScroll && !nativeScrollAttached) {
    window.addEventListener("scroll", emitScrollUpdate, { passive: true });
    nativeScrollAttached = true;
  } else if (!shouldListenToNativeScroll && nativeScrollAttached) {
    window.removeEventListener("scroll", emitScrollUpdate);
    nativeScrollAttached = false;
  }
}

/** Subscribe to the active scroll source without adding a frame of RAF latency. */
export function subscribeToScrollUpdates(callback: () => void) {
  scrollSubscribers.add(callback);
  syncScrollSource();
  return () => {
    scrollSubscribers.delete(callback);
    syncScrollSource();
  };
}

/** One window-based controller; native layout, sticky and touch scrolling remain intact. */
export function startSmoothScroll() {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = window.matchMedia("(min-width: 901px)");
  const staticMode = new URLSearchParams(window.location.search).get("motion") === "off";
  const nativeDesktopScroll = new URLSearchParams(window.location.search).get("scroll") === "native";
  let instance: Lenis | null = null;

  const sync = () => {
    instance?.destroy();
    if (controller === instance) controller = null;
    instance = null;
    document.documentElement.classList.toggle("home-motion-static", staticMode);
    if (!isMotionDisabled() && !(nativeDesktopScroll && desktop.matches)) {
      instance = new Lenis({
        autoRaf: true,
        lerp: 0.28,
        wheelMultiplier: 1.0,
        smoothWheel: true,
        syncTouch: false,
        anchors: false,
        prevent: (node) => node.matches("[data-lenis-prevent], .mobile-nav, .mega-menu"),
        virtualScroll: ({ event }) => !event.ctrlKey && !event.shiftKey,
      });
      controller = instance;
      if (scrollPaused) instance.stop();
    }
    syncScrollSource();
  };

  sync();
  preference.addEventListener("change", sync);
  desktop.addEventListener("change", sync);
  window.addEventListener("popstate", stopScrollMomentum);
  return () => {
    preference.removeEventListener("change", sync);
    desktop.removeEventListener("change", sync);
    window.removeEventListener("popstate", stopScrollMomentum);
    instance?.destroy();
    if (controller === instance) controller = null;
    syncScrollSource();
    document.documentElement.classList.remove("home-motion-static");
  };
}

export function stopScrollMomentum() {
  controller?.scrollTo(window.scrollY, { immediate: true });
}

export function scrollToDestination(target: HTMLElement | number, immediate = false) {
  const headerHeight = document.querySelector(".site-header")?.getBoundingClientRect().height ?? 0;
  const offset = typeof target === "number" ? 0 : -headerHeight - 16;
  const jump = immediate || isMotionDisabled();
  if (controller) {
    controller.resize();
    controller.scrollTo(target, { immediate: jump, offset });
  } else {
    const top = typeof target === "number" ? target : window.scrollY + target.getBoundingClientRect().top + offset;
    window.scrollTo({ top, behavior: jump ? "instant" : "smooth" });
  }
}

export function targetForHash(hash: string) {
  if (!hash) return null;
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

export function setSmoothScrollPaused(paused: boolean) {
  scrollPaused = paused;
  if (paused) controller?.stop();
  else controller?.start();
}
