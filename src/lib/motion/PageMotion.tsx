import { useSyncExternalStore } from "react";
import { usePageMotion } from "./usePageMotion";
import { useServiceDetailsMotion } from "./useServiceDetailsMotion";

const desktopQuery = "(min-width: 901px)";
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const desktopSnapshot = () => window.matchMedia(desktopQuery).matches;
const serverSnapshot = () => false;

/** Reinitialize shared reveals when Webflow crosses its choreography breakpoint. */
export function PageMotion({ path }: { path: string }) {
  const desktop = useSyncExternalStore(subscribe, desktopSnapshot, serverSnapshot);
  return <PageMotionEffect key={path.endsWith("/webflow-development") ? String(desktop) : "shared"} path={path} />;
}

function PageMotionEffect({ path }: { path: string }) {
  usePageMotion(path);
  useServiceDetailsMotion(path);
  return null;
}
