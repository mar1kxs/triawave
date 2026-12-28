import { IN_OUT } from "../../../lib/motion/kit";
import { createDirector, facesOf, rise, type Choreography } from "../../../lib/motion/illustration";
import { createSignal, readCluster } from "../../../lib/motion/cubeCluster";

/**
 * Website Strategy: loose fragments drift across the empty side of the hero,
 * then settle into one structure and only then get connected.
 */
// Hand-placed resting points as fractions of the free area, plus scale and turn.
const FRAGMENTS = [
  [0.1, 0.2, 2.5, -24], [0.42, 0.05, 1.7, 38], [0.86, 0.12, 2.2, -12],
  [0.02, 0.62, 1.6, 52], [0.55, 0.36, 2.8, 16], [0.97, 0.45, 1.8, -44],
  [0.26, 0.86, 2.1, -32], [0.66, 0.74, 1.6, 64], [0.9, 0.8, 2.4, 22],
] as const;

export const clarityMotion: Choreography = (kit, svg) => {
  const d = createDirector(kit);
  const cluster = readCluster(svg);
  const { wire, cubes } = cluster;
  const signal = createSignal(d, cluster, 4);

  // One layout read: the area the fragments may use, relative to the drawing.
  const home = svg.getBoundingClientRect();
  const hero = (svg.closest(".math-grid") ?? svg).getBoundingClientRect();
  const wide = window.innerWidth > 900;
  const area = wide
    ? { x: hero.left + hero.width * 0.56, y: hero.top + hero.height * 0.12, w: hero.width * 0.38, h: hero.height * 0.62 }
    : { x: home.left - 60, y: home.top - 26, w: 200, h: 130 };
  const size = wide ? 1 : 0.55;

  const faces = cubes.flatMap((cube) => facesOf(cube.faces));
  const order = [4, 0, 8, 2, 6, 3, 7, 1, 5];
  faces.forEach((face, index) => {
    const [u, v, scale, turn] = FRAGMENTS[order[index]];
    const box = face.getBBox();
    const x = area.x + area.w * u - home.left - (box.x + box.width / 2);
    const y = area.y + area.h * v - home.top - (box.y + box.height / 2);
    const s = Math.max(1, scale * size);
    d.enter(face, [
      { opacity: 0, transform: `translate(${x + 18}px, ${y + 34}px) scale(${s * 0.7}) rotate(${turn * 1.5}deg)`, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      { opacity: 1, transform: `translate(${x}px, ${y}px) scale(${s}) rotate(${turn}deg)`, offset: 0.34, easing: "ease-in-out" },
      { opacity: 1, transform: `translate(${x - 6}px, ${y - 12}px) scale(${s}) rotate(${turn * 0.8}deg)`, offset: 0.5, easing: IN_OUT },
      { opacity: 1, transform: "translate(0px, 0px) scale(1) rotate(0deg)" },
    ], { at: index * 55, duration: 2700, easing: "linear" });
  });
  d.draw(wire, { at: 2900, duration: 1100 });

  const caption = svg.parentElement?.querySelector("span");
  if (caption) d.enter(kit.splitLines(caption), rise(18), { at: 2950, step: 220, duration: 900 });

  d.loop({ at: 4600, length: 6400, cues: [[0, () => signal(3000)]] });
  return d;
};
