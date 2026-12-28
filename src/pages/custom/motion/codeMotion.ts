import { IN_OUT, SPRING } from "../../../lib/motion/kit";
import {
  FACE_NORMALS, closeCube, createCursor, createDirector, facesOf, growX, pop, press, readArtwork, slide, svgNode, windowRise, wipe,
  type Choreography, type CubeFaces,
} from "../../../lib/motion/illustration";

/**
 * Custom build: code is typed and the product assembles from it line by line;
 * Deploy runs the terminal. Geometry: /custom-app-editor.svg, 0 0 665 449.
 */
const PINK = "#F02473";
const MUTED = "#C7CCD6";
const CHAR = 16; // ms per typed character
// [x, y, characters] for each outlined line of code.
const LINES = [
  [216.4, 132, 21], [229.1, 152, 19], [241.8, 172, 19], [254, 192, 14], [242.3, 212.1, 15], [254.6, 232, 16], [242.4, 252.1, 5],
] as const;
const COMMAND = 21;
const TYPE_START = 1000;
const TYPE_TOTAL = LINES.reduce((sum, line) => sum + line[2], 0) * CHAR;
const lineStart = (index: number) => TYPE_START + LINES.slice(0, index).reduce((sum, line) => sum + line[2], 0) * CHAR;
const HOME: [number, number] = [285, 244];

export const codeMotion: Choreography = (kit, svg) => {
  const art = readArtwork(svg);
  const d = createDirector(kit);

  /* --------------------------------------------------------------- parts */
  art.at("rect", 0, 0);
  art.at("path", 0, 0);
  const dots = [12.4, 24.9, 37.4].map((x) => art.at("circle", x, 11.3));
  const title = art.at("path", 59.5, 10.8);
  const deploy = art.group("deploy", [art.at("rect", 588.4, 5.4), art.at("path", 599.8, 10.6)]);
  const sidebar = art.at("rect", 0, 31);
  const labels = [[19.3, 54.8], [19.3, 85.9], [19.2, 116.9], [18.8, 147.9], [19.1, 178.7]].map(([x, y]) => art.at("path", x, y));
  art.at("rect", 162.6, 54.2); // editor surface
  const strip = art.at("rect", 162.6, 54.2);
  const tab = art.at("path", 183.3, 100.6);
  const numbers = art.at("path", 185.1, 135.4);
  const lines = LINES.map(([x, y]) => art.at("path", x, y));
  const lineBoxes = lines.map((line) => art.boxOf(line));
  const rule = art.at("rect", 162.6, 337.2);
  const terminalTabs = art.at("path", 163.5, 353.6);
  const command = art.at("path", 448.9, 374.9);
  const commandBox = art.boxOf(command);
  const result = art.at("path", 447.5, 394.5);
  const cube: CubeFaces = { top: art.at("path", 494, 113), left: art.at("path", 494, 140.5), right: art.at("path", 544, 140.5) };
  const cursor = createCursor(kit, d, svg, art.at("path", 285, 244), HOME);

  // The skeleton the faces are mounted on; hidden behind them once closed.
  const wire = svgNode("path", {
    d: "M544 113L594 140.5V195.5L544 223L494 195.5V140.5ZM494 140.5L544 168L594 140.5M544 168V223",
    fill: "none", stroke: "#FF2899", "stroke-width": 1.2, "stroke-linejoin": "round",
  });
  cube.top.before(wire);
  const activeLine = svgNode("rect", { x: 176, y: LINES[0][1] - 5, width: 254, height: 19, rx: 3, fill: PINK, "fill-opacity": 0.08, opacity: 0 });
  numbers.before(activeLine);
  const caretFor = (box: { x: number; y: number }) => {
    const caret = svgNode("rect", { x: box.x + 2, y: box.y - 1, width: 1.6, height: 11, fill: PINK, opacity: 0 });
    lines[0].before(caret);
    return caret;
  };
  const carets = lineBoxes.map(caretFor);
  const commandCaret = caretFor(commandBox);
  command.before(commandCaret);
  const caretFrames = (width: number): Keyframe[] => [
    { opacity: 0, transform: "translateX(0px)" }, { opacity: 1, offset: 0.001 }, { opacity: 1, offset: 0.999 }, { opacity: 0, transform: `translateX(${width}px)` }];
  const typed = (characters: number) => `steps(${characters}, end)`;

  /* ------------------------------------------------------------ entrance */
  d.enter(svg, windowRise, { at: 0, duration: 1300 });
  d.enter(dots, pop(0), { at: 200, step: 60, duration: 600, easing: SPRING });
  d.enter(title, wipe, { at: 320 });
  d.enter(deploy, pop(0.6), { at: 480, easing: SPRING });
  d.enter(sidebar, slide(-40), { at: 300, duration: 900 });
  d.enter(labels, slide(-18), { at: 450, step: 70 });
  d.enter(strip, growX, { at: 650, easing: IN_OUT, origin: "left center" });
  d.enter(tab, wipe, { at: 800 });
  d.enter(numbers, [{ clipPath: "inset(-2px -2px 100% -2px)" }, { clipPath: "inset(-2px -2px -2px -2px)" }],
    { at: TYPE_START - 60, duration: TYPE_TOTAL, easing: typed(7) });
  lines.forEach((line, index) => {
    const characters = LINES[index][2];
    d.enter(line, wipe, { at: lineStart(index), duration: characters * CHAR, easing: typed(characters) });
    d.enter(carets[index], caretFrames(lineBoxes[index].width), { at: lineStart(index), duration: characters * CHAR, easing: typed(characters) });
  });
  d.draw(wire, { at: TYPE_START, duration: 1500 });
  // One face is mounted as each of these lines is finished.
  [[0, 2], [1, 4], [2, 5]].forEach(([face, line]) =>
    d.enter(facesOf(cube)[face], closeCube(46)(face), { at: lineStart(line + 1) - 60, duration: 900 }));
  d.enter(rule, growX, { at: 1300, duration: 900, easing: IN_OUT, origin: "left center" });
  d.enter(terminalTabs, wipe, { at: 1500, duration: 900 });
  cursor.enter(-70, 130, 1300, 1400);
  d.enter(command, wipe, { at: 3750, duration: COMMAND * 28, easing: typed(COMMAND) });
  d.enter(commandCaret, caretFrames(commandBox.width), { at: 3750, duration: COMMAND * 28, easing: typed(COMMAND) });
  d.enter(result, wipe, { at: 4550, duration: 900 });
  // The first press of Deploy belongs to the entrance: it starts the terminal.
  d.cue(2750, () => cursor.moveTo(622, 18, 850));
  d.cue(3600, () => { cursor.click(); d.play(deploy, press, 420); });

  /* ---------------------------------------------------------------- loop */
  const activate = (active: number[]) => labels.forEach((label, index) => {
    const fill = active.includes(index) ? PINK : MUTED;
    if ((label.style.fill || label.getAttribute("fill")) !== fill) d.tint(label, fill);
  });
  const retype = (line: Element, caret: Element, width: number, characters: number, pace: number) => {
    d.play(line, wipe, characters * pace, typed(characters));
    d.play(caret, caretFrames(width), characters * pace, typed(characters));
  };
  const focusLine = (index: number) => d.glide(activeLine, `translate(0px, ${(LINES[index][1] - LINES[0][1]).toFixed(1)}px)`, 380, "cubic-bezier(0.16, 1, 0.3, 1)");
  const openCube = (distance: number, duration: number, easing: string) => facesOf(cube).forEach((face, index) => {
    const [x, y] = FACE_NORMALS[(["top", "left", "right"] as const)[index]];
    d.glide(face, `translate(${(x * distance).toFixed(1)}px, ${(y * distance).toFixed(1)}px)`, duration, easing);
  });
  d.loop({
    at: 6200,
    length: 13200,
    cues: [
      // Review: the active line walks down the function.
      [0, () => { cursor.moveTo(388, 140, 900); focusLine(0); d.fade(activeLine, 1); }],
      ...[1, 2, 3, 4, 5].map((line): [number, () => void] => [900 + line * 420, () => { focusLine(line); cursor.moveTo(388, LINES[line][1] + 8, 380); }]),
      // Edit line 6: each argument wakes its own service in the sidebar.
      [3500, () => { cursor.click(); retype(lines[5], carets[5], lineBoxes[5].width, 16, 85); }],
      [3950, () => activate([1])],
      [4450, () => activate([1, 2])],
      [4860, () => activate([1, 2, 3])],
      // Ship it: the cube opens to its frame while the build runs.
      [5500, () => cursor.moveTo(622, 18, 1000)],
      [6550, () => {
        cursor.click();
        d.play(deploy, press, 420);
        d.fade(result, 0, 200);
        retype(command, commandCaret, commandBox.width, COMMAND, 45);
        openCube(20, 900, "cubic-bezier(0.16, 1, 0.3, 1)");
      }],
      [8000, () => {
        d.fade(result, 1, 10);
        d.play(result, wipe, 800, "cubic-bezier(0.16, 1, 0.3, 1)");
        openCube(0, 900, SPRING);
      }],
      [9300, () => cursor.moveTo(HOME[0], HOME[1], 1100)],
      [10400, () => { activate([1]); d.fade(activeLine, 0, 500); }],
      [11000, () => d.play(carets[6], [{ opacity: 1 }, { opacity: 1, offset: 0.49 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], 550)],
    ],
  });
  return d;
};
