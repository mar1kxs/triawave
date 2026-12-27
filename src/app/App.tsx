import { useEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import { loadPage } from "./pageLoader";
import { PlaceholderPage } from "../pages/placeholder/PlaceholderPage";
import NotFoundPage from "../pages/not-found/NotFoundPage";
import { normalizePath, routeForPath, screenTitleForPath } from "../config/routes";
import { applySeo } from "./seo";
import { PageMotion } from "../lib/motion/PageMotion";
import { scrollToDestination, startSmoothScroll, targetForHash } from "../lib/motion/smoothScroll";
import CookieConsent from "../components/layout/CookieConsent";
import CustomCursor from "../components/ui/CustomCursor";

function CookiePolicyPage() {
  return <main className="cookie-policy-page">
    <p className="eyebrow">Legal / Triawave</p>
    <h1>Cookie Policy</h1>
    <p>We use strictly necessary storage to make this website work and optional analytics cookies only if you enable them in Cookie Settings.</p>
    <h2>Strictly necessary</h2>
    <p>These cookies and storage are needed for core website functions, including remembering your privacy choice. They are always active.</p>
    <h2>Analytics</h2>
    <p>If you enable Analytics Cookies, Google Analytics 4 may use first-party identifiers such as <code>_ga</code> to measure visits and interactions. We do not load Google Analytics or send analytics requests before you grant consent. Analytics is used to understand site usage, not to build advertising audiences.</p>
    <h2>Your choice</h2>
    <p>You can accept or reject optional cookies in the banner, or update your choice at any time using Cookie Settings in the footer. Withdrawing analytics consent stops further collection and removes accessible Google Analytics cookies where possible. Your choice is stored in this browser and can be changed at any time.</p>
    <h2>Third-party forms</h2>
    <p>Our contact form is provided by Tally and remains available regardless of your analytics choice. This site does not send form contents or other personal information to Google Analytics.</p>
  </main>;
}

export default function App({ initialPath, initialPage }: { initialPath?: string; initialPage: ComponentType | null }) {
  const [Page, setPage] = useState<ComponentType | null>(() => initialPage);
  const [path, setPath] = useState(() => normalizePath(
    initialPath ?? (typeof window === "undefined" ? "/" : window.location.pathname),
  ));
  const currentPath = useRef(path);
  currentPath.current = path;

  useEffect(() => {
    const syncVisibility = () => document.documentElement.classList.toggle("page-hidden", document.hidden);
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      document.documentElement.classList.remove("page-hidden");
    };
  }, []);

  useEffect(() => {
    applySeo(path);
  }, [path]);

  useEffect(() => {
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const stop = startSmoothScroll();
    const frame = requestAnimationFrame(() => {
      const target = targetForHash(window.location.hash);
      scrollToDestination(target ?? 0, true);
    });
    return () => {
      cancelAnimationFrame(frame);
      stop();
      window.history.scrollRestoration = previousRestoration;
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    let navigation = 0;
    const onNavigation = async () => {
      const request = ++navigation;
      const previousPath = currentPath.current;
      const nextPath = normalizePath(window.location.pathname);
      if (previousPath !== nextPath) {
        try {
          const nextPage = await loadPage(nextPath);
          if (request !== navigation) return;
          currentPath.current = nextPath;
          setPage(() => nextPage);
          setPath(nextPath);
        } catch {
          window.location.reload();
          return;
        }
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const target = targetForHash(window.location.hash);
          scrollToDestination(target ?? 0, previousPath !== nextPath || !target);
        });
      });
    };
    window.addEventListener("popstate", onNavigation);
    return () => {
      navigation++;
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", onNavigation);
    };
  }, []);

  let page;
  if (Page) page = <Page />;
  else if (path === "/cookie-policy") page = <CookiePolicyPage />;
  else if (routeForPath(path)) page = <PlaceholderPage title={screenTitleForPath(path)} />;
  else page = <NotFoundPage />;
  return <>{page}<PageMotion path={path} /><CookieConsent path={path} /><CustomCursor /></>;
}
