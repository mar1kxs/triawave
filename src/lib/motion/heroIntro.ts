export const PRELOADER_OPEN_EVENT = "tw:preloader-open";
export const PRELOADER_SEEN_KEY = "twpSeen-v3";

/** Focus the hero as the preloader opens, or immediately on a return visit. */
export function animateHeroIntro(root: HTMLElement) {
  const heading = root.querySelector<HTMLElement>(".home-hero h1, .service-hero h1");
  if (!heading || window.location.hash) return () => {};
  const animations: Animation[] = [];
  const play = () => {
    if (heading.getBoundingClientRect().top >= window.innerHeight || heading.contains(document.activeElement)) return;
    const lines = Array.from(heading.querySelectorAll<HTMLElement>(".motion-line-inner"));
    (lines.length ? lines : [heading]).forEach((line, index) => {
      animations.push(line.animate([
        { opacity: 0, transform: "translateY(22px)" },
        { opacity: 0.88, transform: "translateY(2px)", offset: 0.65 },
        { opacity: 1, transform: "translateY(0)" },
      ], {
        duration: 900, delay: 150 + index * 100,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards",
      }));
    });
    const artwork = root.querySelector<HTMLElement>(".home-hero .hero-art > img");
    if (artwork) animations.push(artwork.animate([
      { opacity: 0, scale: "1.045" },
      { opacity: 0.9, scale: "1.005", offset: 0.7 },
      { opacity: 1, scale: "1" },
    ], { duration: 1100, delay: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }));
  };
  let seen = false;
  try { seen = !!window.sessionStorage.getItem(PRELOADER_SEEN_KEY); } catch { /* Wait for the opening event. */ }
  const always = (window as Window & { TW_PRELOADER_ALWAYS?: boolean }).TW_PRELOADER_ALWAYS;
  if (seen && !always) play();
  else window.addEventListener(PRELOADER_OPEN_EVENT, play, { once: true });
  return () => {
    window.removeEventListener(PRELOADER_OPEN_EVENT, play);
    animations.forEach((animation) => animation.cancel());
  };
}
