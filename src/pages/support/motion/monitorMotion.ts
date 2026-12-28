import { IN_OUT, QUART, SPRING } from "../../../lib/motion/kit";
import {
  bump, createDirector, growX, growY, mix, pop, readArtwork, rise, svgNode, windowRise, wipe, type Choreography,
} from "../../../lib/motion/illustration";

/**
 * Site monitor: a health check runs and everything comes back green, then the
 * dashboard idles quietly. No cursor: nobody has to touch anything.
 * Geometry: /site-monitor.svg, 0 0 771 556.
 */
const PINK = "#F82B93";
const SCORES = [100, 98, 96, 100];
const CARD_PITCH = 180.5;
const STATUS_PITCH = 241.55;
const AFTER = { full: 171.1, now: 55.1 };

export const monitorMotion: Choreography = (kit, svg) => {
  const art = readArtwork(svg);
  const d = createDirector(kit);

  /* --------------------------------------------------------------- parts */
  // The load-time card overlaps the dashboard, so it is claimed first.
  const plate = art.at("rect", 422, 316);
  const shadow = plate.parentElement as unknown as SVGGElement;
  const loadLabel = art.at("path", 442.6, 336.6);
  const loadTime = art.at("path", 442.5, 361.9);
  const badge = art.group("saving", art.within(528, 367, 570, 388));
  const beforeRow = [art.at("path", 442.5, 413), art.at("path", 681.7, 412.1)];
  const beforeTrack = art.at("rect", 493, 413.1);
  const beforeBar = art.at("rect", 493, 413.1);
  const afterRow = [art.at("path", 442.2, 434.1), art.at("path", 683.1, 433.2)];
  const afterTrack = art.at("rect", 493, 434.2);
  const afterBar = art.at("rect", 493, 434.2);
  const footnote = art.at("path", 442.7, 459);
  const load = art.group("load-time", [loadLabel, loadTime, badge, ...beforeRow, beforeTrack, beforeBar, ...afterRow, afterTrack, afterBar, footnote]);
  load.prepend(plate.cloneNode());
  shadow.after(load);

  const dots = [14.9, 28.9, 42.9].map((x) => art.at("circle", x, 14.2));
  const title = art.at("path", 66.7, 14.4);
  const pill = art.group("all-ok", art.within(645, 9, 743, 27));
  const pillDot = pill.querySelector("circle")!;
  const scores = SCORES.map((value, index) => {
    const x = 21.3 + CARD_PITCH * index;
    const [panel, edge, track, ring, number, ...labels] = art.within(x, 51, x + 170, 129);
    const part = art.group(`score-${index + 1}`, [panel, edge, track, ring, number, ...labels]);
    const counter = d.counter(number, { format: (v) => `${Math.round(v)}`, to: value, size: 15.1, weight: 500, anchor: "middle", baseline: 95.55 });
    return { value, part, ring: ring as SVGPathElement, number, labels, counter };
  });
  const uptimePanel = [art.at("rect", 21.3, 139.3), art.at("rect", 21.3, 139.3)];
  const uptimeLabel = art.at("path", 36.4, 156.6);
  const uptimeValue = art.at("path", 678.4, 155.5);
  const bars = art.within(35, 177, 720, 205);
  const uptimeFoot = [art.at("path", 36.2, 216.8), art.at("path", 696.1, 216.9)];
  const barsPart = art.group("uptime-bars", bars);
  const uptime = art.group("uptime", [...uptimePanel, uptimeLabel, uptimeValue, barsPart, ...uptimeFoot]);
  const statuses = [0, 1, 2].map((index) => {
    const x = 21.3 + STATUS_PITCH * index;
    const [panel, edge, disc, tick, ...text] = art.within(x, 248, x + 230.5, 297);
    return { disc, tick: tick as SVGPathElement, text, part: art.group(`status-${index + 1}`, [panel, edge, disc, tick, ...text]) };
  });
  const area = art.at("path", 35.8, 348.5);
  const line = art.at("path", 35.8, 348.5) as SVGPathElement;
  const responseLabel = art.at("path", 36.4, 323.8);
  const responseValue = art.at("path", 337, 322.6);
  const response = art.group("response", [art.at("rect", 21.3, 306.7), art.at("rect", 21.3, 306.7), responseLabel, responseValue, area, line]);

  const uptimeCount = d.counter(uptimeValue, { format: (v) => `${v.toFixed(2)}%`, to: 98.98, size: 11.4, anchor: "end", baseline: 164.05 });
  const responseCount = d.counter(responseValue, { format: (v) => `${Math.round(v)} ms`, to: 180, size: 11.4, anchor: "end", baseline: 331.05 });
  const loadCount = d.counter(loadTime, { format: (v) => `${v.toFixed(1)}s`, to: 1.2, size: 42.2, weight: 700, baseline: 392.2 });

  // Live edge of the response chart.
  const end = line.getPointAtLength(line.getTotalLength());
  const point = svgNode("circle", { cx: end.x, cy: end.y, r: 2.6, fill: PINK });
  const halo = svgNode("circle", { cx: end.x, cy: end.y, r: 11, fill: "none", stroke: PINK, "stroke-width": 1.2, opacity: 0 });
  line.after(halo, point);

  // A scan light clipped to the bars themselves.
  const clip = svgNode("clipPath", { id: "monitor-scan-clip" });
  clip.append(...bars.map((bar) => bar.cloneNode()));
  const gradient = svgNode("linearGradient", { id: "monitor-scan-light" });
  gradient.append(
    svgNode("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": 0 }),
    svgNode("stop", { offset: 0.8, "stop-color": "#FFD6EA", "stop-opacity": 0.85 }),
    svgNode("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": 0 }),
  );
  const scanLayer = svgNode("g", { "clip-path": "url(#monitor-scan-clip)" });
  const scan = svgNode("rect", { x: -130, y: 176, width: 160, height: 30, fill: "url(#monitor-scan-light)", opacity: 0 });
  scanLayer.append(scan);
  svg.querySelector("defs")!.append(clip, gradient);
  uptime.append(scanLayer);

  /* ------------------------------------------------------------ entrance */
  d.enter(svg, windowRise, { at: 0, duration: 1300 });
  d.enter(dots, pop(0), { at: 200, step: 60, duration: 600, easing: SPRING });
  d.enter(title, wipe, { at: 320 });
  d.enter(pill, pop(0.6), { at: 480, easing: SPRING });
  d.enter(scores.map((score) => score.part), rise(22), { at: 400, step: 90, duration: 900 });
  scores.forEach((score, index) => {
    const at = 750 + index * 130;
    d.draw(score.ring, { at, duration: 1300 });
    score.counter.enter(0, at + 150, 1250);
    d.enter(score.labels, wipe, { at: at + 350, step: 80, duration: 700 });
  });
  d.enter(uptime, rise(22), { at: 850, duration: 900 });
  d.enter(bars, growY, { at: 1100, step: 9, duration: 550, origin: "center bottom" });
  uptimeCount.enter(90, 1200, 1300);
  statuses.forEach((status, index) => {
    const at = 1500 + index * 120;
    d.enter(status.part, rise(18), { at, duration: 900 });
    d.enter(status.disc, pop(0), { at: at + 300, duration: 700, easing: SPRING });
    d.draw(status.tick, { at: at + 520, duration: 450 });
    d.enter(status.text, wipe, { at: at + 300, step: 90, duration: 700 });
  });
  d.enter(response, rise(18), { at: 1850, duration: 900 });
  d.draw(line, { at: 2100, duration: 1500 });
  d.enter(area, [{ clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)" }], { at: 2250, duration: 1450, easing: IN_OUT });
  responseCount.enter(420, 2100, 1500);
  d.enter(point, pop(0), { at: 3500, duration: 600, easing: SPRING });
  d.enter(load, rise(40), { at: 2300, duration: 1000 });
  d.enter(shadow, [{ opacity: 0 }, { opacity: 1 }], { at: 2900, duration: 700, easing: QUART });
  d.enter(beforeBar, growX, { at: 2650, duration: 800, origin: "left center" });
  // The After bar starts as long as Before and gives the time back.
  d.tween(3150, 1300, (t) => afterBar.setAttribute("width", mix(AFTER.full, AFTER.now, t).toFixed(2)));
  loadCount.enter(3.8, 3150, 1500);
  d.enter(afterRow[1], rise(8), { at: 4100, duration: 700, easing: SPRING });
  d.enter(badge, pop(0.3), { at: 4200, duration: 800, easing: SPRING });

  /* ---------------------------------------------------------------- loop */
  const dash = (path: SVGPathElement, duration: number) => {
    const length = path.getTotalLength();
    d.play(path, [
      { strokeDasharray: `${length} ${length + 12}`, strokeDashoffset: `${length * 0.98}` },
      { strokeDasharray: `${length} ${length + 12}`, strokeDashoffset: "0" },
    ], duration, IN_OUT);
  };
  const rerun = (score: (typeof scores)[number]) => {
    dash(score.ring, 1100);
    score.counter.replay((t) => score.value * (1 - (1 - t) ** 4), 1100);
  };
  let checked = 0;
  d.loop({
    at: 5600,
    length: 11500,
    cues: [
      [0, () => d.play(scan, [{ opacity: 1, transform: "translateX(0px)" }, { opacity: 1, transform: "translateX(860px)" }], 3000, "cubic-bezier(0.45, 0.05, 0.55, 0.95)")],
      [2900, () => { d.play(pill, bump(1.05), 600, SPRING); d.play(pillDot, bump(1.6), 700); }],
      ...statuses.map((status, index): [number, () => void] => [4000 + index * 420, () => { d.play(status.disc, bump(1.18), 520, SPRING); dash(status.tick, 480); }]),
      [6300, () => {
        d.play(halo, [{ opacity: 0.9, transform: "scale(0.2)" }, { opacity: 0, transform: "scale(1)" }], 1000);
        d.play(point, bump(1.5), 600);
        // A few ms of drift, settling back on the printed value.
        responseCount.replay((t) => 180 + Math.sin(t * Math.PI * 3) * 6 * (1 - t), 2000);
      }],
      [8900, () => { rerun(scores[checked % scores.length]); checked += 1; }],
      [10200, () => { d.play(halo, [{ opacity: 0.9, transform: "scale(0.2)" }, { opacity: 0, transform: "scale(1)" }], 1000); d.play(pillDot, bump(1.6), 700); }],
    ],
  });
  scores.forEach((score) => d.hover(score.part, (inside) => { if (inside) rerun(score); }));
  return d;
};
