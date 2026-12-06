import { useEffect, useRef, useState } from "react";
import AboutPage from "../pages/about/AboutPage";
import HomePage from "../pages/home/HomePage";
import WorkPage from "../pages/work/WorkPage";
import StrategyPage from "../pages/strategy/StrategyPage";
import WixPage, { WebflowPage } from "../pages/wix/WixPage";
import UiUxPage from "../pages/uiux/UiUxPage";
import CustomWebDevelopmentPage from "../pages/custom/CustomWebDevelopmentPage";
import EcommerceDevelopmentPage from "../pages/commerce/EcommerceDevelopmentPage";
import LandingPage from "../pages/landing/LandingPage";
import WebsiteSupportPage from "../pages/support/WebsiteSupportPage";
import { PlaceholderPage } from "../pages/placeholder/PlaceholderPage";
import PrivacyPage from "../pages/privacy/PrivacyPage";
import NotFoundPage from "../pages/not-found/NotFoundPage";
import { normalizePath, routeForPath, screenTitleForPath } from "../config/routes";
import { applySeo } from "./seo";
import { usePageMotion } from "../lib/motion/usePageMotion";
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

export default function App({ initialPath }: { initialPath?: string }) {
  const [path, setPath] = useState(() => normalizePath(
    initialPath ?? (typeof window === "undefined" ? "/" : window.location.pathname),
  ));
  const currentPath = useRef(path);
  currentPath.current = path;
  usePageMotion(path);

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
    const onNavigation = () => {
      const previousPath = currentPath.current;
      const nextPath = normalizePath(window.location.pathname);
      currentPath.current = nextPath;
      setPath(nextPath);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => requestAnimationFrame(() => {
        const target = targetForHash(window.location.hash);
        scrollToDestination(target ?? 0, previousPath !== nextPath || !target);
      }));
    };
    window.addEventListener("popstate", onNavigation);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", onNavigation);
    };
  }, []);

  let page;
  if (path === "/") page = <HomePage />;
  else if (path === "/about") page = <AboutPage />;
  else if (path === "/work") page = <WorkPage />;
  else if (path === "/privacy-policy") page = <PrivacyPage />;
  else if (path === "/cookie-policy") page = <CookiePolicyPage />;
  else if (path === "/services/website-strategy") page = <StrategyPage />;
  else if (path === "/services/wix-studio-development") page = <WixPage />;
  else if (path === "/services/webflow-development") page = <WebflowPage />;
  else if (path === "/services/ui-ux-web-design") page = <UiUxPage />;
  else if (path === "/services/custom-web-development") page = <CustomWebDevelopmentPage />;
  else if (path === "/services/e-commerce-development") page = <EcommerceDevelopmentPage />;
  else if (path === "/services/landing-page-design-development") page = <LandingPage />;
  else if (path === "/services/website-support-optimization") page = <WebsiteSupportPage />;
  else if (routeForPath(path)) page = <PlaceholderPage title={screenTitleForPath(path)} />;
  else page = <NotFoundPage />;
  return <>{page}<CookieConsent path={path} /><CustomCursor /></>;
}
