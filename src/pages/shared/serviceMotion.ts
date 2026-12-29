import {
  IN_OUT, QUART, clamp, createMotionKit, ctaMotion, prepareHeaderIntro, progressBar, whenIntroReady,
} from "../../lib/motion/kit";
import type { Illustration } from "../../lib/motion/illustration";
import { inlineDesigner } from "../wix/motion/designerMotion";
import { findHeroArtwork } from "./heroArtwork";
import "../../lib/motion/illustration.css";

/**
 * Choreography shared by every service page, in the Home style: a live hero
 * illustration, decoding labels, masked headings, framed project reveals with
 * parallax, and the shared CTA cubes. The Webflow Designer is wired here; the
 * other illustrations come from heroArtwork.ts.
 */
export function startServiceMotion(root: HTMLElement, desktop: boolean) {
  const html = document.documentElement;
  const isWebflow = root.matches(".webflow-page") && desktop;
  const kit = createMotionKit(root);
  const { prepare, run, fadeUp, all, unit, lines, playAll, scramble, setStyle } = kit;
  html.classList.add("service-motion-on");
  if (isWebflow) html.classList.add("wf-on", "wf-pending");

  /* ------------------------------------------------------------------ hero */
  const hero = root.querySelector<HTMLElement>(".math-grid");
  const intro: Array<[Animation | null, number]> = [];
  prepareHeaderIntro(kit).forEach((animation) => intro.push([animation, 0]));

  const breadcrumb = hero?.querySelector(".strategy-breadcrumb") ?? null;
  intro.push([prepare(breadcrumb, [
    { clipPath: "inset(0 100% 0 0)" },
    { clipPath: "inset(0 0% 0 0)" },
  ], { duration: 1200, easing: IN_OUT }), 150]);

  const h1 = hero?.querySelector("h1");
  // Grab the accent before the heading is split into line masks.
  const accent = h1?.querySelector("span") ?? null;
  if (h1) {
    kit.addClass(accent, "wf-underline");
    lines(h1, 1400).forEach((line, index) => intro.push([line, 250 + index * 120]));
  }
  intro.push([fadeUp(hero?.querySelector(".service-hero-copy p, .strategy-hero-copy p"), 24, 1100), 700]);
  intro.push([prepare(hero?.querySelector(".service-hero-copy .button, .strategy-hero-copy .button"), [
    { opacity: 0, transform: "translateY(24px)" },
    { opacity: 1, transform: "translateY(0)" },
  ], { duration: 1000 }), 860]);

  const artwork = hero?.querySelector<HTMLElement>(".service-hero-layout > :not(.service-hero-text), .strategy-signature, .uiux-hero-cubes") ?? null;
  const editor = isWebflow ? hero?.querySelector<HTMLElement>(".webflow-editor") ?? null : null;
  const live = isWebflow ? null : findHeroArtwork(hero ?? null, desktop);
  const artworkEntrance = () => prepare(artwork, [
    { opacity: 0, transform: "translateY(24px) scale(0.97)" },
    { opacity: 1, transform: "translateY(0) scale(1)" },
  ], { duration: 1300 });
  if (artwork && !isWebflow && !live) intro.push([artworkEntrance(), 350]);
  const tags = editor ? all(".wix-editor-tags span", editor) : [];
  tags.forEach((tag, index) => intro.push([prepare(tag, [
    { opacity: 0, transform: "translateY(14px)" },
    { opacity: 1, transform: "translateY(0)" },
  ], { duration: 800 }), 2300 + index * 120]));

  let designerTick: ((now: number, visible: boolean) => void) | null = null;
  const designerReady = editor
    ? inlineDesigner(kit, editor).then((result) => {
      if (kit.isDisposed()) return;
      if (result) {
        result.steps.forEach(([animation, delay]) => intro.push([animation, 350 + delay]));
        designerTick = result.tick;
      } else {
        intro.push([prepare(editor, [
          { opacity: 0, transform: "translateY(36px) scale(0.965)" },
          { opacity: 1, transform: "translateY(0) scale(1)" },
        ], { duration: 1300 }), 350]);
      }
    })
    : Promise.resolve();

  // The other live illustrations load beside the text intro, never in front of it.
  let illustration: Illustration | null = null;
  let artworkStarted = 0;
  if (live) html.classList.add("art-pending");
  const liveReady = live ? live.start(kit) : null;
  const startArtwork = () => void liveReady?.then((result) => {
    if (kit.isDisposed() || !live) return;
    const steps = result?.steps ?? [[artworkEntrance(), 0] as [Animation | null, number]];
    const captions = result && live.detailed ? all(':scope > [class$="-tags"] > span', live.host) : [];
    captions.forEach((caption, index) => steps.push([prepare(caption, [
      { opacity: 0, transform: "translateY(14px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 800 }), 2300 + index * 120]));
    const begin = () => {
      if (kit.isDisposed()) return;
      const lead = Math.max(0, 350 - (performance.now() - introStarted));
      steps.forEach(([animation, delay]) => run(animation, lead + delay));
      illustration = result;
      artworkStarted = performance.now() + lead;
    };
    // Stacked layouts put the drawing below the fold: hold its first frame until it is seen.
    if (live.host.getBoundingClientRect().top < window.innerHeight * 0.85) begin();
    else {
      const seen = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        seen.disconnect();
        begin();
      }, { threshold: 0.2 });
      seen.observe(live.host);
      kit.addCleanup(() => seen.disconnect());
    }
    // Every first frame is in place, so the hold can lift.
    html.classList.remove("art-pending");
  });
  if (live) {
    kit.watch(live.host);
    kit.onTick((now) => {
      if (illustration && now >= artworkStarted) illustration.tick(now - artworkStarted, kit.visible.has(live.host));
    });
  }

  let underlineTimer = 0;
  void designerReady.then(() => {
    if (kit.isDisposed()) return;
    whenIntroReady(kit, () => {
      // Paused first frames are in place, so the pre-paint hold can lift.
      html.classList.remove("wf-pending");
      intro.forEach(([animation, delay]) => run(animation, delay));
      if (breadcrumb) Array.from(breadcrumb.children).forEach((span, index) => scramble(span, { duration: 900, delay: 300 + index * 250 }));
      underlineTimer = window.setTimeout(() => kit.addClass(accent, "wf-underline-in"), 900);
      introStarted = performance.now();
      startArtwork();
    });
  });
  kit.addCleanup(() => window.clearTimeout(underlineTimer));
  let introStarted = 0;

  if (editor) {
    kit.watch(editor);
    if (hero) kit.watch(hero);
    kit.onTick((now) => {
      if (!designerTick || !introStarted || now - introStarted < 3400) return;
      designerTick(now, kit.visible.has(editor));
    });
  }

  // Hero copy drifts away as the page scrolls; detailed artwork floats on mouse.
  const floating = editor ?? (live?.detailed ? live.host : null);
  if (live && floating) {
    kit.watch(hero ?? null);
    kit.setStyle(floating, "will-change", "transform");
  }
  const heroText = hero?.querySelector<HTMLElement>(".service-hero-text, .strategy-hero-copy") ?? null;
  let heroHeight = 1;
  if (desktop) {
    kit.onMeasure(() => { heroHeight = hero?.offsetHeight ?? window.innerHeight; });
    kit.onScroll((y) => {
      if (!heroText) return;
      const p = clamp(y / heroHeight);
      setStyle(heroText, "translate", `0 ${(p * heroHeight * 0.18).toFixed(1)}px`);
      setStyle(heroText, "opacity", (1 - p * 0.8).toFixed(3));
    });
  }
  if (desktop) kit.onTick((_, y) => {
    if (!floating || !hero || !kit.visible.has(hero)) return;
    const rx = (-kit.pointer.sy * 3).toFixed(2);
    const ry = (kit.pointer.sx * 4).toFixed(2);
    setStyle(floating, "transform", `perspective(1400px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(${(-y * 0.06).toFixed(1)}px)`);
  });

  /* -------------------------------------------------------------- projects */
  const projects = root.querySelector<HTMLElement>(".strategy-projects");
  const projectsHeading = projects?.querySelector<HTMLElement>(".strategy-projects-heading") ?? null;
  if (projectsHeading) {
    const title = projectsHeading.querySelector("h2");
    const chars = title ? kit.splitChars(title) : [];
    const rises = chars.map((char) => prepare(char, [
      { opacity: 0, transform: "translateY(60%) rotate(6deg)", filter: "blur(8px)" },
      { opacity: 1, transform: "translateY(0) rotate(0deg)", filter: "blur(0px)" },
    ], { duration: 1200 }));
    const spans = Array.from(projectsHeading.querySelectorAll(":scope > span"));
    const spanFades = spans.map((span) => prepare(span, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: QUART }));
    unit(projectsHeading, () => {
      playAll(rises, 100, 55);
      spanFades.forEach((fade) => run(fade, 0));
      spans.forEach((span, index) => scramble(span, { duration: 850, delay: 150 + index * 260 }));
    });
  }

  const cards = projects ? all(".service-project-card", projects) : [];
  cards.forEach((card, index) => {
    const images = all(":scope > img", card);
    const parts: Array<[Animation | null, number]> = [
      [prepare(card, [
        { clipPath: "inset(10% 12% 10% 12%)" },
        { clipPath: "inset(0% 0% 0% 0%)" },
      ], { duration: 1600 }), 0],
      ...images.map((image): [Animation | null, number] => [prepare(image, [{ scale: "1.35" }, { scale: "1" }], { duration: 1900 }), 0]),
      [prepare(card.querySelector(".service-project-card-label"), [
        { opacity: 0, transform: "translateY(30px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 1100 }), 450],
      ...all(".service-project-card-tags span", card).map((tag, tagIndex): [Animation | null, number] => [prepare(tag, [
        { opacity: 0, transform: "translateY(16px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 900 }), 650 + tagIndex * 90]),
    ];
    unit(card, () => parts.forEach(([animation, delay]) => run(animation, delay)));
    void index;
  });

  // Columns travel at different speeds; the sticky title recedes behind them.
  const cardGeometry = cards.map((card, index) => ({ card, index, top: 0, height: 0 }));
  let projectsTop = 0;
  let projectsHeight = 1;
  kit.onMeasure(() => {
    cardGeometry.forEach((item) => {
      item.card.style.removeProperty("translate");
      item.top = kit.docTop(item.card);
      item.height = item.card.offsetHeight;
    });
    if (projects) {
      projectsTop = kit.docTop(projects);
      projectsHeight = projects.offsetHeight;
    }
  });
  kit.onScroll((y) => {
    const viewport = window.innerHeight;
    if (desktop) cardGeometry.forEach(({ card, index, top, height }) => {
      const t = clamp((y + viewport - top) / (viewport + height));
      const depth = index % 2 ? -70 : 40;
      setStyle(card, "translate", `0 ${((t - 0.5) * depth).toFixed(1)}px`);
    });
    if (projectsHeading) {
      const p = clamp((y - projectsTop) / Math.max(1, projectsHeight - viewport));
      setStyle(projectsHeading, "scale", (1 - p * 0.08).toFixed(4));
      setStyle(projectsHeading, "opacity", (1 - p * 0.55).toFixed(3));
    }
  });

  /* -------------------------------------------------------- section labels */
  all(".inner-section-label").forEach((element) => kit.label(element));

  /* ------------------------------------------------------- section headings */
  all(".strategy-start h2, .strategy-deliverables-heading h2, .service-process-grid > h2, .strategy-faq h2").forEach((heading) => {
    const list = lines(heading);
    unit(heading, () => playAll(list));
  });
  all(".strategy-start-copy p, .strategy-scope").forEach((paragraph) => {
    if (!paragraph.textContent?.trim()) return;
    const animation = fadeUp(paragraph);
    unit(paragraph, () => run(animation, 250));
  });

  /* -------------------------------------------------------------- audience */
  const audiences = root.querySelector(".strategy-audiences");
  if (audiences) {
    const rule = prepare(audiences, [
      { clipPath: "inset(0 100% 0 0)" },
      { clipPath: "inset(0 0% 0 0)" },
    ], { duration: 1400, easing: IN_OUT });
    const items = all("article", audiences).map((article, index) => ({
      article,
      rise: prepare(article, [
        { opacity: 0, transform: "translateY(46px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 1200 }),
      index,
    }));
    unit(audiences, () => {
      run(rule, 0);
      items.forEach(({ article, rise, index }) => {
        run(rise, 200 + index * 130);
        scramble(article.querySelector(".strategy-number"), { duration: 700, delay: 350 + index * 130 });
      });
    });
  }

  /* ---------------------------------------------------------- deliverables */
  // The sticky stack keeps its own scroll motion; only the inner copy enters.
  all(".strategy-deliverable").forEach((card) => {
    const parts: Array<[Animation | null, number]> = [
      [prepare(card.querySelector(".strategy-deliverable-label"), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: QUART }), 0],
      [prepare(card.querySelector("h3"), [
        { opacity: 0, transform: "translateY(36px)", filter: "blur(6px)" },
        { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
      ], { duration: 1200 }), 120],
      ...all(".strategy-deliverable-copy > p", card).map((paragraph, index): [Animation | null, number] => [fadeUp(paragraph, 20, 1000), 260 + index * 110]),
    ];
    unit(card, () => {
      parts.forEach(([animation, delay]) => run(animation, delay));
      scramble(card.querySelector(".strategy-deliverable-label"), { duration: 800, delay: 60 });
    });
  });

  /* --------------------------------------------------------------- process */
  const steps = root.querySelector<HTMLElement>(".service-process-steps");
  if (steps) {
    const items = all("article", steps).map((article) => ({
      article,
      rise: prepare(article, [
        { opacity: 0, transform: "translateY(40px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 1100 }),
    }));
    items.forEach(({ article, rise }) => unit(article, () => {
      run(rise, 0);
      scramble(article.querySelector(".service-process-number"), { duration: 700, delay: 200 });
    }));
  }

  /* ------------------------------------------------------------------- FAQ */
  all(".strategy-faq-item").forEach((item, index) => {
    const wipe = prepare(item, [
      { clipPath: "inset(0 100% 0 0)", opacity: 0.4 },
      { clipPath: "inset(0 0% 0 0)", opacity: 1 },
    ], { duration: 1100, easing: IN_OUT });
    const text = prepare(item.querySelector(".strategy-faq-trigger"), [
      { transform: "translateX(-36px)" },
      { transform: "translateX(0)" },
    ], { duration: 1400 });
    unit(item, () => {
      run(wipe, (index % 3) * 60);
      run(text, 120 + (index % 3) * 60);
    });
  });

  /* ------------------------------------------------------------------- CTA */
  ctaMotion(kit, root.querySelector<HTMLElement>(".inner-cta"));
  progressBar(kit);

  kit.start();

  return () => {
    kit.dispose();
    html.classList.remove("service-motion-on", "wf-on", "wf-pending", "art-pending");
  };
}
