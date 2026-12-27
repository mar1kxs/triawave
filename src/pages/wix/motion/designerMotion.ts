import { EXPO, IN_OUT, QUART, SPRING, type MotionKit } from "../../../lib/motion/kit";

const SVG_NS = "http://www.w3.org/2000/svg";
const DESIGNER_SOURCE = "/webflow-designer.svg";

type Box = { x: number; y: number; w: number; h: number };
type Target = { name: string; box: Box; cursor: [number, number]; label: boolean };

// Coordinates come from /webflow-designer.svg (viewBox 0 0 707 499).
const CURSOR_TIP: [number, number] = [370, 179];
const HEADING_BOX: Box = { x: 180.75, y: 125.75, w: 222.5, h: 70.5 };
const TARGETS: Target[] = [
  { name: "heading", box: HEADING_BOX, cursor: CURSOR_TIP, label: true },
  { name: "button", box: { x: 181.75, y: 236.75, w: 100.5, h: 32.5 }, cursor: [262, 258], label: false },
  { name: "cube", box: { x: 423.75, y: 118.75, w: 93.5, h: 102.5 }, cursor: [492, 196], label: false },
  { name: "card", box: { x: 295.75, y: 298.75, w: 114.5, h: 100.5 }, cursor: [372, 362], label: false },
];

const num = (element: Element, name: string) => Number.parseFloat(element.getAttribute(name) ?? "NaN");
const near = (a: number, b: number) => Math.abs(a - b) < 0.6;

/**
 * Replaces the static designer image with the same SVG inline (desktop only),
 * so its panels, canvas blocks, selection and cursor can be choreographed.
 * Resolves to the intro animations, or null if the SVG cannot be inlined.
 */
export async function inlineDesigner(kit: MotionKit, wrapper: HTMLElement) {
  const image = wrapper.querySelector<HTMLImageElement>(":scope > img");
  if (!image) return null;
  // The unoptimised source keeps the element structure the choreography maps.
  let markup = "";
  try {
    const response = await fetch(DESIGNER_SOURCE, { cache: "force-cache" });
    if (!response.ok) return null;
    markup = await response.text();
  } catch {
    return null;
  }
  if (kit.isDisposed()) return null;
  const parsed = new DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
  if (parsed.nodeName.toLowerCase() !== "svg") return null;
  const svg = document.importNode(parsed, true) as unknown as SVGSVGElement;
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.classList.add("wf-designer");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", image.alt);
  image.after(svg);
  kit.setStyle(image, "display", "none");
  kit.addCleanup(() => svg.remove());
  return choreograph(kit, svg);
}

function choreograph(kit: MotionKit, svg: SVGSVGElement) {
  const layer = svg.querySelector<SVGGElement>("g[clip-path]") ?? svg;
  const nodes = Array.from(layer.children) as SVGGraphicsElement[];
  const boxes = new Map<Element, DOMRect>();
  nodes.forEach((node) => boxes.set(node, node.getBBox()));
  const centre = (node: Element) => {
    const box = boxes.get(node);
    return box ? [box.x + box.width / 2, box.y + box.height / 2] : [0, 0];
  };
  const rectAt = (x: number, y: number, extra?: (node: Element) => boolean) => nodes.find((node) =>
    node.tagName === "rect" && near(num(node, "x") || 0, x) && near(num(node, "y") || 0, y) && (!extra || extra(node)));

  // --- identify the parts of the drawing ---------------------------------
  const frame = nodes[0];
  const pageRect = rectAt(170, 67);
  const headingBars = [rectAt(186, 131), rectAt(186, 165)].filter(Boolean) as Element[];
  const selection = rectAt(180.75, 125.75);
  const handles = nodes.filter((node) => node.tagName === "rect" && num(node, "width") === 6.5);
  const labelRect = rectAt(180, 105);
  const labelText = nodes.find((node) => {
    if (node.tagName !== "path" || node.getAttribute("fill") !== "#0F0F12") return false;
    const [cx, cy] = centre(node);
    return cx > 180 && cx < 274 && cy > 105 && cy < 121;
  });
  const copyLines = [rectAt(186, 207), rectAt(186, 219)].filter(Boolean) as Element[];
  const button = rectAt(186, 241);
  const cube = nodes.find((node) => node.tagName === "g" && node !== layer);
  const cards = nodes.filter((node) => node.tagName === "rect" && num(node, "y") === 303);
  const cardLines = nodes.filter((node) => node.tagName === "rect" && num(node, "y") === 405);
  const pageNav = nodes.filter((node) => node.tagName === "rect" && (num(node, "y") === 81 || num(node, "y") === 83 || num(node, "y") === 78));
  const cursor = nodes.find((node) => node.tagName === "path" && (node.getAttribute("d") ?? "").startsWith("M370 179"));
  const classPill = nodes.filter((node) => node.tagName === "rect" && near(num(node, "x"), 573.5) && near(num(node, "y"), 79.5));
  const toggleKnob = nodes.find((node) => node.tagName === "circle" && num(node, "cx") === 674);
  const publish = rectAt(610, 8);

  if (!selection || !pageRect || !cursor || handles.length !== 4) return null;

  const special = new Set<Element | undefined>([frame, pageRect, selection, labelRect, labelText, button, cube, cursor, toggleKnob, publish,
    ...headingBars, ...handles, ...copyLines, ...cards, ...cardLines, ...pageNav, ...classPill]);
  const toolbar: Element[] = [];
  const navigator: Element[] = [];
  const stylePanel: Element[] = [];
  const panelShells: Element[] = [];
  nodes.forEach((node) => {
    if (special.has(node)) return;
    const box = boxes.get(node);
    if (!box) return;
    if (box.width >= 700 && box.height >= 490) return; // outer border
    const [cx, cy] = centre(node);
    if (box.height >= 400) panelShells.push(node);
    else if (cy < 40) toolbar.push(node);
    else if (cx < 150) navigator.push(node);
    else if (cx > 557) stylePanel.push(node);
  });

  // --- motion handles: wrap the parts that move after the intro ----------
  const wrap = (elements: Array<Element | undefined>) => {
    const group = document.createElementNS(SVG_NS, "g");
    const first = elements.find(Boolean);
    if (!first) return group;
    first.before(group);
    elements.forEach((element) => element && group.append(element));
    return group;
  };
  const labelGroup = wrap([labelRect, labelText]);
  const cursorGroup = wrap([cursor]);
  const ripple = document.createElementNS(SVG_NS, "circle");
  ripple.setAttribute("r", "12");
  ripple.setAttribute("fill", "none");
  ripple.setAttribute("stroke", "#FF1F85");
  ripple.setAttribute("stroke-width", "1.5");
  ripple.setAttribute("opacity", "0");
  cursorGroup.before(ripple);
  const origin = (elements: Array<Element | undefined>, value: string) =>
    elements.forEach((element) => element && kit.setStyle(element as SVGElement, "transform-origin", value));
  origin([...headingBars, ...copyLines, ...cardLines], "left center");
  origin([pageRect], "center top");
  origin([cursor], "left top");

  // --- intro (relative delays, played by the page engine) -----------------
  const steps: Array<[Animation | null, number]> = [];
  const add = (animation: Animation | null, delay: number) => steps.push([animation, delay]);
  const p = kit.prepare;

  add(p(svg, [
    { opacity: 0, transform: "translateY(36px) scale(0.965)" },
    { opacity: 1, transform: "translateY(0) scale(1)" },
  ], { duration: 1300 }), 0);
  toolbar.forEach((node, index) => add(p(node, [
    { opacity: 0, transform: "translateY(-10px)" },
    { opacity: 1, transform: "translateY(0)" },
  ], { duration: 700, easing: QUART }), 250 + index * 35));
  add(p(publish, [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "scale(1)" }], { duration: 800, easing: SPRING }), 520);
  panelShells.forEach((node) => add(p(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: QUART }), 300));
  navigator.forEach((node, index) => add(p(node, [
    { opacity: 0, transform: "translateX(-18px)" },
    { opacity: 1, transform: "translateX(0)" },
  ], { duration: 800 }), 480 + index * 45));
  stylePanel.forEach((node, index) => add(p(node, [
    { opacity: 0, transform: "translateX(18px)" },
    { opacity: 1, transform: "translateX(0)" },
  ], { duration: 800 }), 520 + index * 28));
  classPill.forEach((node) => add(p(node, [{ opacity: 0, transform: "scale(0.85)" }, { opacity: 1, transform: "scale(1)" }], { duration: 700, easing: SPRING }), 2200));
  add(p(toggleKnob, [{ transform: "translateX(-14px)" }, { transform: "translateX(0)" }], { duration: 600, easing: SPRING }), 2350);

  add(p(pageRect, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 950, easing: IN_OUT }), 600);
  pageNav.forEach((node, index) => add(p(node, [{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 600, easing: QUART }), 1150 + index * 50));
  headingBars.forEach((node, index) => add(p(node, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 800 }), 1250 + index * 140));
  copyLines.forEach((node, index) => add(p(node, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700 }), 1480 + index * 90));
  add(p(button, [{ opacity: 0, transform: "scale(0.5)" }, { opacity: 1, transform: "scale(1)" }], { duration: 900, easing: SPRING }), 1620);
  add(p(cube, [
    { opacity: 0, transform: "translateY(-50px) scale(0.6) rotate(-10deg)" },
    { opacity: 1, transform: "translateY(0) scale(1) rotate(0deg)" },
  ], { duration: 1200, easing: SPRING }), 1450);
  cards.forEach((node, index) => add(p(node, [{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 900 }), 1650 + index * 90));
  cardLines.forEach((node, index) => add(p(node, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 700 }), 1850 + index * 90));

  add(p(selection, [
    { strokeDasharray: "590", strokeDashoffset: "590" },
    { strokeDasharray: "590", strokeDashoffset: "0" },
  ], { duration: 700, easing: IN_OUT }), 2050);
  handles.forEach((node, index) => add(p(node, [{ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "scale(1)" }], { duration: 600, easing: SPRING }), 2300 + index * 50));
  add(p(labelGroup, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 600, easing: SPRING }), 2380);
  add(p(cursor, [
    { opacity: 0, transform: "translate(120px, 150px)" },
    { opacity: 1, transform: "translate(0px, 0px)", offset: 0.85 },
    { opacity: 1, transform: "translate(0px, 0px) scale(0.82)", offset: 0.93 },
    { opacity: 1, transform: "translate(0px, 0px) scale(1)" },
  ], { duration: 1500, easing: EXPO }), 1000);

  // --- idle loop: the cursor keeps selecting elements ---------------------
  const handleCorners = handles.map((handle) => [num(handle, "x") + 3.25, num(handle, "y") + 3.25]);
  const setBox = (box: Box) => {
    if (!selection) return;
    selection.setAttribute("x", box.x.toFixed(2));
    selection.setAttribute("y", box.y.toFixed(2));
    selection.setAttribute("width", box.w.toFixed(2));
    selection.setAttribute("height", box.h.toFixed(2));
    handles.forEach((handle, index) => {
      const [hx, hy] = handleCorners[index];
      const right = hx > HEADING_BOX.x + HEADING_BOX.w / 2;
      const bottom = hy > HEADING_BOX.y + HEADING_BOX.h / 2;
      handle.setAttribute("x", ((right ? box.x + box.w : box.x) - 3.25).toFixed(2));
      handle.setAttribute("y", ((bottom ? box.y + box.h : box.y) - 3.25).toFixed(2));
    });
    labelGroup.setAttribute("transform", `translate(${(box.x - HEADING_BOX.x).toFixed(2)} ${(box.y - HEADING_BOX.y).toFixed(2)})`);
  };
  const restore = () => {
    setBox(HEADING_BOX);
    labelGroup.removeAttribute("transform");
    labelGroup.style.removeProperty("opacity");
    cursorGroup.removeAttribute("transform");
    ripple.remove();
  };
  kit.addCleanup(restore);

  const MOVE = 900;
  const HOLD = 1700;
  let loopStart = 0;
  let index = 0;
  let from = TARGETS[0];
  let clicked = false;
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  const click = (x: number, y: number) => {
    ripple.setAttribute("cx", `${x}`);
    ripple.setAttribute("cy", `${y}`);
    ripple.animate([
      { opacity: 0.9, r: "2" },
      { opacity: 0, r: "16" },
    ], { duration: 650, easing: "ease-out" });
    cursor?.animate([{ transform: "scale(1)" }, { transform: "scale(0.82)" }, { transform: "scale(1)" }], { duration: 260, easing: "ease-out" });
    classPill[1]?.animate([{ strokeOpacity: 1, strokeWidth: 1 }, { strokeOpacity: 1, strokeWidth: 3 }, { strokeOpacity: 1, strokeWidth: 1 }], { duration: 500 });
    publish?.animate([{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], { duration: 500 });
  };

  const tick = (now: number, visible: boolean) => {
    if (!visible) return;
    if (!loopStart) loopStart = now;
    const to = TARGETS[(index + 1) % TARGETS.length];
    const elapsed = now - loopStart;
    if (elapsed < HOLD) return;
    const t = Math.min(1, (elapsed - HOLD) / MOVE);
    // The cursor leads; the selection follows once the click lands.
    const cx = from.cursor[0] + (to.cursor[0] - from.cursor[0]) * ease(Math.min(1, t * 1.25));
    const cy = from.cursor[1] + (to.cursor[1] - from.cursor[1]) * ease(Math.min(1, t * 1.25));
    cursorGroup.setAttribute("transform", `translate(${(cx - CURSOR_TIP[0]).toFixed(2)} ${(cy - CURSOR_TIP[1]).toFixed(2)})`);
    if (t > 0.8 && !clicked) {
      clicked = true;
      click(to.cursor[0], to.cursor[1]);
    }
    const s = clamp01((t - 0.8) / 0.2);
    setBox({
      x: from.box.x + (to.box.x - from.box.x) * s,
      y: from.box.y + (to.box.y - from.box.y) * s,
      w: from.box.w + (to.box.w - from.box.w) * s,
      h: from.box.h + (to.box.h - from.box.h) * s,
    });
    labelGroup.style.opacity = `${to.label ? s : from.label ? 1 - s : 0}`;
    if (t >= 1) {
      from = to;
      index = (index + 1) % TARGETS.length;
      loopStart = now;
      clicked = false;
    }
  };

  return { steps, tick };
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
