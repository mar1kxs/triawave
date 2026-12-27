import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
const server = await preview({ preview: { host: "127.0.0.1", port: 4190, strictPort: true } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const routes = ["/", "/about", "/work", "/services/website-strategy", "/services/wix-studio-development", "/services/webflow-development", "/services/ui-ux-web-design", "/services/custom-web-development", "/services/e-commerce-development", "/services/landing-page-design-development", "/services/website-support-optimization", "/privacy-policy", "/cookie-policy", "/terms", "/missing"];
let failures = 0;
try {
  await mkdir("output/perf-screenshots", { recursive: true });
  for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
    const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    for (const route of routes) {
      errors.length = 0;
      const response = await page.goto("http://127.0.0.1:4190" + route);
      await page.waitForTimeout(300);
      const result = await page.evaluate(() => ({
        heading: document.querySelector("h1")?.textContent?.trim().slice(0, 60),
        overflow: document.documentElement.scrollWidth - innerWidth,
        root: document.getElementById("root")?.childElementCount,
      }));
      if (!result.heading || result.overflow > 1 || errors.length) failures++;
      console.log(JSON.stringify({ viewport: viewport.width, route, status: response?.status(), ...result, errors: [...errors] }));
      if (["/", "/work", "/services/website-strategy"].includes(route)) {
        await page.screenshot({path: "output/perf-screenshots/" + viewport.width + "-" + (route.split("/").filter(Boolean).pop() || "home") + ".png"});
      }
    }
    await page.goto("http://127.0.0.1:4190/");
    const link = page.locator('a[href="/work"]').first();
    await link.evaluate(el => el.click());
    await page.waitForTimeout(700);
    const navigation = await page.evaluate(() => ({path:location.pathname, heading:document.querySelector("h1")?.textContent}));
    console.log(JSON.stringify({navigation}));
    if (navigation.path !== "/work") failures++;
    await page.goBack();
    await page.waitForTimeout(500);
    if (new URL(page.url()).pathname !== "/") failures++;
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
if (failures) process.exitCode = 1;
