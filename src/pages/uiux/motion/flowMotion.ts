import { IN_OUT, type MotionKit } from "../../../lib/motion/kit";
import { createCubeHover } from "../../../lib/motion/cubeHover";
import {
  breatheCube, closeCube, createDirector, easeInOut, facesOf, growX, mix, svgNode, type CubeFaces, type Illustration,
} from "../../../lib/motion/illustration";

/**
 * UI/UX hero, in the order the work happens: wireframes, surfaces, the route
 * between them, and finally a user walking it. Works on the inline
 * <UiUxHeroCubes />; the route anchors below are its own path coordinates.
 */
const ANCHORS = [[446, 120], [209, 363], [637, 438]] as const;
const FLOAT = [
  { amount: 8, speed: 0.0006, pointer: 14 },
  { amount: 11, speed: 0.0005, pointer: 24 },
  { amount: 7, speed: 0.0007, pointer: 34 },
];
const LEG = 3000; // one stretch of the route: walk, then arrive
const WALK = 1700;
const FLOAT_FROM = 3300;

export function flowMotion(kit: MotionKit, svg: SVGSVGElement): Illustration {
  const d = createDirector(kit);
  const route = svg.querySelector<SVGPathElement>(":scope > g:first-of-type > path")!;
  const groups = Array.from(svg.querySelectorAll<SVGGElement>(".uiux-hero-cubes__faces"));
  const boxes = Array.from(svg.querySelectorAll<SVGRectElement>(".uiux-hero-cubes__labels rect"));
  const texts = Array.from(svg.querySelectorAll<SVGTextElement>(".uiux-hero-cubes__labels text"));
  const cubes: CubeFaces[] = groups.map((group) => {
    const [top, left, right] = Array.from(group.querySelectorAll("path"));
    return { top, left, right };
  });
  const added: SVGElement[] = [];
  kit.addCleanup(() => {
    added.forEach((node) => node.remove());
    route.setAttribute("d", routeFrom([[0, 0], [0, 0], [0, 0]]));
  });

  const wires = groups.map((group, index) => {
    const wire = svgNode("g", { fill: "none", "stroke-width": 1.4, "stroke-linejoin": "round", "aria-hidden": "true" });
    facesOf(cubes[index]).forEach((face) => wire.append(svgNode("path", { d: face.getAttribute("d")!, stroke: cubes[index].top.getAttribute("fill")! })));
    group.before(wire);
    added.push(wire);
    return wire;
  });
  // The walker sits below the cubes, so it disappears into each one.
  const walker = svgNode("g", { "aria-hidden": "true", opacity: 0 });
  const halo = svgNode("circle", { r: 13, fill: "#F82B93", "fill-opacity": 0.28 });
  walker.append(halo, svgNode("circle", { r: 5, fill: "#F7F3F0" }));
  wires[0].before(walker);
  added.push(walker);

  /* ------------------------------------------------------------ entrance */
  groups.forEach((_, index) => {
    const at = 250 + index * 200;
    d.draw(Array.from(wires[index].children) as SVGPathElement[], { at, step: 90, duration: 1000 });
    d.enter(facesOf(cubes[index]), closeCube(70 - index * 12), { at: at + 620, step: 95, duration: 1100 });
  });
  d.draw(route, { at: 1500, duration: 1500 });
  // Each label appears when the route gets to its cube.
  [1350, 2050, 2550].forEach((at, index) => {
    d.enter(boxes[index], growX, { at, duration: 700, easing: IN_OUT, origin: index === 1 ? "right center" : "left center" });
    d.enter(texts[index], [{ clipPath: "inset(-4px 101% -4px 0px)" }, { clipPath: "inset(-4px -4px -4px 0px)" }], { at: at + 380, duration: 700 });
  });

  /* ---------------------------------------------------------------- idle */
  const hoverEnabled = window.matchMedia("(min-width: 1101px) and (hover: hover) and (pointer: fine)").matches;
  const hoverCubes = hoverEnabled ? groups.map((group, index) => createCubeHover(kit, d, group, cubes[index], 20)) : [];
  const offsets: Array<[number, number]> = [[0, 0], [0, 0], [0, 0]];
  const arrive = (index: number) => {
    if (hoverEnabled) hoverCubes[index].pulse();
    else breatheCube(d, cubes[index], 13, 1200);
    d.play(boxes[index], [{ stroke: "#59404f", fill: "#24121f" }, { stroke: "#F82B93", fill: "#5a1238", offset: 0.25 }, { stroke: "#59404f", fill: "#24121f" }], 1500);
  };
  d.loop({
    at: 3900,
    length: LEG * 3,
    cues: [0, 1, 2].map((leg): [number, () => void] => [leg * LEG + WALK - 120, () => arrive((leg + 1) % 3)]),
    frame: (time) => {
      const leg = Math.floor(time / LEG) % 3;
      const t = Math.min(1, (time - leg * LEG) / WALK);
      const from = leg, to = (leg + 1) % 3;
      const e = easeInOut(t);
      const x = mix(ANCHORS[from][0] + offsets[from][0], ANCHORS[to][0] + offsets[to][0], e);
      const y = mix(ANCHORS[from][1] + offsets[from][1], ANCHORS[to][1] + offsets[to][1], e);
      walker.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      walker.setAttribute("opacity", t >= 1 ? "0" : "1");
    },
  });
  const tick = (elapsed: number, visible: boolean) => {
    if (visible && elapsed > FLOAT_FROM) {
      const strength = Math.min(1, (elapsed - FLOAT_FROM) / 1600);
      FLOAT.forEach((depth, index) => {
        const wave = elapsed - FLOAT_FROM;
        const x = (Math.sin(wave * depth.speed * 0.7) * depth.amount * 0.4 + kit.pointer.sx * depth.pointer) * strength;
        const y = (Math.sin(wave * depth.speed) * depth.amount + kit.pointer.sy * depth.pointer * 0.6) * strength;
        offsets[index] = [x, y];
        const transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
        [groups[index], wires[index], boxes[index], texts[index]].forEach((node) => kit.setStyle(node, "transform", transform));
      });
      route.setAttribute("d", routeFrom(offsets));
    }
    d.tick(elapsed, visible);
  };
  return { steps: d.steps, tick };
}

const routeFrom = (offsets: ReadonlyArray<readonly [number, number]>) => {
  const [a, b, c] = ANCHORS.map(([x, y], index) => `${+(x + offsets[index][0]).toFixed(2)} ${+(y + offsets[index][1]).toFixed(2)}`);
  return `M${a} ${b} ${c}Z`;
};
