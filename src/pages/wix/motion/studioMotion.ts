import { IN_OUT, QUART, SPRING } from "../../../lib/motion/kit";
import {
  bump, closeCube, createCursor, createDirector, facesOf, growX, growY, mix, pop, press, readArtwork, rise, slide,
  svgNode, windowRise, wipe, type Choreography, type CubeFaces,
} from "../../../lib/motion/illustration";

/**
 * Wix Studio editor: direct manipulation. The heading is resized, a tile is
 * carried to a new slot, the cube snaps to a guide, one step is undone, and
 * the page is published. Geometry: /wix-studio-editor.svg, viewBox 0 0 665 449.
 */
const PINK = "#F82B93";
const MUTED = "#C4C2C7";
const TILE = "#C8C2C9";
const TILE_PITCH = 148.65;
const GUIDE_X = 619.4;
const CUBE_SNAP = 39.4;
const HEADING = { x: 178.8, y: 99.9, w: 261.7, h: 74.3 };

export const studioMotion: Choreography = (kit, svg) => {
  const art = readArtwork(svg);
  const d = createDirector(kit);

  /* --------------------------------------------------------------- parts */
  art.at("rect", 0, 0); // window
  art.at("rect", 0, 0); // bar
  const dots = [12.4, 24.9, 37.4].map((x) => art.at("circle", x, 11.3));
  const title = art.at("path", 59.3, 10.8);
  const publish = art.group("publish", [art.at("rect", 588.4, 5.4), art.at("path", 600, 10.6)]);
  const sidebar = art.at("rect", 0, 31);
  const labels = [[19.5, 55], [19.4, 85.9], [19.1, 116.7], [19.5, 147.9], [19.5, 178.9]].map(([x, y]) => art.at("path", x, y));
  const page = art.at("rect", 162.6, 54.2);
  const header = art.at("rect", 162.6, 54.2);
  const layer = page.parentElement as unknown as SVGGElement;
  const bars = [art.at("rect", 185.8, 108.4), art.at("rect", 185.8, 140.9)];
  const button = art.at("rect", 185.8, 184.3);
  const cube: CubeFaces = { top: art.at("path", 480, 108), left: art.at("path", 480, 135.5), right: art.at("path", 530, 135.5) };
  const cubePart = art.group("cube", facesOf(cube));
  const tiles = [185.8, 334.5, 483.1].map((x) => art.at("rect", x, 286.5));
  const tileParts = tiles.map((tile, index) => art.group(`tile-${index + 1}`, [tile]));
  const selection = art.at("rect", 178.8, 99.9);
  const handles = [[175, 96], [438.2, 96], [175, 171.9], [438.2, 171.9]].map(([x, y]) => art.at("rect", x, y));
  const toolbar = art.group("toolbar", art.within(178, 60, 339, 92));
  const undo = toolbar.lastElementChild!;
  const cursor = createCursor(kit, d, svg, art.at("path", 402.6, 154.9), [402.6, 154.85], PINK);
  // Tiles travel outside the page while they are thrown in, so lift them out of its clip.
  layer.after(tileParts[1], tileParts[2], tileParts[0]);

  const guide = svgNode("path", { d: `M${GUIDE_X} 96V400`, stroke: PINK, "stroke-width": 1, "stroke-dasharray": "4 3", opacity: 0 });
  const light = svgNode("rect", { x: 100, y: 54, width: 62, height: 372, fill: PINK, opacity: 0 });
  layer.append(guide, light);

  /* ------------------------------------------------------------ entrance */
  d.enter(svg, windowRise, { at: 0, duration: 1300 });
  d.enter(dots, pop(0), { at: 200, step: 60, duration: 600, easing: SPRING });
  d.enter(title, wipe, { at: 320 });
  d.enter(publish, pop(0.6), { at: 480, easing: SPRING });
  d.enter(sidebar, slide(-40), { at: 300, duration: 900 });
  d.enter(labels, slide(-18), { at: 420, step: 70 });
  d.enter(page, growY, { at: 560, duration: 950, easing: IN_OUT, origin: "center top" });
  d.enter(header, growX, { at: 900, duration: 700, easing: IN_OUT, origin: "left center" });
  d.enter(tiles, (index) => [
    { opacity: 0, transform: `translate(${-150 - index * TILE_PITCH}px, ${-190 + index * 26}px) scale(0.24, 0.12)`, fill: PINK },
    { opacity: 1, transform: `translate(${-120 - index * TILE_PITCH * 0.8}px, ${-150 + index * 20}px) scale(0.36, 0.26)`, fill: PINK, offset: 0.22 },
    { opacity: 1, transform: "translate(0px, 0px) scale(1)", fill: TILE },
  ], { at: 1100, step: 130, duration: 1100, easing: "cubic-bezier(0.3, 1.18, 0.5, 1)" });
  d.enter(bars, growX, { at: 1350, step: 120, origin: "left center" });
  d.enter(button, pop(), { at: 1600, easing: SPRING });
  d.enter(facesOf(cube), closeCube(34), { at: 1450, step: 90, duration: 1200 });
  d.draw(selection, { at: 2000, duration: 700 });
  d.enter(handles, pop(0), { at: 2250, step: 50, duration: 600, easing: SPRING });
  d.enter(toolbar, rise(8), { at: 2350, duration: 700, easing: SPRING });
  cursor.enter(120, 170, 1000);

  /* ---------------------------------------------------------------- loop */
  const select = (x: number, y: number, w: number, h: number) => {
    Object.entries({ x, y, width: w, height: h }).forEach(([key, value]) => selection.setAttribute(key, value.toFixed(2)));
    handles.forEach((handle, index) => {
      handle.setAttribute("x", (x + (index % 2 ? w : 0) - 3.1).toFixed(2));
      handle.setAttribute("y", (y + (index > 1 ? h : 0) - 3.1).toFixed(2));
    });
  };
  /** The outline is redrawn around whatever has just been picked. */
  const pick = (x: number, y: number, w: number, h: number) => {
    select(x, y, w, h);
    const length = 2 * (w + h);
    d.play(selection, [
      { strokeDasharray: `${length}`, strokeDashoffset: `${length}` },
      { strokeDasharray: `${length}`, strokeDashoffset: "0" },
    ], 420, IN_OUT);
    handles.forEach((handle, index) => d.play(handle, pop(0), 380, SPRING, 160 + index * 40));
  };
  const activate = (active: number) => labels.forEach((label, index) => {
    const fill = index === active ? PINK : MUTED;
    if ((label.style.fill || label.getAttribute("fill")) !== fill) d.tint(label, fill);
  });

  // Dragging the corner scales the type and pulls the button up with it.
  const resize = (k: number) => {
    select(HEADING.x, HEADING.y, HEADING.w * k, HEADING.h * k);
    [[8.5, 247.8], [41, 185.8]].forEach(([offset, width], index) => {
      bars[index].setAttribute("y", (HEADING.y + offset * k).toFixed(2));
      bars[index].setAttribute("height", (26.3 * k).toFixed(2));
      bars[index].setAttribute("width", (width * k).toFixed(2));
    });
    d.glide(button, `translate(0px, ${(HEADING.h * (k - 1)).toFixed(2)}px)`, 0);
    cursor.place(HEADING.x + HEADING.w * k, HEADING.y + HEADING.h * k);
  };
  const carryTile = (t: number) => {
    const x = TILE_PITCH * 2 * t;
    const y = -16 * Math.sin(Math.PI * Math.min(1, t));
    d.glide(tileParts[0], `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`, 0);
    select(185.8 + x, 286.5 + y, 136.3, 108.4);
    cursor.place(254 + x, 341 + y);
  };
  const carryCube = (t: number) => {
    const x = CUBE_SNAP * t;
    d.glide(cubePart, `translate(${x.toFixed(2)}px, 0px)`, 0);
    select(480 + x, 108, 100, 110);
    cursor.place(531 + x, 164);
  };

  d.loop({
    at: 4000,
    length: 14600,
    cues: [
      // 1. Resize the heading from its corner.
      [0, () => cursor.moveTo(HEADING.x + HEADING.w, HEADING.y + HEADING.h, 800)],
      [900, () => { cursor.click(); d.tweenNow(900, (t) => resize(mix(1, 0.74, t))); }],
      [1950, () => d.tweenNow(800, (t) => resize(mix(0.74, 1, t)))],
      // 2. Carry the first tile to the last slot; the others make room.
      [2950, () => cursor.moveTo(254, 341, 900)],
      [3900, () => { cursor.click(); activate(2); d.tint(tiles[0], "#F6AFD1"); pick(185.8, 286.5, 136.3, 108.4); }],
      [4400, () => d.tweenNow(1500, carryTile)],
      [4900, () => d.glide(tileParts[1], `translate(${-TILE_PITCH}px, 0px)`, 700, "cubic-bezier(0.34, 1.3, 0.64, 1)")],
      [5300, () => d.glide(tileParts[2], `translate(${-TILE_PITCH}px, 0px)`, 700, "cubic-bezier(0.34, 1.3, 0.64, 1)")],
      [6050, () => { cursor.click(); d.play(tiles[0], bump(1.03), 400); d.tint(tiles[0], TILE, 700); }],
      // The three tiles look the same again, so returning them home is invisible.
      [7000, () => tileParts.forEach((part) => d.glide(part, "translate(0px, 0px)", 0))],
      // 3. Move the cube until it lines up with the column edge.
      [7050, () => cursor.moveTo(531, 164, 900)],
      [7980, () => { cursor.click(); activate(1); pick(480, 108, 100, 110); }],
      [8450, () => d.tweenNow(1000, carryCube)],
      [9400, () => d.play(guide, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], 1300)],
      // 4. Undo from the toolbar.
      [10150, () => cursor.moveTo(319, 77, 900)],
      [11050, () => {
        cursor.click();
        d.play(undo, [{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }], 700, QUART);
        d.glide(cubePart, "translate(0px, 0px)", 700, SPRING);
        pick(HEADING.x, HEADING.y, HEADING.w, HEADING.h);
      }],
      // 5. Publish.
      [11750, () => cursor.moveTo(622, 18, 900)],
      [12650, () => {
        cursor.click();
        d.play(publish, press, 420);
        d.play(light, [{ opacity: 0.3, transform: "translateX(0px)" }, { opacity: 0.22, offset: 0.8 }, { opacity: 0, transform: "translateX(545px)" }], 1100, IN_OUT);
        facesOf(cube).forEach((face, index) => d.play(face, bump(1.05), 500, "ease-out", 520 + index * 30));
      }],
      [13500, () => cursor.moveTo(402.6, 154.85, 900)],
    ],
  });
  return d;
};
