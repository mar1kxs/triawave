import { createAmbientLoop } from "../../../lib/motion/ambient";
import { positionHeroLines, resetHeroLines } from "./heroLines";
import { deferMotion, observeMotionUnits, type PreparedMotion } from "../../../lib/motion/deferred";
import { subscribeToScrollUpdates } from "../../../lib/motion/smoothScroll";
import { PRELOADER_OPEN_EVENT } from "../../../lib/motion/heroIntro";
import { scrambleText } from "./homeScramble";

/**
 * Desktop-only choreography for the Home page.
 *
 * - Content is visible in server HTML; hidden states exist only as paused
 *   WAAPI animations (fill: backwards), so cancelling restores the page.
 * - Scroll-linked values are written from the Lenis scroll callback using
 *   cached geometry; continuous loops run only while their section is visible.
 * - Every inline style and class written here is removed on cleanup.
 */

const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";
const QUART = "cubic-bezier(0.25, 1, 0.5, 1)";
const IN_OUT = "cubic-bezier(0.76, 0, 0.24, 1)";
const SPRING = "cubic-bezier(0.34, 1.45, 0.64, 1)";

type Unit = {
  trigger: Element;
  play: () => void;
};

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

export function startDesktopMotion(root: HTMLElement) {
  const html = document.documentElement;
  const cleanups: Array<() => void> = [];
  const animations = new Set<Animation>();
  const styled = new Set<HTMLElement | SVGElement>();
  const values = new WeakMap<HTMLElement | SVGElement, Map<string, string>>();
  const classed = new Set<Element>();
  let disposed = false;
  const timers = new Set<number>();
  const later = (callback: () => void, delay: number) => {
    const timer = window.setTimeout(() => { timers.delete(timer); if (!disposed) callback(); }, delay);
    timers.add(timer);
    return timer;
  };

  html.classList.add("hm-on");

  /* ----------------------------------------------------------- helpers */

  const prepare = (element: Element | null | undefined, keyframes: Keyframe[], timing: { duration: number; easing?: string; delay?: number }) =>
    element ? deferMotion(element, keyframes, timing, animations, () => disposed) : null;

  const run = (animation: PreparedMotion | null, delay?: number) => animation?.play(delay);

  const setStyle = (element: HTMLElement | SVGElement, property: string, value: string) => {
    const previous = values.get(element) ?? new Map<string, string>();
    if (previous.get(property) === value) return;
    previous.set(property, value);
    values.set(element, previous);
    styled.add(element);
    element.style.setProperty(property, value);
  };

  const addClass = (element: Element | null, name: string) => {
    if (!element) return;
    element.classList.add(name);
    classed.add(element);
  };

  const scramble = (element: Element | null, options?: { duration?: number; delay?: number }) => {
    if (!element) return;
    cleanups.push(scrambleText(element as HTMLElement, options));
  };

  const all = <T extends Element = HTMLElement>(selector: string, scope: ParentNode = root) =>
    Array.from(scope.querySelectorAll<T>(selector));

  const units: Unit[] = [];
  const unit = (trigger: Element | null, play: () => void) => {
    if (trigger) units.push({ trigger, play });
  };

  const fadeUp = (element: Element | null, distance = 28, duration = 1000) =>
    prepare(element, [
      { opacity: 0, transform: `translateY(${distance}px)`, filter: "blur(6px)" },
      { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
    ], { duration });

  const headingLines = (heading: Element) =>
    all(".motion-line-inner", heading).map((line) =>
      prepare(line, [
        { transform: "translateY(112%) rotate(2.5deg)" },
        { transform: "translateY(0) rotate(0deg)" },
      ], { duration: 1250 }));

  const playLines = (lines: Array<PreparedMotion | null>, start = 0, step = 95) =>
    lines.forEach((line, index) => run(line, start + index * step));

  /* ------------------------------------------------------------ hero intro */

  const hero = root.querySelector<HTMLElement>(".home-hero");
  const heroCopy = hero?.querySelector<HTMLElement>(".hero-copy") ?? null;
  const heroSvg = hero?.querySelector<SVGSVGElement>(".hero-art-svg") ?? null;
  const header = document.querySelector<HTMLElement>(".site-header");
  const referral = document.querySelector<HTMLElement>(".referral-bar");

  const intro: Array<[PreparedMotion | null, number]> = [];
  const queue = (animation: PreparedMotion | null, delay: number) => intro.push([animation, delay]);

  if (hero) {
    queue(prepare(header, [
      { opacity: 0, transform: "translateY(-100%)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 1100 }), 0);
    queue(prepare(referral, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: QUART }), 0);
    queue(prepare(hero.querySelector(".hero-shade"), [{ opacity: 0 }, { opacity: 1 }], { duration: 2200, easing: QUART }), 0);

    const scan = hero.querySelector<HTMLElement>(".hm-hero-scan");
    const heroHeight = hero.offsetHeight || window.innerHeight;
    queue(prepare(scan, [
      { opacity: 0, transform: "translateY(0px)" },
      { opacity: 1, offset: 0.12 },
      { opacity: 0.9, offset: 0.8 },
      { opacity: 0, transform: `translateY(${heroHeight}px)` },
    ], { duration: 1800, easing: IN_OUT }), 80);

    const eyebrow = hero.querySelector(".eyebrow");
    queue(prepare(eyebrow, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: QUART }), 120);

    const h1 = hero.querySelector("h1");
    if (h1) {
      all(".motion-line-inner", h1).forEach((line, index) => queue(prepare(line, [
        { transform: "translateY(118%) rotate(3deg)" },
        { transform: "translateY(0) rotate(0deg)" },
      ], { duration: 1400 }), 220 + index * 115));
    }
    queue(fadeUp(hero.querySelector(".hero-copy > p"), 24, 1100), 640);
    all(".hero-actions > *", hero).forEach((action, index) => queue(prepare(action, [
      { opacity: 0, transform: "translateY(26px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 1000 }), 800 + index * 110));
    queue(prepare(hero.querySelector(".hero-meta"), [
      { clipPath: "inset(0 100% 0 0)" },
      { clipPath: "inset(0 0% 0 0)" },
    ], { duration: 1500, easing: IN_OUT }), 900);

    if (heroSvg) {
      all<SVGPathElement>(".ha-line", heroSvg).forEach((line, index) => queue(prepare(line, [
        { strokeDasharray: "1", strokeDashoffset: "1" },
        { strokeDasharray: "1", strokeDashoffset: "0" },
      ], { duration: 1300, easing: IN_OUT }), 900 + index * 180));
      all<SVGGElement>(".ha-cube-in", heroSvg).forEach((cube, index) => {
        const start = 300 + index * 190;
        queue(prepare(cube, [
          { opacity: 0, transform: "translateY(-70px) scale(0.55) rotate(-8deg)" },
          { opacity: 1, transform: "translateY(0) scale(1) rotate(0deg)" },
        ], { duration: 1300, easing: SPRING }), start);
        queue(prepare(cube.querySelector(".ha-edge"), [
          { strokeDasharray: "1", strokeDashoffset: "1", strokeOpacity: "0.9" },
          { strokeDasharray: "1", strokeDashoffset: "0", strokeOpacity: "0.28" },
        ], { duration: 1000, easing: IN_OUT }), start);
        queue(prepare(cube.querySelector(".ha-faces"), [{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: QUART }), start + 520);
      });
    }

    intro.forEach(([animation]) => animation?.hold());
    cleanups.push(() => intro.forEach(([animation]) => animation?.release()));
    const startIntro = () => {
      if (disposed) return;
      window.removeEventListener(PRELOADER_OPEN_EVENT, onPreloaderOpen);
      // Remove the pre-paint hidden state in the same task the paused frames take over.
      html.classList.remove("hm-pending");
      intro.forEach(([animation, delay]) => run(animation, delay));
      if (eyebrow) scramble(eyebrow, { duration: 1100, delay: 160 });
    };
    const onPreloaderOpen = () => later(startIntro, 180);
    const preloaderRunning = html.classList.contains("twp-lock")
      && !(window as Window & { TW_PRELOADER_OPENED?: boolean }).TW_PRELOADER_OPENED;
    if (preloaderRunning) {
      window.addEventListener(PRELOADER_OPEN_EVENT, onPreloaderOpen);
      const fallback = later(startIntro, 7000);
      cleanups.push(() => {
        window.clearTimeout(fallback);
        window.removeEventListener(PRELOADER_OPEN_EVENT, onPreloaderOpen);
      });
    } else {
      const introFrame = requestAnimationFrame(startIntro);
      cleanups.push(() => cancelAnimationFrame(introFrame));
    }
  } else {
    html.classList.remove("hm-pending");
  }

  /* ------------------------------------------------------- section units */

  // Section labels: the rule draws left to right, then both coordinates decode.
  all(".section-head").forEach((head) => {
    const wipe = prepare(head, [
      { clipPath: "inset(-2px 100% 0 0)" },
      { clipPath: "inset(-2px 0% 0 0)" },
    ], { duration: 1300, easing: IN_OUT });
    const spans = Array.from(head.children);
    unit(head, () => {
      run(wipe, 0);
      spans.forEach((span, index) => scramble(span, { duration: 850, delay: 200 + index * 260 }));
    });
  });

  // Section headings rise line by line out of their masks.
  all("h2").forEach((heading) => {
    if (heading.closest(".inner-cta")) return;
    const lines = headingLines(heading);
    unit(heading, () => playLines(lines));
  });

  // Supporting copy.
  ["work-intro p", "process-intro p"].forEach((selector) => {
    all(`.${selector}`).forEach((paragraph) => {
      const animation = fadeUp(paragraph);
      unit(paragraph, () => run(animation, 260));
    });
  });

  // Process strip: words arrive one by one, then the marquee takes over.
  const strip = root.querySelector<HTMLElement>(".process-strip");
  if (strip) {
    const words = all(".process-strip-track-desktop .process-strip-sequence:not(.hm-marquee-clone) .process-strip-item", strip)
      .map((item) => prepare(item, [
        { opacity: 0, transform: "translateY(60%)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 1000 }));
    const note = fadeUp(strip.querySelector("p"), 16, 900);
    unit(strip, () => {
      words.forEach((word, index) => run(word, index * 80));
      run(note, 300);
    });
  }

  // Work cards: framed image reveal with a counter-scale, then the copy.
  all(".work-card").forEach((card) => {
    const frame = card.querySelector<HTMLElement>(".work-image");
    const image = frame?.querySelector("img");
    const parts: Array<[PreparedMotion | null, number]> = [
      [prepare(frame, [
        { clipPath: "inset(12% 14% 12% 14%)" },
        { clipPath: "inset(0% 0% 0% 0%)" },
      ], { duration: 1600, easing: EXPO }), 0],
      [prepare(image, [{ scale: "1.42" }, { scale: "1.12" }], { duration: 1900, easing: EXPO }), 0],
      [prepare(frame?.querySelector(".home-project-title"), [
        { opacity: 0, transform: "translateY(40px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 1100 }), 520],
      ...all(".home-project-tags span", card).map((tag, index): [PreparedMotion | null, number] => [prepare(tag, [
        { opacity: 0, transform: "translateY(18px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 900 }), 700 + index * 90]),
      [prepare(card.querySelector(".work-copy > span"), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: QUART }), 260],
      [prepare(card.querySelector(".work-copy h3"), [
        { clipPath: "inset(0 100% -4px 0)", transform: "translateY(18px)" },
        { clipPath: "inset(0 0% -4px 0)", transform: "translateY(0)" },
      ], { duration: 1300, easing: EXPO }), 340],
      ...all(".work-copy p, .work-copy small, .work-copy .text-link", card)
        .map((element, index): [PreparedMotion | null, number] => [fadeUp(element, 20, 1000), 520 + index * 90]),
    ];
    unit(card, () => {
      parts.forEach(([animation, delay]) => run(animation, delay));
      scramble(card.querySelector(".work-copy > span"), { duration: 800, delay: 280 });
    });
  });

  // Audience: grid rules draw, cards rise diagonally, numbers decode.
  const audienceGrid = root.querySelector(".audience-grid");
  if (audienceGrid) {
    unit(audienceGrid, () => addClass(audienceGrid, "hm-in"));
    all(".audience-card", audienceGrid).forEach((card, index) => {
      const diagonal = (index % 2) + Math.floor(index / 2);
      const rise = prepare(card, [
        { opacity: 0, transform: "translateY(56px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { duration: 1200 });
      const icon = prepare(card.querySelector(".audience-icon"), [
        { opacity: 0, transform: "translateX(36px) rotate(-10deg)" },
        { opacity: 1, transform: "translateX(0) rotate(0deg)" },
      ], { duration: 1300, easing: SPRING });
      unit(card, () => {
        run(rise, diagonal * 120);
        run(icon, diagonal * 120 + 260);
        scramble(card.querySelector(":scope > span"), { duration: 700, delay: diagonal * 120 + 200 });
      });
    });
  }

  // Outcomes: staggered cards with a drawn accent line.
  const outcomes = all(".outcome");
  const outcomeAnimations = outcomes.map((outcome) => prepare(outcome, [
    { opacity: 0, transform: "translateY(70px) scale(0.96)" },
    { opacity: 1, transform: "translateY(0) scale(1)" },
  ], { duration: 1250 }));
  const outcomeGrid = root.querySelector(".outcomes-grid");
  unit(outcomeGrid, () => outcomes.forEach((outcome, index) => {
    run(outcomeAnimations[index], index * 110);
    later(() => addClass(outcome, "hm-in"), 300 + index * 110);
    scramble(outcome.querySelector(":scope > span"), { duration: 700, delay: 220 + index * 110 });
  }));

  // Services: each row wipes in from the left; titles glide into place.
  all(".service-row").forEach((row) => {
    const wipe = prepare(row, [
      { clipPath: "inset(0 100% 0 0)", opacity: 0.4 },
      { clipPath: "inset(0 0% 0 0)", opacity: 1 },
    ], { duration: 1200, easing: IN_OUT });
    const title = prepare(row.querySelector("h3"), [
      { transform: "translateX(-48px)" },
      { transform: "translateX(0)" },
    ], { duration: 1500 });
    const copy = prepare(row.querySelector("p"), [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: QUART });
    unit(row, () => {
      run(wipe, 0);
      run(title, 120);
      run(copy, 450);
      scramble(row.querySelector(":scope > span"), { duration: 600, delay: 250 });
    });
  });

  // Process steps rise as the list enters; the scroll line fills separately.
  all(".process-step").forEach((step) => {
    const rise = prepare(step, [
      { opacity: 0, transform: "translateY(40px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 1100 });
    unit(step, () => run(rise, 0));
  });

  // Closing CTA: headline, copy and button, then the cubes drop into place.
  const cta = root.querySelector<HTMLElement>(".inner-cta");
  if (cta) {
    const heading = prepare(cta.querySelector("h2"), [
      { opacity: 0, transform: "translateY(60px)", filter: "blur(10px)" },
      { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
    ], { duration: 1300 });
    const copy = fadeUp(cta.querySelector(".inner-cta-copy p"));
    const button = prepare(cta.querySelector(".button"), [
      { opacity: 0, transform: "scale(0.86)" },
      { opacity: 1, transform: "scale(1)" },
    ], { duration: 1000, easing: SPRING });
    const cubes = all<SVGGElement>(".ic-cube", cta).map((cube, index) => prepare(cube, [
      { opacity: 0, transform: `translateY(-220px) rotate(${index % 2 ? 16 : -14}deg)` },
      { opacity: 1, transform: "translateY(10px) rotate(0deg)", offset: 0.72 },
      { opacity: 1, transform: "translateY(0) rotate(0deg)" },
    ], { duration: 1300, easing: "cubic-bezier(0.5, 0, 0.3, 1)" }));
    unit(cta, () => {
      run(heading, 0);
      run(copy, 260);
      run(button, 420);
      cubes.forEach((cube, index) => run(cube, 200 + index * 170));
      later(() => addClass(cta.querySelector("h2"), "hm-in"), 700);
    });
  }

  /* ------------------------------------------------------ reveal observer */

  cleanups.push(observeMotionUnits(units));

  /* ------------------------------------------------ scroll-linked effects */

  const progressBar = root.querySelector<HTMLElement>(".hm-progress span");
  const workFrames = all(".work-image").map((frame) => ({ frame, image: frame.querySelector("img"), top: 0, height: 0 }));
  const driftHeadings = all(".work-intro h2, .audience-section > h2, .outcomes-section > h2, .services-section > h2")
    .map((element) => ({ element, top: 0, height: 0 }));
  const audience = root.querySelector<HTMLElement>(".audience-section");
  const processTrack = root.querySelector<HTMLElement>(".process-track");

  let viewport = window.innerHeight;
  let documentHeight = 0;
  let heroHeight = hero?.offsetHeight ?? viewport;
  let audienceTop = 0;
  let trackTop = 0;
  let trackHeight = 0;

  const docTop = (element: Element) => element.getBoundingClientRect().top + window.scrollY;

  const measure = () => {
    viewport = window.innerHeight;
    documentHeight = document.documentElement.scrollHeight;
    heroHeight = hero?.offsetHeight ?? viewport;
    workFrames.forEach((item) => {
      item.top = docTop(item.frame);
      item.height = item.frame.offsetHeight;
    });
    driftHeadings.forEach((item) => {
      item.top = docTop(item.element);
      item.height = item.element.offsetHeight;
    });
    audienceTop = audience ? docTop(audience) : 0;
    if (processTrack) {
      trackTop = docTop(processTrack);
      trackHeight = processTrack.offsetHeight;
    }
    onScroll();
  };

  let ambient: ReturnType<typeof createAmbientLoop> | undefined;
  function onScroll() {
    if (disposed) return;
    const y = window.scrollY;
    ambient?.wake(true);

    if (progressBar) setStyle(progressBar, "transform", `scaleX(${clamp(y / Math.max(1, documentHeight - viewport))})`);

    if (heroCopy) {
      const p = clamp(y / heroHeight);
      setStyle(heroCopy, "translate", `0 ${(p * heroHeight * 0.24).toFixed(1)}px`);
      setStyle(heroCopy, "opacity", `${(1 - p * 0.85).toFixed(3)}`);
    }

    workFrames.forEach(({ image, top, height }) => {
      if (!image) return;
      const t = clamp((y + viewport - top) / (viewport + height));
      setStyle(image, "translate", `0 ${((0.5 - t) * 9).toFixed(2)}%`);
    });

    driftHeadings.forEach(({ element, top, height }) => {
      const t = clamp((y + viewport - top) / (viewport + height));
      setStyle(element, "translate", `${((0.5 - t) * 40).toFixed(1)}px 0`);
    });

    if (audience) {
      const enter = clamp((y + viewport - audienceTop) / (viewport * 0.75));
      setStyle(audience, "--hm-slant", `${(170 - 130 * enter).toFixed(1)}px`);
    }

    if (processTrack) {
      const fill = clamp((y + viewport * 0.55 - trackTop) / Math.max(1, trackHeight));
      setStyle(processTrack, "--hm-process", fill.toFixed(4));
    }
  }

  const resizeObserver = new ResizeObserver(() => measure());
  resizeObserver.observe(root);
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);
  cleanups.push(subscribeToScrollUpdates(onScroll));
  cleanups.push(() => {
    resizeObserver.disconnect();
    window.removeEventListener("resize", measure);
    window.removeEventListener("load", measure);
  });
  measure();

  /* ------------------------------------------------------- living loops */

  const visible = new Set<Element>();
  const loopObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
      if (entry.target === hero) hero.classList.toggle("hm-hero-visible", entry.isIntersecting);
    });
    wake();
  }, { rootMargin: "100px 0px" });
  cleanups.push(() => { loopObserver.disconnect(); hero?.classList.remove("hm-hero-visible"); });

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointer.x = event.clientX / window.innerWidth * 2 - 1;
    pointer.y = event.clientY / window.innerHeight * 2 - 1;
    ambient?.wake(true);
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  cleanups.push(() => window.removeEventListener("pointermove", onPointer));

  // Marquee for the process strip, steered by scroll direction and speed.
  const marquee = strip?.querySelector<HTMLElement>(".hm-marquee") ?? null;
  const firstSequence = marquee?.querySelector<HTMLElement>(".process-strip-sequence") ?? null;
  let sequenceWidth = firstSequence?.offsetWidth ?? 0;
  const sequenceObserver = new ResizeObserver(() => { sequenceWidth = firstSequence?.offsetWidth ?? 0; });
  if (firstSequence) sequenceObserver.observe(firstSequence);
  cleanups.push(() => sequenceObserver.disconnect());
  if (strip) loopObserver.observe(strip);
  let marqueeX = 0;
  let direction = 1;
  let velocity = 0;
  let lastY = window.scrollY;

  // Hero constellation: each cube floats on its own depth; lines follow.
  const cubeGroups = heroSvg ? all<SVGGElement>(".ha-cube", heroSvg) : [];
  const heroLines = heroSvg ? all<SVGPathElement>(".ha-line", heroSvg) : [];
  cleanups.push(() => resetHeroLines(heroLines));
  const cubeDepth = [
    { float: 9, speed: 0.00062, phase: 0, mouse: 22, scroll: 0.1 },
    { float: 12, speed: 0.00051, phase: 2.1, mouse: 40, scroll: 0.22 },
    { float: 7, speed: 0.00074, phase: 4.2, mouse: 58, scroll: 0.34 },
  ];
  if (hero) loopObserver.observe(hero);

  const ctaCubes = cta ? all<SVGGElement>(".ic-cube", cta) : [];
  if (cta) loopObserver.observe(cta);

  function wake(interactive = false) {
    if (!disposed && !document.hidden && visible.size) ambient?.wake(interactive);
    else ambient?.stop();
  }
  const visibility = () => {
    if (document.hidden) ambient?.stop();
    else { lastY = window.scrollY; wake(true); }
  };
  document.addEventListener("visibilitychange", visibility);
  cleanups.push(() => document.removeEventListener("visibilitychange", visibility));
  let previousTick = 0;
  const tick = (now: number) => {
    if (disposed || document.hidden) return;
    const elapsed = previousTick ? Math.min(50, now - previousTick) / (1000 / 60) : 1;
    previousTick = now;
    const y = window.scrollY;
    const delta = y - lastY;
    lastY = y;
    if (Math.abs(delta) > 0.5) direction = delta > 0 ? 1 : -1;
    velocity = lerp(velocity, Math.min(60, Math.abs(delta) / elapsed), 1 - Math.pow(0.88, elapsed));
    const follow = 1 - Math.pow(0.94, elapsed);
    pointer.sx = lerp(pointer.sx, pointer.x, follow);
    pointer.sy = lerp(pointer.sy, pointer.y, follow);

    if (marquee && firstSequence && strip && visible.has(strip)) {
      const width = sequenceWidth;
      if (width > 0) {
        marqueeX -= (0.55 + velocity * 0.35) * direction * elapsed;
        marqueeX = ((marqueeX % width) - width) % width;
        const skew = clamp(velocity * 0.18, 0, 7) * -direction;
        setStyle(marquee, "transform", `translate3d(${marqueeX.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`);
      }
    }

    if (hero && cubeGroups.length && visible.has(hero)) {
      const offsets = cubeGroups.map((group, index) => {
        const depth = cubeDepth[index] ?? cubeDepth[0];
        const ox = pointer.sx * depth.mouse;
        const oy = Math.sin(now * depth.speed + depth.phase) * depth.float + pointer.sy * depth.mouse * 0.6 - y * depth.scroll;
        setStyle(group, "transform", `translate(${ox.toFixed(2)}px, ${oy.toFixed(2)}px)`);
        return [ox, oy];
      });
      positionHeroLines(heroLines, offsets);
    }

    if (cta && ctaCubes.length && visible.has(cta)) {
      ctaCubes.forEach((cube, index) => {
        const fy = Math.sin(now * (0.0007 + index * 0.00013) + index * 1.9) * (8 + index * 3);
        const mx = pointer.sx * (14 + index * 12);
        const my = pointer.sy * (10 + index * 8);
        setStyle(cube, "translate", `${mx.toFixed(2)}px ${(fy + my).toFixed(2)}px`);
      });
    }
    wake(Math.abs(pointer.x - pointer.sx) + Math.abs(pointer.y - pointer.sy) > 0.003);
  };
  ambient = createAmbientLoop(tick);
  wake();
  cleanups.push(() => ambient?.stop());

  /* ---------------------------------------------------------------- stop */

  return () => {
    disposed = true;
    timers.forEach((timer) => window.clearTimeout(timer));
    timers.clear();
    cleanups.splice(0).reverse().forEach((cleanup) => cleanup());
    animations.forEach((animation) => animation.cancel());
    animations.clear();
    styled.forEach((element) => {
      ["translate", "opacity", "transform", "--hm-slant", "--hm-process"].forEach((property) => element.style.removeProperty(property));
    });
    styled.clear();
    classed.forEach((element) => element.classList.remove("hm-in"));
    classed.clear();

    html.classList.remove("hm-on", "hm-pending");
  };
}
