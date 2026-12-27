import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
const server = await preview({ preview: { host: "127.0.0.1", port: 4194, strictPort: true } });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const failures = [];
await mkdir("output/home-motion-check", { recursive: true });
try {
  for (const [width, height] of [[1440,900],[390,844]]) {
    for (const mode of ["normal", "reduced", "off"]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
      await page.goto("http://127.0.0.1:4194/" + (mode === "off" ? "?motion=off" : ""));
      await page.waitForTimeout(3000);
      if (await page.getByRole("button", { name: "Reject optional cookies" }).count()) await page.getByRole("button", { name: "Reject optional cookies" }).click();
      const initial = await page.evaluate(() => ({
        classes: document.documentElement.className,
        scan: getComputedStyle(document.querySelector(".hm-hero-scan")).display,
        hero: getComputedStyle(document.querySelector(".hero-art")).display,
        rail: getComputedStyle(document.querySelector(".work-grid")).display,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      await page.screenshot({path: "output/home-motion-check/" + width + "-" + mode + "-hero.png"});
      for (let i=1;i<=12;i++) {
        await page.evaluate(i => window.scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*i/12,behavior:"instant"}), i);
        await page.waitForTimeout(160);
      }
      for (let i=11;i>=0;i--) {
        await page.evaluate(i => window.scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*i/12,behavior:"instant"}), i);
        await page.waitForTimeout(100);
      }
      if (width === 390) {
        const rail = page.locator(".work-grid");
        await rail.evaluate(el => { el.scrollLeft = el.scrollWidth; });
        await page.waitForTimeout(250);
      }
      const result = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        count: document.querySelector(".work-rail-count b")?.textContent,
        dock: document.querySelector(".hm-dock")?.classList.contains("is-visible"),
        animations: document.querySelector(".home-page")?.getAnimations({subtree:true}).filter(a => a.playState === "running").length,
      }));
      if (errors.length || initial.overflow > 1 || result.overflow > 1 || (mode !== "normal" && initial.scan !== "none")) failures.push({width,mode,errors,initial,result});
      console.log(JSON.stringify({width,mode,initial,result,errors}));
      await page.close();
    }
  }
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("http://127.0.0.1:4194/");
  await page.waitForTimeout(1000);
  for (const width of [390, 1440, 900, 901, 390, 1440]) {
    await page.setViewportSize({width,height:900});
    await page.waitForTimeout(250);
    const state = await page.evaluate(() => ({desktop:document.documentElement.classList.contains("hm-on"),mobile:document.documentElement.classList.contains("hm-m"),overflow:document.documentElement.scrollWidth-innerWidth}));
    if (state.desktop !== (width > 900) || state.mobile !== (width <= 900) || state.overflow > 1) failures.push({width,state});
    console.log(JSON.stringify({resize:width,state}));
  }
  if(errors.length) failures.push({errors});
  await page.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
if (failures.length) { console.error(JSON.stringify(failures)); process.exitCode = 1; }
