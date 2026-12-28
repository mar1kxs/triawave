// Live illustration checks: coverage, fallbacks, breakpoints, routing, cleanup.
import { chromium } from "playwright";
import { preview } from "vite";

const PORT = 4203;
const server = await preview({ preview: { host: "127.0.0.1", port: PORT, strictPort: true } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const base = `http://127.0.0.1:${PORT}`;
const detailed = [
  ["wix-studio-development", ".wix-studio-art", "wix-studio-editor"],
  ["e-commerce-development", ".commerce-store", "ecommerce-storefront"],
  ["custom-web-development", ".custom-editor", "custom-app-editor"],
  ["landing-page-design-development", ".landing-flow", "landing-live-leads"],
  ["website-support-optimization", ".support-dashboard", "site-monitor"],
];
const everywhere = [["website-strategy", ".strategy-signature"], ["ui-ux-web-design", ".uiux-hero-cubes"]];
const failures = [];
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` ${JSON.stringify(detail)}`}`);
  if (!ok) failures.push({ name, detail });
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const open = async (options = {}) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, ...options });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (["error", "warning"].includes(message.type())) errors.push(message.text()); });
  await page.addInitScript(() => sessionStorage.setItem("twpSeen-v3", "1"));
  return { page, errors };
};
const artState = (page, host) => page.evaluate((selector) => {
  const element = document.querySelector(selector);
  const image = element?.querySelector(":scope > img");
  const live = element?.querySelector(":scope > .live-art");
  return {
    live: !!live,
    label: live?.getAttribute("aria-label") ?? "",
    alt: image?.alt ?? "",
    imageShown: image ? getComputedStyle(image).display !== "none" : null,
    opacity: element ? getComputedStyle(element).opacity : null,
    pending: document.documentElement.classList.contains("art-pending"),
    overflow: document.documentElement.scrollWidth - innerWidth,
    height: element?.getBoundingClientRect().height ?? 0,
  };
}, host);

try {
  // 1. Desktop: every detailed drawing goes live, at the size of its static image.
  for (const [route, host] of detailed) {
    const still = await open();
    await still.page.goto(`${base}/services/${route}?motion=off`);
    await wait(400);
    const before = await artState(still.page, host);
    await still.page.close();
    const { page, errors } = await open();
    await page.goto(`${base}/services/${route}`);
    await wait(6500);
    const state = await artState(page, host);
    check(`${route}: live on desktop`, state.live && !state.imageShown && !state.pending && state.opacity === "1" && state.overflow <= 1 && !errors.length, { state, errors });
    check(`${route}: keeps its accessible name`, state.label === state.alt && !!state.alt, state);
    check(`${route}: same height as the static image`, Math.abs(state.height - before.height) < 1.5, { live: state.height, still: before.height });
    check(`${route}: static with motion=off`, !before.live && before.imageShown && !before.pending, before);
    await page.close();
  }

  // 2. Phones keep the static mock-ups and never download the raw drawings.
  for (const [route, host, file] of detailed) {
    const { page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const requested = [];
    page.on("request", (request) => { if (request.url().endsWith(`/${file}.svg`)) requested.push(request.url()); });
    await page.goto(`${base}/services/${route}`);
    await wait(2200);
    const state = await artState(page, host);
    check(`${route}: static on phones`, !state.live && state.imageShown && state.opacity === "1" && !requested.length && state.overflow <= 1 && !errors.length, { state, requested, errors });
    await page.close();
  }
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const [route, host] of everywhere) {
      const { page, errors } = await open({ viewport });
      await page.goto(`${base}/services/${route}`);
      await wait(5500);
      const state = await artState(page, host);
      check(`${route}: plays at ${viewport.width}`, !state.pending && state.opacity === "1" && state.overflow <= 1 && !errors.length, { state, errors });
      await page.close();
    }
  }

  // 3. Reduced motion, from the start and switched on while running.
  for (const [route, host] of [...detailed, ...everywhere]) {
    const { page } = await open({ reducedMotion: "reduce" });
    await page.goto(`${base}/services/${route}`);
    await wait(300);
    const state = await artState(page, host);
    check(`${route}: static with reduced motion`, !state.live && !state.pending && state.opacity === "1", state);
    await page.close();
  }
  {
    const { page } = await open();
    await page.goto(`${base}/services/e-commerce-development`);
    await wait(3000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await wait(300);
    const state = await artState(page, ".commerce-store");
    check("reduced motion mid-animation restores the image", !state.live && state.imageShown && state.opacity === "1", state);
    await page.close();
  }

  // 4. A drawing that cannot load, or stalls, never leaves a hole.
  for (const mode of ["missing", "stalled", "changed"]) {
    const { page } = await open();
    await page.route("**/site-monitor.svg", (route) => {
      if (mode === "missing") return route.fulfill({ status: 404 });
      if (mode === "changed") return route.fulfill({ contentType: "image/svg+xml", body: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><rect width='5' height='5'/></svg>" });
      return undefined;
    });
    await page.goto(`${base}/services/website-support-optimization`);
    await page.waitForFunction(() => !document.documentElement.classList.contains("art-pending"), null, { timeout: 6500 }).catch(() => undefined);
    await wait(1900);
    const state = await artState(page, ".support-dashboard");
    check(`${mode} drawing falls back to the image`, !state.live && state.imageShown && state.opacity === "1" && !state.pending, state);
    await page.close();
  }

  // 5. Crossing the breakpoint, repeatedly.
  {
    const { page, errors } = await open();
    await page.goto(`${base}/services/custom-web-development`);
    for (const width of [768, 1440, 390, 901, 900, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await wait(900);
      const state = await artState(page, ".custom-editor");
      const count = await page.locator(".live-art").count();
      check(`resize to ${width}`, state.live === (width >= 901) && count === (width >= 901 ? 1 : 0) && state.overflow <= 1, { state, count });
    }
    check("no errors while resizing", !errors.length, errors);
    await page.close();
  }

  // 6. Fast routing: each engine must leave nothing behind.
  {
    const { page, errors } = await open();
    await page.goto(`${base}/services/wix-studio-development`);
    for (const path of ["/services/e-commerce-development", "/services/website-strategy", "/services/ui-ux-web-design", "/work", "/about", "/services/webflow-development", "/", "/services/website-support-optimization"]) {
      await page.evaluate((next) => { history.pushState({}, "", next); dispatchEvent(new PopStateEvent("popstate")); }, path);
      await wait(path.length % 2 ? 250 : 1100);
      const state = await page.evaluate(() => ({
        live: document.querySelectorAll(".live-art").length,
        bars: document.querySelectorAll(".km-progress").length,
        service: document.documentElement.classList.contains("service-motion-on"),
      }));
      check(`route ${path}`, state.live <= 1 && state.bars <= 1 && state.service === path.startsWith("/services/"), state);
    }
    check("no errors while routing", !errors.length, errors);
    await page.close();
  }

  // 7. Disposal restores inline drawings exactly.
  for (const [path, selector] of [["/services/ui-ux-web-design", ".uiux-hero-cubes"], ["/work", ".work-hero-art"], ["/about", ".about-approach"], ["/", ".hero-art-svg"], ["/services/website-strategy", ".strategy-signature"]]) {
    const { page } = await open();
    const read = () => page.evaluate((target) => {
      const copy = document.querySelector(target).cloneNode(true);
      copy.querySelectorAll("[style='']").forEach((node) => node.removeAttribute("style"));
      if (copy.getAttribute("style") === "") copy.removeAttribute("style");
      copy.querySelectorAll("img").forEach((node) => node.removeAttribute("style"));
      // The number decoder and page reveal own these, not the illustrations.
      copy.querySelectorAll(".motion-number").forEach((node) => node.remove());
      return copy.outerHTML.replaceAll('style=""', "").replace(/\s+/g, " ");
    }, selector);
    await page.goto(`${base}${path}?motion=off`);
    await wait(300);
    const clean = await read();
    await page.goto(base + path);
    await wait(4500);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await wait(300);
    const after = await read();
    check(`${path}: markup restored`, clean === after, { clean: clean.length, after: after.length });
    await page.close();
  }

  // 8. The loop stops off screen.
  {
    const { page } = await open();
    await page.goto(`${base}/services/landing-page-design-development`);
    await wait(6000);
    await page.evaluate(() => window.scrollTo({ top: 3200, behavior: "instant" }));
    await wait(1500);
    const read = () => page.evaluate(() => document.querySelector(".live-art").outerHTML);
    const first = await read();
    await wait(2500);
    check("loop pauses off screen", first === await read());
    await page.close();
  }

  // 9. Stacked layouts: the entrance waits until the drawing is on screen.
  {
    const { page, errors } = await open({ viewport: { width: 1000, height: 700 } });
    await page.goto(`${base}/services/website-support-optimization`);
    await wait(3500);
    const progress = () => page.evaluate(() => {
      const host = document.querySelector(".support-dashboard");
      return { top: host.getBoundingClientRect().top / innerHeight, opacity: getComputedStyle(host.querySelector(".live-art")).opacity };
    });
    const waiting = await progress();
    await page.evaluate(() => document.querySelector(".support-dashboard").scrollIntoView({ block: "center", behavior: "instant" }));
    await wait(5500);
    const played = await progress();
    check("below the fold the entrance waits to be seen", waiting.top > 0.85 && waiting.opacity === "0" && played.opacity === "1" && !errors.length, { waiting, played, errors });
    await page.close();
  }

  // 10. The Webflow Designer keeps its own path.
  {
    const { page, errors } = await open();
    await page.goto(`${base}/services/webflow-development`);
    await wait(5200);
    const state = await page.evaluate(() => ({ designer: !!document.querySelector(".wf-designer"), live: !!document.querySelector(".live-art"), pending: document.documentElement.className.includes("pending") }));
    check("Webflow Designer unchanged", state.designer && !state.live && !state.pending && !errors.length, { state, errors });
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
console.log(failures.length ? `${failures.length} illustration checks failed.` : "Illustration checks passed.");
process.exitCode = failures.length ? 1 : 0;
