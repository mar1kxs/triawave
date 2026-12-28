import { EXPO, IN_OUT, SPRING, type MotionKit } from "../../../lib/motion/kit";
import { createDirector, inlineIllustration, type Choreography, type Illustration } from "../../../lib/motion/illustration";
import { createSignal, readCluster } from "../../../lib/motion/cubeCluster";

/**
 * About: the collision simulation stays in charge of its frame and cube. This
 * only builds them in (on child nodes the simulation never writes) and lets the
 * glow behind answer each impact.
 */
export function aboutHeroMotion(kit: MotionKit, root: HTMLElement): Illustration | null {
  const physics = root.querySelector<SVGSVGElement>(".about-hero-physics");
  const orbit = root.querySelector<HTMLElement>(".about-orbit");
  const frame = physics?.querySelector<SVGRectElement>("g > rect[fill='none'], g[fill='none'] > rect");
  const cube = physics?.querySelector<SVGGElement>(":scope > g:last-of-type");
  if (!physics || !orbit || !frame || !cube) return null;
  const d = createDirector(kit);
  // No sparks before there is a cube to make them.
  d.enter(physics.querySelector(".about-hero-impact")!, [{ opacity: 0 }, { opacity: 0 }], { at: 0, duration: 1700 });
  d.draw(frame, { at: 250, duration: 1500, easing: IN_OUT });
  d.enter(Array.from(cube.children), [{ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "scale(1)" }], { at: 1000, duration: 1100, easing: SPRING });
  d.enter(orbit, [{ opacity: 0, scale: "0.5" }, { scale: "1" }], { at: 0, duration: 2400 });

  // At most one answer at a time, so a corner bounce does not flicker.
  let quietUntil = 0;
  const answer = () => {
    const now = performance.now();
    if (now < quietUntil) return;
    quietUntil = now + 700;
    d.play(orbit, [{ scale: "1" }, { scale: "1.16", offset: 0.18 }, { scale: "1" }], 1300, EXPO);
  };
  physics.addEventListener("triawave:impact", answer);
  kit.addCleanup(() => physics.removeEventListener("triawave:impact", answer));
  return d;
}

/** Three disciplines arrive from three directions and lock into one form. */
const lockMotion: Choreography = (kit, svg) => {
  const d = createDirector(kit);
  const cluster = readCluster(svg);
  const signal = createSignal(d, cluster, 7);
  const from = [[-110, -60, -20], [130, -40, 18], [10, 130, -12]];
  cluster.cubes.forEach(({ part }, index) => {
    const [x, y, turn] = from[index];
    d.enter(part, [
      { opacity: 0, transform: `translate(${x}px, ${y}px) rotate(${turn}deg)` },
      { opacity: 1, transform: "translate(0px, 0px) rotate(0deg)" },
    ], { at: 150 + index * 170, duration: 1300, easing: "cubic-bezier(0.3, 1.2, 0.5, 1)" });
  });
  d.draw(cluster.wire, { at: 1050, duration: 1300 });
  d.loop({ at: 2800, length: 6200, cues: [[0, () => signal(2900)]] });
  return d;
};

export async function aboutSections(kit: MotionKit, root: HTMLElement) {
  const spins = kit.all(".approach-row .shape", root).map((shape) => ({
    row: shape.closest(".approach-row"),
    // `rotate` adds to the angle each shape already has in CSS.
    spin: kit.prepare(shape, [{ rotate: "-270deg", scale: "0.2" }, { rotate: "0deg", scale: "1" }], { duration: 1400 }),
  }));
  spins.forEach(({ row, spin }) => kit.unit(row, () => kit.run(spin, 250)));

  const image = root.querySelector<HTMLImageElement>(".about-approach-cubes");
  const host = image?.parentElement;
  if (!image || !host || getComputedStyle(image).display === "none") return;
  const live = inlineIllustration(kit, image, "/assets/about-approach-cubes.svg", lockMotion);
  let started = 0;
  let art: Illustration | null = null;
  let play = () => undefined as void;
  // The cluster has its own trigger: it sits at the foot of a tall column.
  const trigger = document.createElement("i");
  trigger.setAttribute("aria-hidden", "true");
  trigger.style.cssText = "display:block;height:0";
  image.before(trigger);
  kit.addCleanup(() => trigger.remove());
  kit.unit(trigger, () => play());
  kit.watch(host);
  let entered = false;
  play = () => {
    entered = true;
    if (!art) return;
    art.steps.forEach(([animation, delay]) => kit.run(animation, delay));
    started = performance.now();
  };
  kit.onTick((now) => { if (art && started && now >= started) art.tick(now - started, kit.visible.has(host)); });
  void live.then((result) => {
    if (kit.isDisposed()) return;
    art = result;
    if (entered) play();
  });
}
