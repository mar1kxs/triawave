import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({ preview: { host: "127.0.0.1", port: 4199, strictPort: true } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const routes = [
  "website-strategy", "ui-ux-web-design", "wix-studio-development", "webflow-development",
  "e-commerce-development", "custom-web-development", "landing-page-design-development",
  "website-support-optimization",
];
const failures = [];
const base = "http://127.0.0.1:4199/services/";
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

try {
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width === 390 });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.addInitScript(() => {
      window.__opens = 0;
      window.addEventListener("tw:preloader-open", () => window.__opens++);
    });
    for (const [index, route] of routes.entries()) {
      await page.goto(base + route, { waitUntil: "load" });
      if (index === 0) {
        const reject = page.getByRole("button", { name: "Reject optional cookies" });
        if (await reject.isVisible()) await reject.click();
        await wait(1750);
        const first = await page.evaluate(() => ({ opens: window.__opens, seen: sessionStorage.getItem("twpSeen-v3") }));
        if (first.opens !== 1 || !first.seen) failures.push({ width, route, first });
        await page.reload({ waitUntil: "load" });
        await wait(300);
        const repeat = await page.evaluate(() => ({ opens: window.__opens, curtain: !!document.querySelector(".twp") }));
        if (repeat.opens || repeat.curtain) failures.push({ width, route, repeat });
      }
      const list = page.locator(".strategy-deliverable-list");
      await list.waitFor();
      await wait(150);
      if (route === "webflow-development" && width >= 901) {
        await page.locator(".wf-designer").waitFor({ timeout: 5000 }).catch(() => failures.push({ width, route, missing: "inline designer" }));
      }
      const geometry = await page.evaluate(() => {
        const list = document.querySelector(".strategy-deliverable-list");
        const rect = list.getBoundingClientRect();
        return { top: rect.top + scrollY, height: rect.height, overflow: document.documentElement.scrollWidth - innerWidth, stack: list.dataset.stack };
      });
      if (geometry.overflow > 1 || geometry.stack !== "true") failures.push({ width, route, geometry });
      for (const fraction of [0, .25, .5, .75, 1, .75, .5, .25, 0]) {
        await page.evaluate(({ top, height, fraction }) => window.scrollTo({ top: top + height * fraction - innerHeight / 2, behavior: "instant" }), { ...geometry, fraction });
        await wait(55);
      }
      const buttons = page.locator(".strategy-faq-trigger");
      if (await buttons.count() >= 2) {
        await buttons.nth(0).click();
        await buttons.nth(1).click();
        const states = await buttons.evaluateAll(items => items.slice(0, 2).map(item => item.getAttribute("aria-expanded")));
        if (states.join() !== "false,true") failures.push({ width, route, states });
      }
      const card = page.locator(".service-project-card").first();
      if (await card.count()) {
        if (width === 390) await card.tap();
        else await card.hover();
      }
      console.log(JSON.stringify({ width, route, stack: geometry.stack, overflow: geometry.overflow }));
    }
    if (errors.length) failures.push({ width, errors });
    await context.close();
  }
  for (const mode of ["reduced", "off"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const route of routes) {
      await page.goto(base + route + (mode === "off" ? "?motion=off" : ""));
      await wait(120);
      const state = await page.evaluate(() => ({
        stack: !!document.querySelector(".strategy-deliverable-list[data-stack=true]"),
        hidden: document.documentElement.classList.contains("wf-pending"),
        curtain: !!document.querySelector(".twp"),
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      if (state.stack || state.hidden || state.curtain || state.overflow > 1) failures.push({ mode, route, state });
    }
    if (errors.length) failures.push({ mode, errors });
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(base + "webflow-development?motion=off");
  await page.goto(base + "webflow-development");
  for (const width of [768, 390, 901, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await wait(350);
    const state = await page.evaluate(() => ({
      desktop: document.documentElement.classList.contains("wf-on"),
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    if (state.desktop !== (width >= 901) || state.overflow > 1) failures.push({ width, state });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await wait(250);
  if (await page.locator("html.wf-on, .strategy-deliverable-list[data-stack=true]").count()) failures.push({ liveReduced: true });
  if (errors.length) failures.push({ errors });
  await page.close();
  const navigation = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const navigationErrors = [];
  navigation.on("pageerror", error => navigationErrors.push(error.message));
  await navigation.goto(base + "webflow-development?motion=off");
  await navigation.goto(base + "webflow-development");
  await wait(800);
  for (const route of ["website-strategy", "wix-studio-development", "webflow-development"]) {
    const clicked = await navigation.evaluate(route => {
      const link = document.querySelector(`a[href="/services/${route}"]`);
      if (!link) return false;
      link.click();
      return true;
    }, route);
    if (!clicked) failures.push({ route, missingLink: true });
    await navigation.waitForURL("**/services/" + route);
    await wait(400);
    const state = await navigation.evaluate(() => ({
      webflow: !!document.querySelector(".webflow-page"),
      active: document.documentElement.classList.contains("wf-on"),
      stacks: document.querySelectorAll(".strategy-deliverable-list[data-stack=true]").length,
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    if (state.webflow !== (route === "webflow-development") || state.active !== state.webflow ||
        state.stacks !== 1 || state.overflow > 1) failures.push({ route, state });
  }
  if (navigationErrors.length) failures.push({ navigationErrors });
  await navigation.close();
  const noJs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  await noJs.goto(base + "webflow-development");
  if (!(await noJs.locator(".service-hero h1").isVisible()) ||
      !(await noJs.locator(".strategy-deliverable").first().isVisible())) failures.push({ noJs: true });
  await noJs.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exitCode = 1;
} else console.log("Service motion checks passed.");
