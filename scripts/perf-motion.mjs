import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir, writeFile } from "node:fs/promises";

const server = await preview({ preview: { host: "127.0.0.1", port: 4192, strictPort: true } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const results = [];
try {
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const cpu of [1, 4]) {
      const mobile = viewport.width < 700;
      const context = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 3 : 1, isMobile: mobile, hasTouch: mobile });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
      await page.addInitScript(() => {
        window.sampleMotion = (duration) => new Promise(resolve => {
          const frames = [];
          let start, previous;
          function tick(time) {
            start ??= time;
            if (previous !== undefined) frames.push(time - previous);
            previous = time;
            if (time - start < duration) requestAnimationFrame(tick);
            else resolve(frames);
          }
          requestAnimationFrame(tick);
        });
        window.heroSample = window.sampleMotion(3000);
      });
      const summarize = frames => {
        const sorted = frames.filter(n => n > 0).sort((a, b) => a - b);
        const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
        return { frames: sorted.length, fps: +(1000 / mean).toFixed(1), meanMs: +mean.toFixed(2), p95Ms: +sorted[Math.floor(sorted.length * .95)].toFixed(2) };
      };
      await page.goto("http://127.0.0.1:4192/", { waitUntil: "load" });
      const hero = summarize(await page.evaluate(() => window.heroSample));
      const transition = summarize(await page.evaluate(async () => {
        const card = document.querySelector(".work-card");
        const sample = window.sampleMotion(1600);
        window.scrollTo({ top: window.scrollY + card.getBoundingClientRect().top - innerHeight * .65, behavior: "instant" });
        return sample;
      }));
      const result = { viewport, cpu, hero, workReveal: transition };
      results.push(result);
      console.log(JSON.stringify(result));
      await context.close();
    }
  }
  await mkdir("output", { recursive: true });
  await writeFile("output/perf-motion.json", JSON.stringify({ browser: browser.version(), results }, null, 2));
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
