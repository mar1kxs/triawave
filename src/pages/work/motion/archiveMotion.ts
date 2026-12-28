import { IN_OUT, QUART, SPRING, clamp, type MotionKit } from "../../../lib/motion/kit";
import { createDirector, type Illustration } from "../../../lib/motion/illustration";

/**
 * Work: the archive closes around its edges, the pink project slots in, and
 * the box opens again as the hero hands over to the projects.
 */
// Face order in the markup is top, front (left), side (right).
const NORMALS = [[0, -1], [-0.8, 0.45], [0.8, 0.35]] as const;

export function archiveMotion(kit: MotionKit, root: HTMLElement): Illustration | null {
  const hero = root.querySelector<HTMLElement>(".work-page-hero");
  const dark = root.querySelector<HTMLElement>(".work-hero-cube-dark");
  const pink = root.querySelector<HTMLElement>(".work-hero-cube-pink");
  if (!hero || !dark || !pink) return null;
  const d = createDirector(kit);
  const crosses = kit.all(".work-hero-cross", hero);

  const edges = (cube: HTMLElement, at: number, duration: number) => {
    const path = cube.querySelector<SVGPathElement>(".work-cube-edges path");
    if (!path) return;
    // The stroke does not scale with the box, so its dashes are in screen pixels.
    const length = path.getTotalLength() * Math.max(1, cube.offsetWidth / 100) * 1.06;
    d.enter(path, [
      { strokeDasharray: `${length}`, strokeDashoffset: `${length}`, stroke: "rgba(248, 43, 147, 0.9)" },
      { strokeDasharray: `${length}`, strokeDashoffset: "0", stroke: "rgba(248, 43, 147, 0.7)", offset: 0.75 },
      { strokeDasharray: `${length}`, strokeDashoffset: "0", stroke: "rgba(247, 243, 240, 0.16)" },
    ], { at, duration, easing: IN_OUT });
  };
  edges(dark, 150, 1700);
  d.enter(kit.all(":scope > i", dark), (index) => [
    { opacity: 0, transform: `translate(${NORMALS[index][0] * 70}px, ${NORMALS[index][1] * 70}px)` },
    { opacity: 1, transform: "translate(0px, 0px)" },
  ], { at: 700, step: 130, duration: 1200 });
  d.enter(pink, [
    { opacity: 0, transform: "translate(150px, 90px) rotate(14deg)" },
    { opacity: 1, transform: "translate(0px, 0px) rotate(0deg)" },
  ], { at: 1150, duration: 1200, easing: "cubic-bezier(0.3, 1.16, 0.45, 1)" });
  // The dark box takes the hit.
  d.enter(dark, [
    { transform: "translate(0px, 0px)" }, { transform: "translate(-9px, -5px)", offset: 0.3 }, { transform: "translate(0px, 0px)" },
  ], { at: 1480, duration: 900, easing: "ease-out" });
  d.enter(crosses, [{ opacity: 0, transform: "rotate(-180deg) scale(0)" }, { opacity: 1, transform: "rotate(0deg) scale(1)" }],
    { at: 850, step: 120, duration: 1000, easing: SPRING });

  // Scroll: the faces part as the hero leaves.
  let height = 1;
  kit.onMeasure(() => { height = hero.offsetHeight || 1; });
  const parts = [dark, pink].map((cube) => ({ faces: kit.all(":scope > i", cube), reach: cube.offsetWidth * 0.34 }));
  kit.onScroll((y) => {
    const open = clamp((y / height - 0.08) / 0.8);
    parts.forEach(({ faces, reach }) => faces.forEach((face, index) => {
      const [x, dy] = NORMALS[index];
      kit.setStyle(face, "translate", `${(x * reach * open).toFixed(1)}px ${(dy * reach * open).toFixed(1)}px`);
    }));
  });

  // Registration marks re-align now and then.
  d.loop({
    at: 4200,
    length: 6000,
    cues: crosses.map((cross, index): [number, () => void] => [index * 220, () =>
      d.play(cross, [{ transform: "rotate(0deg)" }, { transform: "rotate(90deg)" }], 900, SPRING)]),
  });
  const tick = (elapsed: number, visible: boolean) => {
    d.tick(elapsed, visible);
    if (!visible) return;
    const strength = clamp((elapsed - 2400) / 1500);
    const wave = Math.max(0, elapsed - 2400);
    [[dark, 10, 0.0006, 6], [pink, 24, 0.00075, 9]].forEach(([cube, depth, speed, float]) => {
      const x = kit.pointer.sx * (depth as number) * strength;
      const y = (kit.pointer.sy * (depth as number) * 0.6 + Math.sin(wave * (speed as number)) * (float as number)) * strength;
      kit.setStyle(cube as HTMLElement, "translate", `${x.toFixed(2)}px ${y.toFixed(2)}px`);
    });
    crosses.forEach((cross, index) => {
      const depth = -6 - index * 4;
      kit.setStyle(cross, "translate", `${(kit.pointer.sx * depth).toFixed(2)}px ${(kit.pointer.sy * depth).toFixed(2)}px`);
    });
  };
  return { steps: d.steps, tick };
}

/** Picture, title and tags follow the card fade that usePageMotion already plays. */
export function projectCards(kit: MotionKit, root: HTMLElement) {
  kit.all(".work-page-placeholder", root).forEach((card) => {
    const picture = kit.prepare(card.querySelector(".work-project-picture img"), [{ scale: "1.14" }, { scale: "1" }], { duration: 1700 });
    const title = kit.prepare(card.querySelector(".work-project-title"), [
      { opacity: 0, clipPath: "inset(0 100% -10% 0)", translate: "0 14px" },
      { opacity: 1, clipPath: "inset(0 0% -10% 0)", translate: "0 0px" },
    ], { duration: 1200 });
    const tags = kit.all(".work-project-tags span", card).map((tag) => kit.prepare(tag, [
      { opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0px" },
    ], { duration: 900, easing: QUART }));
    kit.unit(card, () => {
      kit.run(picture, 0);
      kit.run(title, 260);
      kit.playAll(tags, 460, 80);
    });
  });
}
