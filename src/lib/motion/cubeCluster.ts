import type { CubeFaces, Director } from "./illustration";
import { SPRING } from "./kit";

/**
 * The studio's three-cube cluster (strategy-signature.svg, about-approach-cubes.svg):
 * one wire path followed by three groups of three faces, dark / blush / pink.
 */
export function readCluster(svg: SVGSVGElement) {
  const root = svg.querySelector("g");
  const wire = root?.querySelector<SVGPathElement>(":scope > path");
  const cubes = Array.from(root?.querySelectorAll<SVGGElement>(":scope > g") ?? []).map((part) => {
    const [top, left, right] = Array.from(part.querySelectorAll<SVGPathElement>("path"));
    return { part, faces: { top, left, right } as CubeFaces };
  });
  if (!wire || cubes.length !== 3 || cubes.some(({ faces }) => !faces.right)) throw new Error("unexpected cube cluster");
  return { wire, cubes };
}

/** A light runs the wire once; each cube lifts as it is reached. */
export function createSignal(director: Director, cluster: ReturnType<typeof readCluster>, lift: number) {
  const { wire, cubes } = cluster;
  const length = wire.getTotalLength();
  const light = wire.cloneNode() as SVGPathElement;
  light.removeAttribute("id");
  light.setAttribute("stroke", "#FFD6EA");
  light.setAttribute("stroke-opacity", "1");
  light.setAttribute("stroke-width", `${Number.parseFloat(wire.getAttribute("stroke-width") ?? "1") * 1.8}`);
  light.setAttribute("stroke-linecap", "round");
  light.setAttribute("opacity", "0");
  wire.after(light);
  const dash = `${length * 0.09} ${length * 2}`;
  // The wire starts at the pink cube and passes the dark, then the blush one.
  const order = [2, 0, 1, 2];
  return (duration: number) => {
    director.play(light, [
      { opacity: 1, strokeDasharray: dash, strokeDashoffset: `${length * 0.09}` },
      { opacity: 1, strokeDasharray: dash, strokeDashoffset: `${-length}` },
    ], duration, "cubic-bezier(0.45, 0.05, 0.55, 0.95)");
    order.forEach((cube, index) => director.play(cubes[cube].part, [
      { transform: "translateY(0px)" }, { transform: `translateY(${-lift}px)`, offset: 0.35 }, { transform: "translateY(0px)" },
    ], 900, SPRING, duration * [0, 0.24, 0.52, 0.84][index]));
  };
}
