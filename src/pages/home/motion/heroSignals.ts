import { HERO_ART_ANCHORS, HERO_ART_LINKS } from "../components/HeroArt";

/**
 * Signals between the Home cubes: a light leaves one cube, follows the moving
 * connector and lights the edges of the next. Drawn from the ambient tick that
 * already positions the connectors, so it adds no loop of its own.
 */
const TRAVEL = 1900;
const REST = 900;
const FIRST = 3200;

export function createHeroSignals(svg: SVGSVGElement) {
  const lines = svg.querySelector(".ha-lines");
  const edges = Array.from(svg.querySelectorAll<SVGPathElement>(".ha-edge"));
  const signal = document.createElementNS("http://www.w3.org/2000/svg", "g");
  signal.setAttribute("opacity", "0");
  [[7, "#F82B93", 0.3], [2.6, "#F7F3F0", 1]].forEach(([r, fill, opacity]) => {
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("r", `${r}`);
    dot.setAttribute("fill", `${fill}`);
    dot.setAttribute("fill-opacity", `${opacity}`);
    signal.append(dot);
  });
  lines?.after(signal);
  const active = new Set<Animation>();
  let origin = 0;
  let arrived = -1;

  const tick = (now: number, offsets: number[][]) => {
    if (!origin) origin = now + FIRST;
    if (now < origin) return;
    const leg = Math.floor((now - origin) / (TRAVEL + REST));
    const t = Math.min(1, (now - origin - leg * (TRAVEL + REST)) / TRAVEL);
    const [from, to] = HERO_ART_LINKS[leg % HERO_ART_LINKS.length];
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    const at = (axis: 0 | 1) => {
      const a = HERO_ART_ANCHORS[from][axis] + offsets[from][axis];
      const b = HERO_ART_ANCHORS[to][axis] + offsets[to][axis];
      return (a + (b - a) * e).toFixed(1);
    };
    signal.setAttribute("transform", `translate(${at(0)} ${at(1)})`);
    signal.setAttribute("opacity", t >= 1 ? "0" : Math.min(1, t * 8).toFixed(2));
    if (t > 0.94 && arrived !== leg) {
      arrived = leg;
      const flash = edges[to]?.animate([
        { stroke: "#F7F3F0", strokeOpacity: 0.28 },
        { stroke: "#FF89BC", strokeOpacity: 1, offset: 0.2 },
        { stroke: "#F7F3F0", strokeOpacity: 0.28 },
      ], { duration: 1200, easing: "ease-out" });
      if (flash) {
        active.add(flash);
        flash.onfinish = () => active.delete(flash);
      }
    }
  };
  const dispose = () => {
    active.forEach((animation) => animation.cancel());
    signal.remove();
  };
  return { tick, dispose };
}
