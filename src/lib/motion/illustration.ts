import { EXPO, IN_OUT, SPRING, clamp, type MotionKit } from "./kit";

/**
 * Shared layer for live illustrations, on top of MotionKit.
 *
 * - inlineIllustration() swaps a static <img> for the same raw SVG inline.
 * - readArtwork() finds shapes by measured geometry and groups them into parts.
 * - createDirector() runs one entrance and one idle loop per drawing.
 *
 * Choreography lives in one module per page; nothing here knows about a page.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const FETCH_TIMEOUT = 4000;

export type Step = [Animation | null, number];
export type Illustration = {
  /** Paused entrance animations with their delay from the artwork entrance. */
  steps: Step[];
  /** Advances the timeline; elapsed is ms since the artwork entrance began. */
  tick: (elapsed: number, visible: boolean) => void;
};
export type Choreography = (kit: MotionKit, svg: SVGSVGElement) => Illustration;
type Shape = SVGElement | HTMLElement;
type Box = { x: number; y: number; width: number; height: number };

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 4;
export const mix = (from: number, to: number, t: number) => from + (to - from) * t;

export function svgNode<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number> = {}) {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, `${value}`));
  return node;
}

/* ------------------------------------------------------------- inlining */

/**
 * Inlines the raw SVG next to its static image and runs the choreography.
 * Any failure (network, timeout, changed artwork) restores the image and
 * resolves to null, so the caller can play the plain entrance instead.
 */
export async function inlineIllustration(
  kit: MotionKit, image: HTMLImageElement | null, source: string, choreograph: Choreography,
): Promise<Illustration | null> {
  if (!image) return null;
  const abort = new AbortController();
  const timeout = window.setTimeout(() => abort.abort(), FETCH_TIMEOUT);
  kit.addCleanup(() => { window.clearTimeout(timeout); abort.abort(); });
  let markup = "";
  try {
    const response = await fetch(source, { cache: "force-cache", signal: abort.signal });
    if (!response.ok) return null;
    markup = await response.text();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
  if (kit.isDisposed()) return null;
  const parsed = new DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
  if (parsed.nodeName.toLowerCase() !== "svg") return null;
  const svg = document.importNode(parsed, true) as unknown as SVGSVGElement;
  // Keep the image's own classes and size so layout does not move.
  svg.setAttribute("class", `${image.className} live-art`.trim());
  if (image.alt) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", image.alt);
  } else svg.setAttribute("aria-hidden", "true");
  if (!image.hasAttribute("width")) {
    svg.removeAttribute("width");
    svg.removeAttribute("height");
  }
  image.after(svg);
  const display = image.style.display;
  const restore = () => { svg.remove(); image.style.display = display; };
  image.style.display = "none";
  try {
    const illustration = choreograph(kit, svg);
    kit.addCleanup(restore);
    return illustration;
  } catch (error) {
    // The drawing no longer matches its map: stay static rather than half-animated.
    console.warn(`Live illustration ${source}:`, error);
    restore();
    return null;
  }
}

/* -------------------------------------------------------------- artwork */

/** Index a flat Figma export by geometry. Boxes are read once, before any change. */
export function readArtwork(svg: SVGSVGElement) {
  const leaves = Array.from(svg.querySelectorAll<SVGGeometryElement>("rect, path, circle"))
    .filter((element) => !element.closest("defs"))
    .map((element) => {
      const box = element.getBBox();
      const shift = element.transform.baseVal.consolidate()?.matrix;
      return { element, x: box.x + (shift?.e ?? 0), y: box.y + (shift?.f ?? 0), width: box.width, height: box.height };
    });
  // Figma wraps every auto-layout frame in a clip of its exact size, which would
  // cut parts off as soon as they move. Only page-sized frames really crop.
  svg.querySelectorAll<SVGGElement>("g[clip-path]").forEach((frame) => {
    const box = frame.getBBox();
    if (box.width < 400 || box.height < 250) frame.removeAttribute("clip-path");
  });
  const taken = new Set<Element>();

  /** The free shape whose box starts at (x, y). Throws when the artwork changed. */
  const at = (tag: "rect" | "path" | "circle", x: number, y: number, tolerance = 0.8) => {
    const leaf = leaves.find((item) => !taken.has(item.element) && item.element.tagName === tag
      && Math.abs(item.x - x) < tolerance && Math.abs(item.y - y) < tolerance);
    if (!leaf) throw new Error(`no ${tag} at ${x}, ${y}`);
    taken.add(leaf.element);
    return leaf.element;
  };
  /** Free shapes centred inside a region, in paint order. */
  const within = (x0: number, y0: number, x1: number, y1: number) => {
    const found = leaves.filter((item) => {
      const cx = item.x + item.width / 2, cy = item.y + item.height / 2;
      return !taken.has(item.element) && cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
    }).map((item) => item.element);
    if (!found.length) throw new Error(`nothing inside ${x0}, ${y0}, ${x1}, ${y1}`);
    found.forEach((element) => taken.add(element));
    return found;
  };
  /** Wraps shapes in a named part at the position of the first one. */
  const group = (name: string, elements: Element[]) => {
    const part = svgNode("g", { "data-part": name });
    elements[0].before(part);
    part.append(...elements);
    return part;
  };
  const boxOf = (element: Element): Box => {
    const leaf = leaves.find((item) => item.element === element);
    if (!leaf) throw new Error("unknown shape");
    return leaf;
  };
  return { at, within, group, boxOf };
}

/* ---------------------------------------------------------- frame recipes */

export const rise = (distance: number): Keyframe[] => [
  { opacity: 0, transform: `translateY(${distance}px)` }, { opacity: 1, transform: "translateY(0px)" }];
export const slide = (distance: number): Keyframe[] => [
  { opacity: 0, transform: `translateX(${distance}px)` }, { opacity: 1, transform: "translateX(0px)" }];
export const pop = (from = 0.5): Keyframe[] => [
  { opacity: 0, transform: `scale(${from})` }, { opacity: 1, transform: "scale(1)" }];
export const growX: Keyframe[] = [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }];
export const growY: Keyframe[] = [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }];
/** Reveals text left to right; the slack keeps descenders and strokes uncut. */
export const wipe: Keyframe[] = [{ clipPath: "inset(-4px 101% -4px 0px)" }, { clipPath: "inset(-4px -4px -4px 0px)" }];
export const windowRise: Keyframe[] = [
  { opacity: 0, transform: "translateY(36px) scale(0.965)" }, { opacity: 1, transform: "translateY(0px) scale(1)" }];

/* ------------------------------------------------------------- director */

type Enter = { at: number; step?: number; duration?: number; easing?: string; origin?: string };
type Tween = { at: number; duration: number; ease: (t: number) => number; update: (t: number) => void };
type Loop = { at: number; length: number; cues: Array<[number, () => void]>; frame?: (time: number) => void };

export function createDirector(kit: MotionKit) {
  const steps: Step[] = [];
  const tweens: Tween[] = [];
  const cues: Array<[number, () => void]> = [];
  const active = new Set<Animation>();
  const rest = new WeakMap<Element, string>();
  let loop: Loop | undefined;
  let now = 0;
  let last = 0;
  let loopTime = 0;
  let nextCue = 0;
  kit.addCleanup(() => { active.forEach((animation) => animation.cancel()); active.clear(); });

  /** Adds an entrance for one part or a staggered list. */
  const enter = (target: Element | Element[], frames: Keyframe[] | ((index: number) => Keyframe[]), timing: Enter) => {
    (Array.isArray(target) ? target : [target]).forEach((element, index) => {
      if (timing.origin) kit.setStyle(element as Shape, "transform-origin", timing.origin);
      steps.push([
        kit.prepare(element, typeof frames === "function" ? frames(index) : frames, { duration: timing.duration ?? 800, easing: timing.easing ?? EXPO }),
        timing.at + index * (timing.step ?? 0),
      ]);
    });
  };

  /** Draws an outline. A normalised length avoids measuring paths; round caps need the gap. */
  const draw = (target: SVGGeometryElement | SVGGeometryElement[], timing: Enter) => {
    const list = Array.isArray(target) ? target : [target];
    const lengths = list.map((element) => element.getTotalLength());
    enter(list, (index) => {
      const length = lengths[index];
      return [
        { strokeDasharray: `${length} ${length + 12}`, strokeDashoffset: `${length + 6}`, opacity: 0 },
        { strokeDasharray: `${length} ${length + 12}`, strokeDashoffset: `${length * 0.98}`, opacity: 1, offset: 0.02 },
        { strokeDasharray: `${length} ${length + 12}`, strokeDashoffset: "0", opacity: 1 },
      ];
    }, { easing: IN_OUT, ...timing });
  };

  /** A short animation that starts and ends at rest; tracked for disposal. */
  const play = (element: Element, frames: Keyframe[], duration: number, easing = "ease-out", delay = 0) => {
    if (kit.isDisposed()) return;
    const animation = element.animate(frames, { duration, easing, delay, fill: "backwards" });
    active.add(animation);
    animation.onfinish = () => active.delete(animation);
  };

  /** Moves a part to a new resting transform. */
  const glide = (element: Shape, transform: string, duration: number, easing = IN_OUT) => {
    const from = rest.get(element) ?? "translate(0px, 0px)";
    rest.set(element, transform);
    kit.setStyle(element, "transform", transform);
    if (duration) play(element, [{ transform: from }, { transform }], duration, easing);
  };

  /** Moves a part to a new resting opacity. */
  const fade = (element: Shape, opacity: number, duration = 300) => {
    const from = element.style.opacity || element.getAttribute("opacity") || "1";
    kit.setStyle(element, "opacity", `${opacity}`);
    play(element, [{ opacity: from }, { opacity }], duration);
  };
  /** Recolours a filled shape. */
  const tint = (element: Shape, fill: string, duration = 300) => {
    const from = element.style.fill || element.getAttribute("fill") || fill;
    kit.setStyle(element, "fill", fill);
    play(element, [{ fill: from }, { fill }], duration);
  };

  /** Per-frame value for things transforms cannot express. Relative to the entrance. */
  const tween = (at: number, duration: number, update: (t: number) => void, ease = easeInOut) => {
    update(0);
    tweens.push({ at, duration, ease, update });
  };
  /** The same, starting now (for loops). */
  const tweenNow = (duration: number, update: (t: number) => void, ease = easeInOut) => {
    tweens.push({ at: now, duration, ease, update });
  };

  /** One action during the entrance, in ms from its start. */
  const cue = (at: number, run: () => void) => { cues.push([at, run]); };

  /**
   * Counts to an outlined number: live text of the same face stands in while it
   * runs, then the original glyphs return. Returns a player for loops.
   */
  const counter = (glyphs: SVGGraphicsElement, options: {
    format: (value: number) => string; to: number; size: number; weight?: number; anchor?: "start" | "middle" | "end"; baseline?: number;
  }) => {
    const box = glyphs.getBBox();
    const anchor = options.anchor ?? "start";
    const text = svgNode("text", {
      x: anchor === "start" ? box.x : anchor === "middle" ? box.x + box.width / 2 : box.x + box.width,
      y: options.baseline ?? box.y + box.height,
      "text-anchor": anchor, fill: glyphs.getAttribute("fill") ?? "currentColor",
      "font-size": options.size, "font-weight": options.weight ?? 500, "font-family": "Space Grotesk, Arial, sans-serif",
      "aria-hidden": "true", visibility: "hidden",
    });
    glyphs.after(text);
    /** Live text, or the original glyphs when value is null. */
    const set = (value: string | null) => {
      text.setAttribute("visibility", value === null ? "hidden" : "visible");
      glyphs.setAttribute("visibility", value === null ? "visible" : "hidden");
      if (value !== null) text.textContent = value;
    };
    const show = (value: number, finished: boolean) => set(finished ? null : options.format(value));
    return {
      text, set,
      enter: (from: number, at: number, duration: number) =>
        tween(at, duration, (t) => show(mix(from, options.to, t), t >= 1), easeOut),
      replay: (path: (t: number) => number, duration: number) =>
        tweenNow(duration, (t) => show(path(t), t >= 1), (t) => t),
    };
  };

  /** Runs once on mouse enter. Touch and keyboard users miss nothing essential. */
  const hover = (element: Shape, run: (inside: boolean) => void) => {
    const listen = (event: Event) => {
      if ((event as PointerEvent).pointerType === "mouse") run(event.type === "pointerenter");
    };
    element.addEventListener("pointerenter", listen);
    element.addEventListener("pointerleave", listen);
    kit.addCleanup(() => {
      element.removeEventListener("pointerenter", listen);
      element.removeEventListener("pointerleave", listen);
    });
  };

  const setLoop = (value: Loop) => {
    loop = { ...value, cues: [...value.cues].sort((a, b) => a[0] - b[0]) };
  };

  const tick = (elapsed: number, visible: boolean) => {
    now = elapsed;
    // The loop clock only counts visible time, so it resumes where it stopped.
    const delta = clamp(elapsed - last, 0, 100);
    last = elapsed;
    if (!visible) return;
    for (let index = tweens.length - 1; index >= 0; index -= 1) {
      const item = tweens[index];
      if (elapsed < item.at) continue;
      const t = Math.min(1, (elapsed - item.at) / item.duration);
      item.update(t >= 1 ? 1 : item.ease(t));
      if (t >= 1) tweens.splice(index, 1);
    }
    for (let index = cues.length - 1; index >= 0; index -= 1) {
      if (elapsed >= cues[index][0]) cues.splice(index, 1)[0][1]();
    }
    if (!loop || elapsed < loop.at) return;
    loopTime += delta;
    if (loopTime >= loop.length) { loopTime -= loop.length; nextCue = 0; }
    while (nextCue < loop.cues.length && loop.cues[nextCue][0] <= loopTime) {
      loop.cues[nextCue][1]();
      nextCue += 1;
    }
    loop.frame?.(loopTime);
  };

  return { steps, tick, enter, draw, play, glide, fade, tint, tween, tweenNow, cue, counter, hover, loop: setLoop };
}

export type Director = ReturnType<typeof createDirector>;

/* --------------------------------------------------------------- cursor */

/** The same pointer drawn in the editor artworks, for a drawing that has none. */
export const drawCursor = (x: number, y: number) => svgNode("path", {
  d: `M${x} ${y}v20.1l5.4-5.4 4 9 4-1.7-4-8.9h7.6z`,
  fill: "#F7F3F0", stroke: "#050506", "stroke-width": 1.16, "stroke-linejoin": "round",
});

/**
 * A cursor whose x and y run on different easings, which bends its path the way
 * a hand does. It sits above everything and never takes pointer events.
 */
export function createCursor(kit: MotionKit, director: Director, svg: SVGSVGElement, shape: SVGGraphicsElement, tip: [number, number], accent = "#F82B93") {
  const horizontal = svgNode("g", { "pointer-events": "none" });
  const vertical = svgNode("g");
  const ripple = svgNode("circle", { r: 16, fill: "none", stroke: accent, "stroke-width": 1.5, opacity: 0 });
  ripple.style.setProperty("vector-effect", "non-scaling-stroke");
  const pressed = svgNode("g");
  pressed.append(shape);
  vertical.append(ripple, pressed);
  horizontal.append(vertical);
  svg.append(horizontal);
  ripple.setAttribute("cx", `${tip[0]}`);
  ripple.setAttribute("cy", `${tip[1]}`);
  kit.setStyle(pressed, "transform-origin", "left top");
  kit.setStyle(shape, "transform-origin", "left top");

  const place = (x: number, y: number) => {
    director.glide(horizontal, `translate(${(x - tip[0]).toFixed(2)}px, 0px)`, 0);
    director.glide(vertical, `translate(0px, ${(y - tip[1]).toFixed(2)}px)`, 0);
  };
  const moveTo = (x: number, y: number, duration = 900) => {
    director.glide(horizontal, `translate(${(x - tip[0]).toFixed(2)}px, 0px)`, duration, "cubic-bezier(0.62, 0, 0.2, 1)");
    director.glide(vertical, `translate(0px, ${(y - tip[1]).toFixed(2)}px)`, duration, "cubic-bezier(0.36, 0.2, 0.12, 1)");
  };
  const click = () => {
    director.play(ripple, [{ opacity: 0.9, transform: "scale(0.12)" }, { opacity: 0, transform: "scale(1)" }], 650);
    director.play(pressed, [{ transform: "scale(1)" }, { transform: "scale(0.82)" }, { transform: "scale(1)" }], 260);
  };
  /** Travels in from an offset and lands where the artwork placed it. */
  const enter = (dx: number, dy: number, at: number, duration = 1500) => director.enter(shape, [
    { opacity: 0, transform: `translate(${dx}px, ${dy}px)` },
    { opacity: 1, transform: "translate(0px, 0px)", offset: 0.85 },
    { opacity: 1, transform: "translate(0px, 0px) scale(0.82)", offset: 0.93 },
    { opacity: 1, transform: "translate(0px, 0px) scale(1)" },
  ], { at, duration });
  return { place, moveTo, click, enter, shape };
}

export const bump = (scale = 1.12): Keyframe[] => [{ transform: "scale(1)" }, { transform: `scale(${scale})` }, { transform: "scale(1)" }];
export const press: Keyframe[] = [{ transform: "scale(1)" }, { transform: "scale(0.92)" }, { transform: "scale(1)" }];

/** Direction each visible face of an isometric cube travels when it opens. */
export const FACE_NORMALS = { top: [0, -1], left: [-0.87, 0.5], right: [0.87, 0.5] } as const;
export type CubeFaces = { top: SVGGraphicsElement; left: SVGGraphicsElement; right: SVGGraphicsElement };
const SIDES = ["top", "left", "right"] as const;
export const facesOf = (cube: CubeFaces) => SIDES.map((side) => cube[side]);

/** Faces arrive along their normals, so the cube closes instead of appearing. */
export const closeCube = (distance: number) => (index: number): Keyframe[] => {
  const [x, y] = FACE_NORMALS[SIDES[index]];
  return [
    { opacity: 0, transform: `translate(${x * distance}px, ${y * distance}px)` },
    { opacity: 1, transform: "translate(0px, 0px)" },
  ];
};
/** Opens a cube and lets it close again. */
export const breatheCube = (director: Director, cube: CubeFaces, distance: number, duration = 1100) =>
  facesOf(cube).forEach((face, index) => {
    const [x, y] = FACE_NORMALS[SIDES[index]];
    director.play(face, [
      { transform: "translate(0px, 0px)", easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      { transform: `translate(${x * distance}px, ${y * distance}px)`, offset: 0.4, easing: SPRING },
      { transform: "translate(0px, 0px)" },
    ], duration);
  });
