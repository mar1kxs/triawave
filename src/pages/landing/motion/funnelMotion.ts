import { IN_OUT, QUART, SPRING } from "../../../lib/motion/kit";
import { createCubeHover } from "../../../lib/motion/cubeHover";
import {
  breatheCube, bump, createCursor, createDirector, growY, pop, press, readArtwork, rise, slide, svgNode, windowRise, wipe,
  type Choreography, type CubeFaces,
} from "../../../lib/motion/illustration";

/**
 * Landing page as a working funnel: offer, proof, action, and only then the
 * booking it causes. Geometry: /landing-live-leads.svg, 0 0 755 549.
 */
const PINK = "#F5218C";
const HOME: [number, number] = [118.5, 241.8];
const SLOT = 49; // distance between the two notification slots
const LEADS = 38;

export const funnelMotion: Choreography = (kit, svg) => {
  const art = readArtwork(svg);
  const d = createDirector(kit);

  /* --------------------------------------------------------------- parts */
  // Overlapping parts first, so regions below pick up only what is left.
  const tags = [
    art.group("tag-offer", art.within(222, 103, 288, 120)),
    art.group("tag-proof", art.within(334, 261, 403, 277)),
    art.group("tag-action", art.within(92, 206, 164, 223)),
  ];
  const tagDots = tags.map((tag) => tag.querySelector("circle")!);
  const lastProof = art.group("proof-3", [art.at("rect", 398, 270), art.at("path", 410.5, 283.3), art.at("path", 410.2, 302)]);
  const notes = [[256, 299], [305, 348]].map(([from, to], index) => {
    const [plate, edge, badge, tick, title, detail] = art.within(474, from, 708, to);
    return { badge, tick: tick as SVGPathElement, title, detail, part: art.group(`booking-${index + 1}`, [plate, edge, badge, tick, title, detail]) };
  });
  const plate = art.at("rect", 475, 354);
  const shadow = plate.parentElement as unknown as SVGGElement;
  const edge = art.at("rect", 475.5, 354.5);
  const cardRule = art.at("rect", 494, 371);
  const cardLabel = art.at("path", 494.5, 384.3);
  const leads = art.at("path", 497.6, 405.3);
  const bars = [608, 620, 632, 644, 656, 668, 680].map((x) => art.within(x - 1, 400, x + 9, 437)[0]);
  const conversion = art.at("path", 494.5, 450.1);
  const rate = art.at("path", 650.5, 449.1);
  // The blurred shadow stays put; an unfiltered copy of the plate does the moving.
  const card = art.group("leads", [edge, cardRule, cardLabel, leads, ...bars, conversion, rate]);
  card.prepend(plate.cloneNode());
  shadow.after(card);

  art.at("rect", 0, 0);
  art.at("rect", 0, 32);
  const dots = [14, 28, 42].map((x) => art.at("circle", x, 12.3));
  const url = art.at("rect", 72, 7.3);
  const urlText = art.group("url", art.within(80, 8, 223, 25));
  const live = art.group("live", art.within(542, 8, 588, 25));
  const logo = art.group("logo", [art.at("path", 22.4, 55.1), art.at("path", 22, 62.6)]);
  const nav: Element[] = [[406.5, 55.1], [446.7, 55.2], [500.7, 55.1]].map(([x, y]) => art.at("path", x, y));
  nav.push(art.group("book", art.within(535, 48, 578, 68)));
  const eyebrow = art.at("path", 22.3, 89.8);
  const headline = art.at("path", 22.7, 111.1);
  const copy = art.at("path", 22.5, 180.7);
  const action = art.group("action", [art.at("rect", 22, 219.5), art.at("path", 38.4, 232.1)]);
  const reassurance = art.at("path", 157.6, 231.6);
  const picture = art.at("rect", 368, 84);
  const cubeAt = (name: string, points: Array<[number, number]>) => {
    const [top, left, right] = points.map(([x, y]) => art.at("path", x, y));
    const faces: CubeFaces = { top, left, right };
    return { faces, part: art.group(name, [top, left, right]) };
  };
  const cubes = [
    cubeAt("cube-pink", [[433, 98], [433, 120.9], [473.5, 120.9]]),
    cubeAt("cube-white", [[388, 174.4], [388, 191.4], [418, 191.4]]),
    cubeAt("cube-rose", [[508, 188], [508, 201.6], [532, 201.6]]),
  ];
  const proof = [...[22, 210].map((x, index) => art.group(`proof-${index + 1}`, art.within(x, 270, x + 180, 320))), lastProof];
  const urgency = art.group("urgency", art.within(22, 336, 267, 370));
  const urgencyDot = urgency.querySelector("circle")!;
  const cursor = createCursor(kit, d, svg, art.at("path", 118.5, 241.8), HOME, PINK);

  // A ring that leaves each tag as attention reaches it.
  const rings = tagDots.map((dot) => {
    const ring = svgNode("circle", { cx: dot.getAttribute("cx")!, cy: dot.getAttribute("cy")!, r: 12, fill: "none", stroke: PINK, "stroke-width": 1.4, opacity: 0 });
    dot.before(ring);
    return ring;
  });
  const count = d.counter(leads, { format: (value) => `+${Math.round(value)}`, to: LEADS, size: 36.5, weight: 700 });

  /* ------------------------------------------------------------ entrance */
  d.enter(svg, windowRise, { at: 0, duration: 1300 });
  d.enter(dots, pop(0), { at: 200, step: 60, duration: 600, easing: SPRING });
  d.enter(url, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { at: 300, duration: 900, origin: "left center" });
  d.enter(urlText, wipe, { at: 520, duration: 900 });
  d.enter(live, pop(0.6), { at: 480, easing: SPRING });
  d.enter(logo, wipe, { at: 500 });
  d.enter(nav, rise(-8), { at: 560, step: 50, duration: 600, easing: QUART });
  // 01 Offer
  d.enter(eyebrow, wipe, { at: 700, duration: 900 });
  d.enter(headline, [
    { clipPath: "inset(-4px 101% 55% 0px)", transform: "translateY(10px)" },
    { clipPath: "inset(-4px -4px 50% 0px)", transform: "translateY(0px)", offset: 0.5, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    { clipPath: "inset(-4px -4px -4px 0px)", transform: "translateY(0px)" },
  ], { at: 800, duration: 1200 });
  d.enter(copy, rise(10), { at: 1050, duration: 900 });
  d.enter(picture, [{ clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)" }], { at: 600, duration: 1000, easing: IN_OUT });
  cubes.forEach(({ part }, index) => d.enter(part, [
    { opacity: 0, transform: `translateY(-64px) scale(0.7) rotate(${index % 2 ? 9 : -9}deg)` },
    { opacity: 1, transform: "translateY(0px) scale(1) rotate(0deg)" },
  ], { at: 1300 + index * 130, duration: 1200, easing: SPRING }));
  d.enter(tags[0], pop(0.4), { at: 1200, duration: 700, easing: SPRING });
  // 02 Proof
  d.enter(proof, rise(24), { at: 1350, step: 100, duration: 900 });
  d.enter(tags[1], pop(0.4), { at: 1700, duration: 700, easing: SPRING });
  // 03 Action
  d.enter(action, pop(0.6), { at: 1700, duration: 900, easing: SPRING });
  d.enter(reassurance, slide(-12), { at: 1950 });
  d.enter(urgency, slide(-24), { at: 1850, duration: 900 });
  d.enter(tags[2], pop(0.4), { at: 2050, duration: 700, easing: SPRING });
  cursor.enter(150, 170, 1500, 1250);
  d.cue(2700, () => { cursor.click(); d.play(action, press, 420); });
  // The booking is the answer to that click.
  notes.forEach((note, index) => {
    const at = 2900 + index * 220;
    d.enter(note.part, [{ opacity: 0, transform: "translateX(70px) scale(0.94)" }, { opacity: 1, transform: "translateX(0px) scale(1)" }], { at, duration: 900, easing: SPRING });
    d.enter(note.badge, pop(0), { at: at + 200, duration: 700, easing: SPRING });
    d.draw(note.tick, { at: at + 380, duration: 420 });
    d.enter([note.title, note.detail], wipe, { at: at + 260, step: 90, duration: 700 });
  });
  d.enter(card, [{ opacity: 0, transform: "translateY(40px)" }, { opacity: 1, transform: "translateY(0px)" }], { at: 3200, duration: 1000 });
  d.enter(shadow, [{ opacity: 0 }, { opacity: 1 }], { at: 3750, duration: 700, easing: QUART });
  d.enter(bars, growY, { at: 3500, step: 65, duration: 800, origin: "center bottom" });
  count.enter(0, 3450, 1300);
  d.enter(rate, rise(10), { at: 4000, duration: 800, easing: SPRING });

  /* ---------------------------------------------------------------- loop */
  const reach = (index: number) => {
    d.play(tags[index], bump(1.12), 620, SPRING);
    d.play(rings[index], [{ opacity: 0.9, transform: "scale(0.25)" }, { opacity: 0, transform: "scale(1.5)" }], 900);
  };
  // Notifications alternate: the top one moves down, the old one returns on top.
  let onTop = 0;
  const slotOf = (index: number, top: boolean) => (index === 0 ? (top ? 0 : SLOT) : (top ? -SLOT : 0));
  const arrive = () => {
    const leaving = notes[1 - onTop], staying = notes[onTop];
    const low = slotOf(1 - onTop, false), high = slotOf(1 - onTop, true);
    d.fade(leaving.part, 0, 220);
    d.play(leaving.part, [{ transform: `translateY(${low}px)` }, { transform: `translateY(${low + 14}px)` }], 220);
    d.glide(staying.part, `translateY(${slotOf(onTop, false)}px)`, 700, "cubic-bezier(0.34, 1.3, 0.64, 1)");
    onTop = 1 - onTop;
    d.tweenNow(260, (t) => {
      if (t < 1) return;
      d.glide(leaving.part, `translateY(${high}px)`, 0);
      d.fade(leaving.part, 1, 200);
      d.play(leaving.part, [{ transform: `translate(60px, ${high}px) scale(0.94)` }, { transform: `translate(0px, ${high}px) scale(1)` }], 800, SPRING);
      d.play(leaving.badge, pop(0), 600, SPRING, 160);
      const length = leaving.tick.getTotalLength();
      d.play(leaving.tick, [
        { strokeDasharray: `${length} 40`, strokeDashoffset: `${length + 3}` }, { strokeDasharray: `${length} 40`, strokeDashoffset: "0" },
      ], 420, IN_OUT, 340);
    });
  };
  const hoverEnabled = window.matchMedia("(min-width: 1101px) and (hover: hover) and (pointer: fine)").matches;
  const hoverCubes = hoverEnabled ? cubes.map(({ part, faces }, index) => createCubeHover(kit, d, part, faces, 9 - index * 2)) : [];
  const pulseCube = (index: number) => {
    if (hoverEnabled) hoverCubes[index].pulse();
    else breatheCube(d, cubes[index].faces, 7 - index * 2, 1200);
  };
  let total = LEADS;
  d.loop({
    at: 5400,
    length: 9200,
    cues: [
      [0, () => cursor.moveTo(262, 122, 1000)],
      [950, () => { reach(0); d.play(headline, [{ transform: "translateX(0px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0px)" }], 900, "ease-in-out"); }],
      [1900, () => cursor.moveTo(378, 281, 1000)],
      [2850, () => { reach(1); proof.forEach((item, index) => d.play(item, [{ transform: "translateY(0px)" }, { transform: "translateY(-5px)" }, { transform: "translateY(0px)" }], 620, "ease-in-out", index * 90)); }],
      [3900, () => cursor.moveTo(HOME[0], HOME[1], 1000)],
      [4850, () => { cursor.click(); reach(2); d.play(action, press, 420); }],
      [5250, arrive],
      [5850, () => {
        total = total >= 47 ? LEADS : total + 1;
        count.set(total === LEADS ? null : `+${total}`);
        d.play(total === LEADS ? leads : count.text, [{ transform: "translateY(9px)", opacity: 0 }, { transform: "translateY(0px)", opacity: 1 }], 500, SPRING);
        d.play(bars[6], [{ transform: "scaleY(0.72)" }, { transform: "scaleY(1)" }], 800, SPRING);
        d.play(rate, bump(1.08), 600, SPRING, 160);
      }],
      [6900, () => d.play(urgencyDot, bump(1.8), 700)],
      [7600, () => pulseCube(0)],
      [7800, () => pulseCube(1)],
      [8000, () => pulseCube(2)],
    ],
  });
  return d;
};
