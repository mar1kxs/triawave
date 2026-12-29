import { setSmoothScrollPaused, subscribeToScrollUpdates } from "../../../lib/motion/smoothScroll";
import { SiteImage } from "../../ui/SiteImage";
import { SITE } from "../../../config/site";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SERVICES } from "../../../content/services";
import { AppLink } from "../../ui/AppLink";
import { MegaMenu } from "./MegaMenu";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const MOBILE_MENU_EXIT_MS = 220;

export function Header({ brand, servicesArrow = "/assets/header-arrow-down.svg" }: { brand?: ReactNode; servicesArrow?: string } = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobilePhase, setMobilePhase] = useState<"closed" | "opening" | "open" | "closing">("closed");
  const mobileOpen = mobilePhase === "opening" || mobilePhase === "open";
  const mobilePresent = mobilePhase !== "closed";
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [menuPinned, setMenuPinned] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);

  const closeMobileMenu = () => setMobilePhase(phase => phase === "closed" || phase === "closing" ? phase : "closing");

  useEffect(() => {
    if (mobilePhase === "opening") {
      let second = 0;
      const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setMobilePhase(phase => phase === "opening" ? "open" : phase)); });
      return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
    }
    if (mobilePhase === "closing") {
      const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : MOBILE_MENU_EXIT_MS;
      const timer = window.setTimeout(() => { setMobilePhase(phase => phase === "closing" ? "closed" : phase); setMobileServicesOpen(false); }, delay);
      return () => window.clearTimeout(timer);
    }
  }, [mobilePhase]);

  useEffect(() => {
    let previousScrollY = window.scrollY;
    let hidden = false;

    const revealHeader = () => {
      if (!hidden) return;
      hidden = false;
      setHeaderVisible(true);
    };

    const onScroll = () => {
      const currentScrollY = window.scrollY;
      if (mobilePresent) {
        revealHeader();
        previousScrollY = currentScrollY;
        return;
      }
      if (currentScrollY <= 8 || currentScrollY < previousScrollY) {
        revealHeader();
      } else if (!hidden && currentScrollY > previousScrollY + 4) {
        hidden = true;
        setHeaderVisible(false);
        setMenuOpen(false);
        setMenuPinned(false);
      }
      previousScrollY = currentScrollY;
    };
    const onPointerMove = (event: MouseEvent) => {
      if (event.clientY <= 20) revealHeader();
    };

    const unsubscribeScroll = subscribeToScrollUpdates(onScroll);
    window.addEventListener("mousemove", onPointerMove);
    return () => {
      unsubscribeScroll();
      window.removeEventListener("mousemove", onPointerMove);
    };
  }, [mobilePresent]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab" && mobileNavRef.current) {
        const header = headerRef.current;
        const focusable = Array.from(header?.querySelectorAll<HTMLElement>(".brand, .mobile-toggle, .mobile-nav-view[data-active='true'] a, .mobile-nav-view[data-active='true'] button") ?? [])
          .filter(element => !element.closest("[inert]") && element.getClientRects().length > 0);
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (first && last && ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last))) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus({ preventScroll: true });
        }
      }
      if (event.key === "Escape") {
        setMenuOpen(false);
        if (mobileNavRef.current) {
          setMobilePhase(phase => phase === "closed" ? phase : "closing");
          toggleRef.current?.focus({ preventScroll: true });
        }
        setMenuPinned(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const close = () => { setMenuOpen(false); setMobilePhase("closed"); setMobileServicesOpen(false); setMenuPinned(false); };
    const outside = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        setMenuOpen(false); setMenuPinned(false);
        setMobilePhase(phase => phase === "closed" ? phase : "closing");
      }
    };
    window.addEventListener("popstate", close);
    document.addEventListener("pointerdown", outside);
    return () => { window.removeEventListener("popstate", close); document.removeEventListener("pointerdown", outside); };
  }, []);

  useBrowserLayoutEffect(() => {
    if (!mobilePresent) return;
    const body = document.body;
    const root = document.documentElement;
    const scrollY = window.scrollY;
    const previous = { position: body.style.position, top: body.style.top, left: body.style.left,
      right: body.style.right, width: body.style.width, overflow: body.style.overflow,
      rootOverflow: root.style.overflow, scrollBehavior: root.style.scrollBehavior };
    setSmoothScrollPaused(true);
    Object.assign(body.style, { position: "fixed", top: `-${scrollY}px`, left: "0", right: "0", width: "100%", overflow: "hidden" });
    root.style.overflow = "hidden";
    setHeaderVisible(true);
    const desktop = window.matchMedia("(min-width: 901px)");
    const closeOnDesktop = () => { if (desktop.matches) { setMobilePhase("closed"); setMobileServicesOpen(false); } };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      Object.assign(body.style, { position: previous.position, top: previous.top, left: previous.left,
        right: previous.right, width: previous.width, overflow: previous.overflow });
      root.style.overflow = previous.rootOverflow;
      root.style.scrollBehavior = "auto";
      window.scrollTo(0, scrollY);
      root.style.scrollBehavior = previous.scrollBehavior;
      setSmoothScrollPaused(false);
    };
  }, [mobilePresent]);

  const toggleMobileMenu = () => {
    if (mobileOpen) closeMobileMenu();
    else {
      if (!mobilePresent) {
        setMobileServicesOpen(false);
        const header = headerRef.current;
        if (header) {
          const bounds = header.getBoundingClientRect();
          header.style.setProperty("--mobile-header-top", `${bounds.top}px`);
          header.style.setProperty("--mobile-header-height", `${bounds.height}px`);
        }
      }
      setMobilePhase(phase => phase === "closing" ? "open" : "opening");
    }
  };

  const showMobileServices = (show: boolean) => {
    setMobileServicesOpen(show);
    if (mobileNavRef.current) mobileNavRef.current.scrollTop = 0;
    requestAnimationFrame(() => mobileNavRef.current?.querySelector<HTMLElement>(show ? ".mobile-services-heading button" : ".mobile-nav-links button")?.focus({ preventScroll: true }));
  };

  return (
    <header ref={headerRef} className={headerVisible ? "site-header" : "site-header site-header-hidden"} onMouseLeave={() => { if (!menuPinned) setMenuOpen(false); }}>
      <AppLink href="/" className="brand" aria-label="Triawave home">
        {brand ?? <SiteImage src="/assets/logo.svg" alt="Triawave" width="209" height="40" />}
      </AppLink>
      <nav className="desktop-nav" aria-label="Main navigation">
        <AppLink href="/work">Work</AppLink>
        <button
          type="button"
          className={menuOpen ? "nav-services active" : "nav-services"}
          aria-expanded={menuOpen}
          aria-controls="services-menu"
          onMouseEnter={() => { if (window.matchMedia("(min-width: 901px) and (hover: hover) and (pointer: fine)").matches) setMenuOpen(true); }}
          onClick={() => { setMenuOpen(!menuPinned); setMenuPinned(!menuPinned); }}
        >
          Services <span aria-hidden="true"><SiteImage src={servicesArrow} alt="" width="12" height="12" /></span>
        </button>
        <AppLink href="/about">About</AppLink>
        <AppLink href={SITE.contactUrl}>Contact</AppLink>
      </nav>
      <AppLink href={SITE.contactUrl} className="button header-cta">Let’s talk</AppLink>
      <button ref={toggleRef} className="mobile-toggle" type="button" aria-expanded={mobileOpen} aria-controls="mobile-navigation" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={toggleMobileMenu}>
        <span className="burger-line" aria-hidden="true" /><span className="burger-line" aria-hidden="true" /><span className="burger-line" aria-hidden="true" />
      </button>
      {menuOpen && <MegaMenu close={() => { setMenuOpen(false); setMenuPinned(false); }} />}
      {mobilePresent && (
        <nav ref={mobileNavRef} id="mobile-navigation" data-lenis-prevent data-phase={mobilePhase} inert={mobilePhase !== "open"} aria-hidden={mobilePhase !== "open"} className={`mobile-nav${mobileServicesOpen ? " mobile-nav-services-open" : ""}`} aria-label="Mobile navigation">
          <div className="mobile-nav-view" data-active={!mobileServicesOpen} inert={mobileServicesOpen} aria-hidden={mobileServicesOpen}>
            <div className="mobile-nav-view-clip"><div className="mobile-nav-main">
              <p className="mobile-nav-eyebrow">Explore / Triawave</p>
              <div className="mobile-nav-links">
                <AppLink href="/work" onClick={closeMobileMenu}>Work</AppLink>
                <button type="button" aria-expanded={mobileServicesOpen} aria-controls="mobile-services-view" onClick={() => showMobileServices(true)}>Services <span className="mobile-services-chevron" aria-hidden="true">›</span></button>
                <AppLink href="/about" onClick={closeMobileMenu}>About</AppLink>
                <AppLink href={SITE.contactUrl} onClick={closeMobileMenu}>Contact</AppLink>
              </div>
              <div className="mobile-nav-footer">
                <AppLink className="mobile-nav-email" href={`mailto:${SITE.email}`} onClick={closeMobileMenu}>{SITE.email}</AppLink>
                <MobileMenuHelp close={closeMobileMenu} />
              </div>
            </div></div>
          </div>
          <div id="mobile-services-view" className="mobile-nav-view" data-active={mobileServicesOpen} inert={!mobileServicesOpen} aria-hidden={!mobileServicesOpen}>
            <div className="mobile-nav-view-clip"><div className="mobile-services-panel">
              <div className="mobile-services-heading">
                <button type="button" onClick={() => showMobileServices(false)}><span aria-hidden="true">‹</span> Menu</button>
                <h2>Services</h2>
              </div>
              <div className="mobile-services-list">
                {(["Design", "Development", "Support"] as const).map((group) => (
                  <section className="mobile-service-group" key={group}>
                    <h3>{group}</h3>
                    {SERVICES.filter((service) => service.group === group).map((service) => (
                      <AppLink href={service.path} onClick={closeMobileMenu} key={service.path}>
                        <span className="mobile-service-link-title">
                          {service.number === "01" ? "Website Design & Redesign" : service.number === "02" ? "UI/UX Design" : service.title}
                        </span>
                        <span aria-hidden="true"><SiteImage src="/assets/mobile-service-arrow.svg" alt="" width="16" height="15" /></span>
                      </AppLink>
                    ))}
                  </section>
                ))}
              </div>
              <div className="mobile-nav-footer"><MobileMenuHelp close={closeMobileMenu} /></div>
            </div></div>
          </div>
        </nav>
      )}
    </header>
  );
}

function MobileMenuHelp({ close }: { close: () => void }) {
  return (
    <div className="mobile-menu-help">
      <h3>Need a hand choosing?</h3>
      <p>Tell us what you need your website to do. We’ll help you choose the right approach.</p>
      <AppLink href={SITE.contactUrl} className="button" onClick={close}>Discuss your project</AppLink>
    </div>
  );
}
