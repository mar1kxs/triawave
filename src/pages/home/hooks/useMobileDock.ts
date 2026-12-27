import { useEffect, type RefObject } from "react";

/** Shows the phone CTA dock once the hero has scrolled away, and hides it near the closing CTA and footer. */
export function useMobileDock(pageRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const page = pageRef.current;
    const dock = page?.querySelector<HTMLElement>(".hm-dock");
    if (!page || !dock) return;
    const blockers = [page.querySelector(".home-hero"), page.querySelector(".inner-cta"), document.querySelector(".site-footer, footer")]
      .filter((element): element is Element => Boolean(element));
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? onScreen.add(entry.target) : onScreen.delete(entry.target)));
      dock.classList.toggle("is-visible", onScreen.size === 0);
    }, { threshold: 0 });
    blockers.forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      dock.classList.remove("is-visible");
    };
  }, [pageRef]);
}
