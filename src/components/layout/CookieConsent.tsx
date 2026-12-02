import { useEffect, useRef, useState } from "react";
import "./cookie-consent.css";

const STORAGE_KEY = "triawave-cookie-consent";
const CONSENT_VERSION = 1;
const MEASUREMENT_ID = "G-L9308H9475";

type Consent = { version: number; necessary: true; analytics: boolean; decidedAt: string };
type Gtag = (...args: unknown[]) => void;
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag; [key: `ga-disable-${string}`]: boolean | undefined } }

function readConsent(): Consent | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Consent> | null;
    if (!value || value.version !== CONSENT_VERSION || typeof value.analytics !== "boolean") return null;
    return { version: CONSENT_VERSION, necessary: true, analytics: value.analytics, decidedAt: value.decidedAt ?? "" };
  } catch { return null; }
}

function saveConsent(analytics: boolean): Consent {
  const consent: Consent = { version: CONSENT_VERSION, necessary: true, analytics, decidedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
  return consent;
}

function removeAnalyticsCookies() {
  const names = document.cookie.split(";").map((cookie) => cookie.trim().split("=")[0]).filter((name) => /^_ga(?:_|$)/.test(name));
  const domains = [window.location.hostname, `.${window.location.hostname}`];
  for (const name of names) {
    document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}; SameSite=Lax`;
  }
}

export default function CookieConsent({ path }: { path: string }) {
  const [consent, setConsent] = useState<Consent | null>(() => typeof window === "undefined" ? null : readConsent());
  const [bannerOpen, setBannerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [analyticsDraft, setAnalyticsDraft] = useState(false);
  const lastPageView = useRef("");
  const lastConsentUpdate = useRef<boolean | null>(null);
  const consentedOnPageLoad = useRef(consent?.analytics === true);

  useEffect(() => {
    setBannerOpen(!readConsent());
    const openSettings = () => { setAnalyticsDraft(readConsent()?.analytics ?? false); setModalOpen(true); };
    window.addEventListener("triawave:cookie-settings", openSettings);
    return () => window.removeEventListener("triawave:cookie-settings", openSettings);
  }, []);

  useEffect(() => {
    if (!consent?.analytics) {
      window[`ga-disable-${MEASUREMENT_ID}`] = true;
      if (window.gtag && lastConsentUpdate.current !== false) {
        window.gtag("consent", "update", { analytics_storage: "denied" });
        lastConsentUpdate.current = false;
      }
      document.getElementById("triawave-ga4")?.remove();
      removeAnalyticsCookies();
      return;
    }

    window[`ga-disable-${MEASUREMENT_ID}`] = false;
    window.dataLayer = window.dataLayer ?? [];
    window.gtag = window.gtag ?? function gtag() { window.dataLayer!.push(arguments); };
    const gtag = window.gtag;

    if (lastConsentUpdate.current !== true) {
      gtag("consent", "update", { analytics_storage: "granted" });
      lastConsentUpdate.current = true;
    }

    const configured = window.dataLayer.some((entry) => {
      const command = Array.isArray(entry)
        ? entry
        : Object.prototype.toString.call(entry) === "[object Arguments]"
          ? Array.from(entry as IArguments)
          : null;
      return command?.[0] === "config" && command[1] === MEASUREMENT_ID;
    });
    if (!configured) {
      gtag("js", new Date());
      gtag("config", MEASUREMENT_ID, { send_page_view: false });
    }

    const loadingScript = !document.getElementById("triawave-ga4");
    if (loadingScript) {
      const script = document.createElement("script");
      script.id = "triawave-ga4";
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
      document.head.appendChild(script);
    }

    const pageViewKey = `${consent.decidedAt}:${path}:${window.location.search}:${window.location.hash}`;
    if (lastPageView.current !== pageViewKey) {
      const firstPageViewOnDocument = lastPageView.current === "";
      lastPageView.current = pageViewKey;
      // Granting consent in the current document produces the loader's first view.
      // On a fresh load with saved consent, send the initial view explicitly.
      if (!loadingScript || (consentedOnPageLoad.current && firstPageViewOnDocument)) {
        gtag("event", "page_view", { page_path: path, page_location: window.location.href, page_title: document.title });
      }
    }
  }, [consent?.analytics, path]);

  const choose = (analytics: boolean) => {
    const next = saveConsent(analytics);
    setConsent(next);
    setBannerOpen(false);
    setModalOpen(false);
  };

  return <>
    {bannerOpen && <aside className="cookie-banner" aria-label="Cookie notice">
      <p>We use cookies to understand how you interact with our website. Read our <a href="/cookie-policy">Cookie Policy</a> and <a href="/privacy-policy">Privacy Policy</a>.</p>
      <div className="cookie-banner-actions">
        <button className="cookie-button cookie-button--quiet" onClick={() => choose(false)}>Reject Optional Cookies</button>
        <button className="cookie-button cookie-button--quiet" onClick={() => { setAnalyticsDraft(false); setModalOpen(true); }}>Settings</button>
        <button className="cookie-button cookie-button--primary" onClick={() => choose(true)}>Accept All</button>
      </div>
    </aside>}
    {modalOpen && <div className="cookie-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
      <section className="cookie-modal" role="dialog" aria-modal="true" aria-labelledby="cookie-title" aria-describedby="cookie-description">
        <button className="cookie-modal-close" aria-label="Close cookie settings" onClick={() => setModalOpen(false)}>×</button>
        <header><h2 id="cookie-title">Cookie Preferences</h2><p id="cookie-description">Choose which cookies Triawave may use. You can change your choice at any time.</p></header>
        <div className="cookie-category"><div><h3>Strictly Necessary Cookies</h3><p>Required for the website to work and always enabled.</p></div><span className="cookie-always-on">Always on</span></div>
        <div className="cookie-category"><div><h3>Analytics Cookies</h3><p>Help us understand website traffic and improve your experience. Google Analytics loads only when enabled.</p></div><label className="cookie-switch"><input type="checkbox" checked={analyticsDraft} onChange={(event) => setAnalyticsDraft(event.target.checked)} aria-label="Enable analytics cookies" /><span /></label></div>
        <footer><button className="cookie-button cookie-button--primary" onClick={() => choose(analyticsDraft)}>Save Preferences</button></footer>
      </section>
    </div>}
  </>;
}

export function openCookieSettings() { window.dispatchEvent(new Event("triawave:cookie-settings")); }
