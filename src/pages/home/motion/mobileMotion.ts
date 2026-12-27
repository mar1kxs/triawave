import type { PreparedMotion } from "../../../lib/motion/deferred";
import {
  IN_OUT, QUART, SPRING, clamp, createMotionKit, ctaMotion, prepareHeaderIntro, whenIntroReady,
} from "../../../lib/motion/homeLegacyKit";
import { positionHeroLines, resetHeroLines } from "./heroLines";

/**
 * Phone and tablet choreography for Home (≤ 900px).
 * Same language as desktop (decoding labels, masked lines, drawn cubes) but
 * touch-first: no blur, no pointer effects, lighter scroll work, and the
 * work rail reacts to horizontal swipes.
 */
export function startMobileMotion(root: HTMLElement) {
  const html = document.documentElement;
  const kit = createMotionKit(root);
  const { prepare, run, fadeUp, all, unit, lines, playAll, scramble, setStyle, addClass } = kit;
  html.classList.add("hm-m");

  /* ------------------------------------------------------------------ hero */
  const hero = root.querySelector<HTMLElement>(".home-hero");
  const intro: Array<[PreparedMotion | null, number]> = [];
  prepareHeaderIntro(kit).forEach((animation) => intro.push([animation, 0]));

  if (hero) {
    const height = hero.offsetHeight || window.innerHeight;
    intro.push([prepare(hero.querySelector(".hm-hero-scan"), [
      { opacity: 0, transform: "translateY(0px)" },
      { opacity: 1, offset: 0.12 },
      { opacity: 0.9, offset: 0.8 },
      { opacity: 0, transform: `translateY(${height}px)` },
    ], { duration: 1500, easing: IN_OUT }), 60]);
    intro.push([prepare(hero.querySelector(".eyebrow"), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: QUART }), 120]);
    const h1 = hero.querySelector("h1");
    if (h1) lines(h1, 1200).forEach((line, index) => intro.push([line, 200 + index * 100]));
    intro.push([fadeUp(hero.querySelector(".hero-copy > p"), 20, 1000, 0), 560]);
    all(".hero-actions > *", hero).forEach((action, index) => intro.push([prepare(action, [
      { opacity: 0, transform: "translateY(22px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 900 }), 700 + index * 100]));
    intro.push([prepare(hero.querySelector(".hero-meta"), [
      { clipPath: "inset(0 100% 0 0)" },
      { clipPath: "inset(0 0% 0 0)" },
    ], { duration: 1300, easing: IN_OUT }), 820]);

    const svg = hero.querySelector<SVGSVGElement>(".hero-art-svg");
    if (svg) {
      all<SVGPathElement>(".ha-line", svg).forEach((line, index) => intro.push([prepare(line, [
        { strokeDasharray: "1", strokeDashoffset: "1" },
        { strokeDasharray: "1", strokeDashoffset: "0" },
      ], { duration: 1100, easing: IN_OUT }), 700 + index * 150]));
      all<SVGGElement>(".ha-cube-in", svg).forEach((cube, index) => {
        const start = 250 + index * 160;
        intro.push([prepare(cube, [
          { opacity: 0, transform: "translateY(-50px) scale(0.55) rotate(-8deg)" },
          { opacity: 1, transform: "translateY(0) scale(1) rotate(0deg)" },
        ], { duration: 1200, easing: SPRING }), start]);
        intro.push([prepare(cube.querySelector(".ha-edge"), [
          { strokeDasharray: "1", strokeDashoffset: "1", strokeOpacity: "0.9" },
          { strokeDasharray: "1", strokeDashoffset: "0", strokeOpacity: "0.28" },
        ], { duration: 900, easing: IN_OUT }), start]);
        intro.push([prepare(cube.querySelector(".ha-faces"), [{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: QUART }), start + 460]);
      });
      const groups = all<SVGGElement>(".ha-cube", svg);
      const links = all<SVGPathElement>(".ha-line", svg);
      const depth = [
        { float: 8, speed: .0007, phase: 0, scroll: .12 },
        { float: 11, speed: .00056, phase: 2.1, scroll: .26 },
        { float: 6, speed: .0008, phase: 4.2, scroll: .4 },
      ];
      kit.watch(hero);
      kit.onTick((now, y) => {
        if (!kit.visible.has(hero)) return;
        const offsets = groups.map((group, index) => {
          const d = depth[index] ?? depth[0];
          const x = Math.cos(now * d.speed * .7 + d.phase) * d.float * .4;
          const yOffset = Math.sin(now * d.speed + d.phase) * d.float - y * d.scroll;
          setStyle(group, "transform", `translate(${x.toFixed(2)}px,${yOffset.toFixed(2)}px)`);
          return [x, yOffset];
        });
        positionHeroLines(links, offsets);
      });
      kit.addCleanup(() => resetHeroLines(links));

    }

    intro.forEach(([animation]) => animation?.hold());
    kit.addCleanup(() => intro.forEach(([animation]) => animation?.release()));
    whenIntroReady(kit, () => {
      html.classList.remove("hm-pending");
      intro.forEach(([animation, delay]) => run(animation, delay));
      scramble(hero.querySelector(".eyebrow"), { duration: 1000, delay: 150 });
    });

  } else {
    html.classList.remove("hm-pending");
  }

  /* ------------------------------------------------------- process strip */
  // The CSS marquee keeps running; scrolling adds a little lean.
  const strip = root.querySelector<HTMLElement>(".process-strip");
  const stripLabel = strip?.querySelector<HTMLElement>(".process-strip-label") ?? null;
  if (strip && stripLabel) {
    const enter = prepare(stripLabel, [
      { opacity: 0, transform: "translateX(40px)" },
      { opacity: 1, transform: "translateX(0)" },
    ], { duration: 1100 });
    unit(strip, () => run(enter, 0));
    kit.watch(strip);
    let lastY = window.scrollY;
    let lean = 0;
    kit.onTick((_, y) => {
      const delta = y - lastY;
      lastY = y;
      lean += (clamp(delta * .35, -8, 8) - lean) * .14;
      if (kit.visible.has(strip) && enter?.playState !== "running" && enter?.playState !== "paused") {
        setStyle(stripLabel, "transform", `skewX(${(-lean).toFixed(2)}deg)`);
      }
    });
  }

  /* -------------------------------------------------------- section labels */
  all(".section-head").forEach((head) => kit.label(head));

  /* --------------------------------------------------------------- headings */
  all("h2").forEach((heading) => {
    if (heading.closest(".inner-cta")) return;
    const list = lines(heading, 1100);
    unit(heading, () => playAll(list, 0, 90));
  });
  all(".work-intro p, .process-intro p").forEach((paragraph) => {
    const animation = fadeUp(paragraph, 18, 900, 0);
    unit(paragraph, () => run(animation, 200));
  });

  const grid = root.querySelector<HTMLElement>(".work-grid");
  const cards = grid ? all<HTMLElement>(".work-card", grid) : [];
  const phone = window.matchMedia("(max-width: 700px)").matches;
  if (grid && cards.length && phone) {
    const entries = cards.map(card => prepare(card, [
      { opacity: 0, transform: "translateX(70px)" },
      { opacity: 1, transform: "translateX(0)" },
    ], { duration: 1100 }));
    const images = cards.map(card => prepare(card.querySelector(".work-image img"), [
      { scale: "1.35" }, { scale: "1.12" },
    ], { duration: 1600 }));
    const meta = fadeUp(root.querySelector(".work-rail-meta"), 12, 800);
    unit(grid, () => {
      entries.forEach((entry, index) => run(entry, index * 90));
      images.forEach((image, index) => run(image, index * 90));
      run(meta, 400);
    });
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = grid.getBoundingClientRect();
      const anchor = box.left + parseFloat(getComputedStyle(grid).paddingLeft || "0");
      const positions = cards.map(card => card.getBoundingClientRect());
      positions.forEach((rect, index) => {
        const distance = clamp(Math.abs(rect.left - anchor) / rect.width, 0, 1.2);
        const signed = clamp((rect.left - anchor) / rect.width, -1, 1);
        setStyle(cards[index], "scale", (1 - Math.min(1, distance) * .06).toFixed(4));
        setStyle(cards[index], "opacity", (1 - Math.min(1, distance) * .35).toFixed(3));
        const image = cards[index].querySelector<HTMLElement>(".work-image img");
        if (image) setStyle(image, "translate", `${(signed * -8).toFixed(2)}% 0`);
      });
    };
    const onRail = () => { if (!frame) frame = requestAnimationFrame(update); };
    grid.addEventListener("scroll", onRail, { passive: true });
    kit.onMeasure(onRail);
    kit.addCleanup(() => { grid.removeEventListener("scroll", onRail); cancelAnimationFrame(frame); });
  } else {
    cards.forEach(card => {
      const entry = fadeUp(card, 32, 1000);
      unit(card, () => run(entry, 0));
    });
  }

  /* -------------------------------------------------------------- audience */
  all(".audience-card").forEach((card) => {
    const rise = prepare(card, [
      { opacity: 0, transform: "translateY(40px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 1000 });
    const icon = prepare(card.querySelector(".audience-icon"), [
      { opacity: 0, transform: "translateX(30px) rotate(-10deg)" },
      { opacity: 1, transform: "translateX(0) rotate(0deg)" },
    ], { duration: 1100, easing: SPRING });
    unit(card, () => {
      run(rise, 0);
      run(icon, 220);
      scramble(card.querySelector(":scope > span"), { duration: 650, delay: 150 });
    });
  });

  /* -------------------------------------------------------------- outcomes */
  const outcomes = all(".outcome");
  const outcomeRises = outcomes.map((outcome) => prepare(outcome, [
    { opacity: 0, transform: "translateY(50px) scale(0.96)" },
    { opacity: 1, transform: "translateY(0) scale(1)" },
  ], { duration: 1100 }));
  unit(root.querySelector(".outcomes-grid"), () => outcomes.forEach((outcome, index) => {
    const delay = (index % 2) * 90 + Math.floor(index / 2) * 140;
    run(outcomeRises[index], delay);
    window.setTimeout(() => addClass(outcome, "km-in"), 250 + delay);
    scramble(outcome.querySelector(":scope > span"), { duration: 650, delay: 200 + delay });
  }));

  /* -------------------------------------------------------------- services */
  all(".service-row").forEach((row) => {
    const wipe = prepare(row, [
      { clipPath: "inset(0 100% 0 0)" },
      { clipPath: "inset(0 0% 0 0)" },
    ], { duration: 1000, easing: IN_OUT });
    const title = prepare(row.querySelector("h3"), [
      { transform: "translateX(-28px)" },
      { transform: "translateX(0)" },
    ], { duration: 1200 });
    const copy = prepare(row.querySelector("p"), [{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: QUART });
    unit(row, () => {
      run(wipe, 0);
      run(title, 100);
      run(copy, 380);
      scramble(row.querySelector(":scope > span"), { duration: 550, delay: 200 });
    });
  });

  /* --------------------------------------------------------------- process */
  all(".process-step").forEach((step) => {
    const rise = fadeUp(step, 30, 900, 0);
    unit(step, () => run(rise, 0));
  });
  /* ------------------------------------------------------------------- CTA */
  const cta = root.querySelector<HTMLElement>(".inner-cta");
  ctaMotion(kit, cta);
  if (cta) {
    const cubes = all<SVGGElement>(".ic-cube", cta);
    kit.watch(cta);
    kit.onTick(now => {
      if (!kit.visible.has(cta)) return;
      cubes.forEach((cube, index) => {
        const y = Math.sin(now * (.0007 + index * .00013) + index * 1.9) * (8 + 3 * index);
        setStyle(cube, "translate", `0 ${y.toFixed(2)}px`);
      });
    });
  }
  const progress = root.querySelector<HTMLElement>(".hm-progress span");
  let maxScroll = 1;
  kit.onMeasure(() => { maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); });
  kit.onScroll(y => { if (progress) setStyle(progress, "transform", `scaleX(${clamp(y / maxScroll)})`); });

  kit.start();

  return () => {
    kit.dispose();
    html.classList.remove("hm-m", "hm-pending");
  };
}
