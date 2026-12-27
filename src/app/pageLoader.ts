import type { ComponentType } from "react";
import { normalizePath } from "../config/routes";

const pages: Record<string, { source: string; load: () => Promise<ComponentType> }> = {
  "/": { source: "src/pages/home/HomePage.tsx", load: () => import("../pages/home/HomePage").then(module => module.default) },
  "/about": { source: "src/pages/about/AboutPage.tsx", load: () => import("../pages/about/AboutPage").then(module => module.default) },
  "/work": { source: "src/pages/work/WorkPage.tsx", load: () => import("../pages/work/WorkPage").then(module => module.default) },
  "/privacy-policy": { source: "src/pages/privacy/PrivacyPage.tsx", load: () => import("../pages/privacy/PrivacyPage").then(module => module.default) },
  "/services/website-strategy": { source: "src/pages/strategy/StrategyPage.tsx", load: () => import("../pages/strategy/StrategyPage").then(module => module.default) },
  "/services/wix-studio-development": { source: "src/pages/wix/WixPage.tsx", load: () => import("../pages/wix/WixPage").then(module => module.default) },
  "/services/webflow-development": { source: "src/pages/wix/WixPage.tsx", load: () => import("../pages/wix/WixPage").then(module => module.WebflowPage) },
  "/services/ui-ux-web-design": { source: "src/pages/uiux/UiUxPage.tsx", load: () => import("../pages/uiux/UiUxPage").then(module => module.default) },
  "/services/custom-web-development": { source: "src/pages/custom/CustomWebDevelopmentPage.tsx", load: () => import("../pages/custom/CustomWebDevelopmentPage").then(module => module.default) },
  "/services/e-commerce-development": { source: "src/pages/commerce/EcommerceDevelopmentPage.tsx", load: () => import("../pages/commerce/EcommerceDevelopmentPage").then(module => module.default) },
  "/services/landing-page-design-development": { source: "src/pages/landing/LandingPage.tsx", load: () => import("../pages/landing/LandingPage").then(module => module.default) },
  "/services/website-support-optimization": { source: "src/pages/support/WebsiteSupportPage.tsx", load: () => import("../pages/support/WebsiteSupportPage").then(module => module.default) },
};

export async function loadPage(path: string): Promise<ComponentType | null> {
  return pages[normalizePath(path)]?.load() ?? null;
}

export function pageEntryForPath(path: string) {
  return pages[normalizePath(path)]?.source;
}
