import { useSyncExternalStore } from "react";
import { usePageMotion } from "./usePageMotion";
import { useServiceChoreography } from "./useServiceChoreography";
import { useClosingCtaMotion } from "./useClosingCtaMotion";
import { useIllustrationMotion } from "./useIllustrationMotion";

const desktopQuery = "(min-width: 901px)";
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const desktopSnapshot = () => window.matchMedia(desktopQuery).matches;
const serverSnapshot = () => false;

/** Reinitialize service reveals when the desktop breakpoint changes. */
export function PageMotion({ path }: { path: string }) {
  const desktop = useSyncExternalStore(subscribe, desktopSnapshot, serverSnapshot);
  return <PageMotionEffect key={path.startsWith("/services/") ? String(desktop) : "shared"} path={path} desktop={desktop} />;
}

function PageMotionEffect({ path, desktop }: { path: string; desktop: boolean }) {
  useServiceChoreography(path, desktop);
  useClosingCtaMotion(path);
  useIllustrationMotion(path);
  usePageMotion(path);
  return null;
}
