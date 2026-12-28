import { IN_OUT, QUART, SPRING } from "../../../lib/motion/kit";
import {
  bump, createCursor, createDirector, drawCursor, growX, pop, press, readArtwork, rise, slide, svgNode, windowRise, wipe,
  type Choreography,
} from "../../../lib/motion/illustration";

/**
 * Storefront: products are dealt onto the shelf, then a shopper adds each one
 * to the cart and checks out. Geometry: /ecommerce-storefront.svg, 0 0 700 470.
 */
const PINK = "#F5218C";
const INK = "#121215";
const CART: [number, number] = [663, 58];
const CARD_X = [155.5, 335.5, 520.5];
/** The export stacks all three plus signs here; each belongs in its own button. */
const PLUS_CENTRE: [number, number] = [139.95, 420.45];

export const storefrontMotion: Choreography = (kit, svg) => {
  const art = readArtwork(svg);
  const d = createDirector(kit);

  /* --------------------------------------------------------------- parts */
  const dots = [11, 23.5, 36].map((x) => art.at("circle", x, 13.4));
  const url = art.at("rect", 71.6, 8.7);
  const urlText = art.group("url", art.within(80, 9, 232, 26));
  const live = art.group("live", art.within(639, 9, 685, 26));
  const liveDot = live.querySelector("circle")!;
  const logo = art.at("path", 20.4, 54.6);
  const search = art.at("rect", 230, 44.9);
  const searchText = art.at("path", 314.4, 53.8);
  const cartGlyphs = art.at("path", 642.6, 53);
  const pills = [[20, 83], [90, 160], [167, 236], [243, 300]].map(([from, to], index) => art.group(`category-${index + 1}`, art.within(from, 85, to, 106)));
  const banner = art.at("rect", 15, 120);
  const tile = art.at("rect", 35, 130);
  const disc = art.at("rect", 70, 139.9);
  const shelf = art.at("rect", 50, 180);
  const copy = [art.at("path", 170.7, 137.9), art.at("path", 171.2, 154.9), art.at("path", 170.5, 178.3)];
  const shop = art.group("shop-now", art.within(575, 160, 668, 187));
  const heading = art.at("path", 20.5, 233.6);
  const total = art.at("path", 610.5, 232.2);
  const plusSigns = CARD_X.map(() => art.at("path", 136.6, 417.1));
  const filterPanel = art.at("rect", 20, 255);
  const filterTitle = art.at("path", 30.7, 273);
  const filterRows = [[290, 317], [325, 352], [360, 387], [395, 422]].map(([from, to], index) => art.group(`filter-${index + 1}`, art.within(28, from, 125, to)));
  const filter = art.group("filter", [filterPanel, filterTitle, ...filterRows]);

  const cards = CARD_X.map((x, index) => {
    const frame = art.at("rect", x, 255.5);
    const picture = art.at("rect", x + 9.5, 265);
    const shapes = art.within(x + 10, 285, x + 154, 362);
    const name = art.at("path", x + 10, 393.4, 1.2);
    const price = art.at("path", x + 9.9, 418.1, 1.2);
    const button = art.at("rect", x + 124.5, 405);
    const plus = svgNode("g", { transform: `translate(${x + 139.5 - PLUS_CENTRE[0]} ${420 - PLUS_CENTRE[1]})` });
    plus.append(plusSigns[index]);
    const add = art.group(`add-${index + 1}`, [button]);
    add.append(plus);
    const product = art.group(`product-${index + 1}`, shapes);
    const dealt = art.group("dealt", [frame, picture, product, name, price, add]);
    const hovered = art.group("hover", [dealt]);
    const lifted = art.group(`card-${index + 1}`, [hovered]);
    return { x, frame, picture, shapes, product, name, price, button, plus: plusSigns[index], add, dealt, hovered, lifted, centre: x + 82 };
  });
  // Dealt cards slide out from under the first one.
  cards[0].lifted.before(cards[2].lifted, cards[1].lifted);

  const cart = d.counter(cartGlyphs, { format: (value) => `CART (${Math.round(value)})`, to: 0, size: 10.55, anchor: "end", baseline: 61.1 });
  const cartPart = svgNode("g", { "data-part": "cart" });
  cartGlyphs.before(cartPart);
  cartPart.append(cartGlyphs, cart.text);

  // One travelling copy per product: x and y ease differently, so it flies in an arc.
  const flights = cards.map(({ picture, product }) => {
    const across = svgNode("g", { "pointer-events": "none", opacity: 0, "aria-hidden": "true" });
    const up = svgNode("g");
    // The tile goes along: the shapes alone would vanish on the white page.
    up.append(picture.cloneNode(), product.cloneNode(true));
    across.append(up);
    svg.append(across);
    return { across, up };
  });
  const arrow = drawCursor(640, 178);
  svg.append(arrow);
  const cursor = createCursor(kit, d, svg, arrow, [640, 178], PINK);

  /* ------------------------------------------------------------ entrance */
  d.enter(svg, windowRise, { at: 0, duration: 1300 });
  d.enter(dots, pop(0), { at: 200, step: 60, duration: 600, easing: SPRING });
  d.enter(url, growX, { at: 300, duration: 900, origin: "left center" });
  d.enter(urlText, wipe, { at: 520, duration: 900 });
  d.enter(live, pop(0.6), { at: 480, easing: SPRING });
  d.enter(logo, wipe, { at: 500, duration: 900 });
  d.enter(search, growX, { at: 580, duration: 900 });
  d.enter(searchText, [{ opacity: 0 }, { opacity: 1 }], { at: 950, duration: 600 });
  d.enter(cartPart, slide(20), { at: 660, duration: 900 });
  d.enter(pills, pop(0.7), { at: 700, step: 70, duration: 700, easing: SPRING });
  d.enter(banner, growX, { at: 850, duration: 1000, easing: IN_OUT, origin: "left center" });
  d.enter(tile, pop(0.8), { at: 1050, duration: 900 });
  // The disc comes up from behind its shelf.
  d.enter(disc, [{ opacity: 0, transform: "translateY(30px) scale(0.45)" }, { opacity: 1, transform: "translateY(0px) scale(1)" }], { at: 1250, duration: 1300 });
  d.enter(shelf, growX, { at: 1150, duration: 700 });
  d.enter(copy, wipe, { at: 1150, step: 110, duration: 1000 });
  d.enter(shop, pop(0.6), { at: 1500, duration: 900, easing: SPRING });
  d.enter(heading, wipe, { at: 1250 });
  d.enter(total, slide(14), { at: 1400 });
  d.enter(filter, slide(-30), { at: 1100, duration: 1000 });
  d.enter(filterRows, rise(12), { at: 1300, step: 80, duration: 800 });
  cards.forEach((card, index) => {
    const at = 1250 + index * 140;
    const back = CARD_X[0] - card.x;
    d.enter(card.dealt, index ? [
      { opacity: 0, transform: `translate(${back}px, 26px) rotate(-3deg)` },
      { opacity: 1, transform: `translate(${back}px, 0px) rotate(0deg)`, offset: 0.25, easing: "cubic-bezier(0.3, 1.12, 0.4, 1)" },
      { opacity: 1, transform: "translate(0px, 0px) rotate(0deg)" },
    ] : rise(26), { at, duration: index ? 1400 : 900, easing: QUART });
    d.enter(card.name, wipe, { at: at + 750, duration: 700 });
    d.enter(card.price, rise(8), { at: at + 850, duration: 700 });
    d.enter(card.add, pop(0), { at: at + 900, duration: 700, easing: SPRING });
    d.enter(card.plus, [{ transform: "rotate(-180deg) scale(0)" }, { transform: "rotate(0deg) scale(1)" }], { at: at + 1050, duration: 800, easing: SPRING });
  });
  // Every product goes together its own way: a drop, a sleeve and a button, a stack.
  const [ball] = cards[0].shapes;
  const [sleeve, knob] = cards[1].shapes;
  const [base, block] = cards[2].shapes;
  d.enter(ball, [
    { opacity: 0, transform: "translateY(-46px) scale(0.7)", easing: "cubic-bezier(0.5, 0, 0.8, 0.5)" },
    { opacity: 1, transform: "translateY(12px) scale(1.06, 0.92)", offset: 0.45, easing: "ease-out" },
    { opacity: 1, transform: "translateY(-6px) scale(0.98, 1.03)", offset: 0.7, easing: "ease-in-out" },
    { opacity: 1, transform: "translateY(0px) scale(1)" },
  ], { at: 1850, duration: 1100 });
  d.enter(sleeve, growX, { at: 2050, duration: 800 });
  d.enter(knob, [{ opacity: 0, transform: "translateY(-22px) scale(0)" }, { opacity: 1, transform: "translateY(0px) scale(1)" }], { at: 2300, duration: 800, easing: SPRING });
  d.enter(base, growX, { at: 2200, duration: 700 });
  d.enter(block, [
    { opacity: 0, transform: "translateY(-52px) rotate(-14deg)" }, { opacity: 1, transform: "translateY(0px) rotate(0deg)" },
  ], { at: 2400, duration: 900, easing: SPRING });
  cursor.enter(40, 190, 1900);

  /* ---------------------------------------------------------------- loop */
  const setCart = (value: string | null, fill = INK) => {
    cart.set(value);
    cart.text.setAttribute("fill", fill);
    d.play(cartPart, bump(1.14), 480, SPRING);
  };
  const buy = (index: number): Array<[number, () => void]> => {
    const card = cards[index];
    const flight = flights[index];
    const start = index * 2600;
    return [
      [start, () => cursor.moveTo(card.x + 141, 424, 900)],
      [start + 480, () => d.glide(card.lifted, "translate(0px, -6px)", 600, QUART)],
      [start + 950, () => {
        cursor.click();
        d.play(card.add, press, 380);
        d.play(card.button, [{ fill: INK }, { fill: PINK, offset: 0.2 }, { fill: PINK, offset: 0.6 }, { fill: INK }], 900);
        d.play(card.plus, [{ transform: "rotate(0deg)" }, { transform: "rotate(180deg)" }], 700, SPRING);
        d.play(card.product, [{ transform: "scale(1)" }, { transform: "scale(0.82)", offset: 0.25 }, { transform: "scale(1)" }], 700, SPRING);
        const dx = CART[0] - card.centre, dy = CART[1] - 322;
        d.play(flight.across, [
          { opacity: 1, transform: "translateX(0px)" }, { opacity: 1, offset: 0.85 }, { opacity: 0, transform: `translateX(${dx}px)` },
        ], 950, "cubic-bezier(0.5, 0.05, 0.7, 0.75)");
        d.play(flight.up, [{ transform: "translateY(0px) scale(1)" }, { transform: `translateY(${dy}px) scale(0.16)` }], 950, "cubic-bezier(0.25, 0.55, 0.45, 1)");
      }],
      [start + 1800, () => setCart(`CART (${index + 1})`, PINK)],
      [start + 2050, () => d.glide(card.lifted, "translate(0px, 0px)", 600, QUART)],
    ];
  };
  d.loop({
    at: 4400,
    length: 13400,
    cues: [
      ...buy(0), ...buy(1), ...buy(2),
      [7800, () => cursor.moveTo(664, 62, 900)],
      [8750, () => { cursor.click(); setCart("ORDERED", PINK); }],
      [10000, () => cursor.moveTo(640, 178, 900)],
      [10800, () => setCart(null)],
      [11000, () => {
        cursor.click();
        d.play(shop, press, 420);
        d.play(disc, [{ transform: "translateY(0px)" }, { transform: "translateY(14px)", offset: 0.35 }, { transform: "translateY(0px)" }], 1100, SPRING);
        pills.forEach((pill, index) => d.play(pill, bump(1.05), 420, "ease-out", index * 80));
      }],
      [12200, () => d.play(liveDot, bump(1.7), 700)],
    ],
  });
  cards.forEach((card) => d.hover(card.hovered, (inside) =>
    d.glide(card.hovered, inside ? "translate(0px, -5px)" : "translate(0px, 0px)", 500, QUART)));
  return d;
};
