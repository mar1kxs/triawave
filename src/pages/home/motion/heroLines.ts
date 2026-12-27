import { HERO_ART_ANCHORS, HERO_ART_LINKS } from "../components/HeroArt";

/** Map each original connector onto the moving cube anchors without rewriting its path. */
export function positionHeroLines(lines: SVGPathElement[], offsets: number[][]) {
  lines.forEach((line, index) => {
    const [a, b] = HERO_ART_LINKS[index] ?? HERO_ART_LINKS[0];
    const [ax, ay] = HERO_ART_ANCHORS[a];
    const [bx, by] = HERO_ART_ANCHORS[b];
    const ux = bx - ax, uy = by - ay;
    const vx = ux + offsets[b][0] - offsets[a][0];
    const vy = uy + offsets[b][1] - offsets[a][1];
    const length = ux * ux + uy * uy;
    const scale = (ux * vx + uy * vy) / length;
    const rotate = (ux * vy - uy * vx) / length;
    const x = ax + offsets[a][0] - scale * ax + rotate * ay;
    const y = ay + offsets[a][1] - rotate * ax - scale * ay;
    line.setAttribute("transform", `matrix(${scale.toFixed(5)} ${rotate.toFixed(5)} ${(-rotate).toFixed(5)} ${scale.toFixed(5)} ${x.toFixed(2)} ${y.toFixed(2)})`);
  });
}

export function resetHeroLines(lines: SVGPathElement[]) {
  lines.forEach(line => line.removeAttribute("transform"));
}
