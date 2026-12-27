import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir, writeFile } from "node:fs/promises";

const label = process.argv[2] ?? "current";
await mkdir("output", { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 4189, strictPort: true } });
let browser;
const results = [];
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    for (const slowdown of [1, 4]) {
      const context = await browser.newContext({ viewport, deviceScaleFactor: viewport.width < 700 ? 3 : 1, isMobile: viewport.width < 700, hasTouch: viewport.width < 700 });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
      await cdp.send("Performance.enable");
      await page.addInitScript(() => {
        const data = window.__perf = { lcp: null, cls: 0, tasks: [], events: [], frames: [], sampling: true };
        for (const type of ["largest-contentful-paint", "layout-shift", "longtask", "event"]) {
          try {
            new PerformanceObserver(list => {
              for (const e of list.getEntries()) {
                if (type === "largest-contentful-paint") data.lcp = e.startTime;
                if (type === "layout-shift" && !e.hadRecentInput) data.cls += e.value;
                if (type === "longtask") data.tasks.push({ start: e.startTime, duration: e.duration });
                if (type === "event" && e.interactionId) data.events.push({ id: e.interactionId, duration: e.duration });
              }
            }).observe({ type, buffered: true, ...(type === "event" ? { durationThreshold: 16 } : {}) });
          } catch {}
        }
        let last = 0;
        function frame(t) {
          if (last && data.sampling) data.frames.push({ t, dt: t - last });
          last = t;
          if (data.sampling) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.goto("http://127.0.0.1:4189/", { waitUntil: "load" });
      await page.waitForTimeout(3000);
      const load = await page.evaluate(() => {
        const p = window.__perf;
        return { lcp: p.lcp, cls: p.cls, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null,
          tasks: p.tasks, frames: p.frames, navigation: performance.getEntriesByType("navigation")[0]?.duration ?? null };
      });
      const start = await cdp.send("Performance.getMetrics");
      const scrollStart = await page.evaluate(() => performance.now());
      await page.evaluate(async () => {
        window.__perf.frames = [];
        const max = Math.min(document.documentElement.scrollHeight - innerHeight, innerHeight * 5);
        await new Promise(resolve => {
          let start;
          function tick(t) {
            start ??= t;
            const p = Math.min(1, (t - start) / 2500);
            window.scrollTo(0, max * (p < .5 ? p * 2 : (1 - p) * 2));
            if (p < 1) requestAnimationFrame(tick); else resolve();
          }
          requestAnimationFrame(tick);
        });
      });
      const end = await cdp.send("Performance.getMetrics");
      const scroll = await page.evaluate(start => {
        const p = window.__perf; p.sampling = false;
        return { frames: p.frames, tasks: p.tasks.filter(t => t.start >= start), events: p.events };
      }, scrollStart);
      const summarize = frames => {
        const times = frames.map(f => f.dt).filter(t => t > 0).sort((a,b) => a-b);
        const mean = times.reduce((a,b) => a+b, 0) / (times.length || 1);
        return { samples: times.length, fps: mean ? +(1000/mean).toFixed(1) : null, meanFrameMs: +mean.toFixed(2), p95FrameMs: +(times[Math.floor(times.length*.95)] ?? 0).toFixed(2) };
      };
      const metrics = list => Object.fromEntries(list.metrics.map(m => [m.name, m.value]));
      const a = metrics(start), b = metrics(end);
      const row = { viewport, dpr: viewport.width < 700 ? 3 : 1, cpu: slowdown, load: {
        ...summarize(load.frames), lcpMs: load.lcp, fcpMs: load.fcp, cls: load.cls,
        longTasks: load.tasks.length, blockingMs: +load.tasks.reduce((n,t) => n + Math.max(0,t.duration-50),0).toFixed(1)
      }, scroll: { ...summarize(scroll.frames), longTasks: scroll.tasks.length,
        layoutMs: +((b.LayoutDuration-a.LayoutDuration)*1000).toFixed(1),
        styleMs: +((b.RecalcStyleDuration-a.RecalcStyleDuration)*1000).toFixed(1),
        taskMs: +((b.TaskDuration-a.TaskDuration)*1000).toFixed(1) }, inpMs: null, errors };
      results.push(row); console.log(JSON.stringify(row));
      await context.close();
    }
  }
  await writeFile(`output/perf-${label}.json`, JSON.stringify({ label, browser: browser.version(), results }, null, 2));
} finally { await browser?.close(); await new Promise(resolve => server.httpServer.close(resolve)); }
