import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir("output", { recursive: true });
const reportPath = process.argv[2] ?? "output/perf-site-profile.json";
let failures = 0;
const routes = ["/","/work","/about","/services/website-strategy","/services/wix-studio-development","/services/webflow-development","/services/ui-ux-web-design","/services/custom-web-development","/services/e-commerce-development","/services/landing-page-design-development","/services/website-support-optimization","/privacy-policy","/cookie-policy"];
const server = await preview({preview:{host:"127.0.0.1",port:4196,strictPort:true}});
let browser;
const results=[];
try {
 browser=await chromium.launch({channel:"chrome",headless:true});
 for (const [width,height,cpu] of [[1440,900,1],[390,844,4]]) {
  for (const route of routes) {
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:width<700?3:1,isMobile:width<700,hasTouch:width<700});
   const page=await context.newPage();
   const cdp=await context.newCDPSession(page);
   await cdp.send("Emulation.setCPUThrottlingRate",{rate:cpu});
   await cdp.send("Performance.enable");
   await page.addInitScript(()=>{
    const p=window.__audit={lcp:null,cls:0,tasks:[],frames:[],sampling:false};
    for(const type of ["largest-contentful-paint","layout-shift","longtask"]) try{
     new PerformanceObserver(list=>{for(const e of list.getEntries()){
      if(type==="largest-contentful-paint")p.lcp=e.startTime;
      if(type==="layout-shift"&&!e.hadRecentInput)p.cls+=e.value;
      if(type==="longtask")p.tasks.push({start:e.startTime,duration:e.duration});
     }}).observe({type,buffered:true});
    }catch{}
   });
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
   page.on("requestfailed",r=>errors.push(r.url()+": "+r.failure()?.errorText));
   page.on("response",r=>{if(r.status()>=400)errors.push(r.status()+" "+r.url())});
   try {
    await page.goto("http://127.0.0.1:4196"+route,{waitUntil:"load",timeout:30000});
    await page.waitForTimeout(2100);
    const load=await page.evaluate(()=>{
     const p=window.__audit, r=performance.getEntriesByType("resource");
     const sum=(f)=>r.filter(f).reduce((a,e)=>a+e.encodedBodySize,0);
     const anim=document.getAnimations();
     return {navigationMs:performance.getEntriesByType("navigation")[0]?.duration??null,allImageBytes:sum(e=>/\.(jpg|jpeg|webp|avif|png|svg)(\?|$)/i.test(e.name)),lcp:p.lcp,fcp:performance.getEntriesByName("first-contentful-paint")[0]?.startTime??null,cls:p.cls,tasks:p.tasks.length,blocking:p.tasks.reduce((a,t)=>a+Math.max(0,t.duration-50),0),resources:r.length,js:sum(e=>e.name.includes(".js")),css:sum(e=>e.name.includes(".css")),images:sum(e=>e.initiatorType==="img"),fonts:sum(e=>e.initiatorType==="css"&&/woff/.test(e.name)),animations:anim.length,paused:anim.filter(a=>a.playState==="paused").length,dom:document.querySelectorAll("*").length,scrollHeight:document.documentElement.scrollHeight};
    });
    const metrics=async()=>Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m=>[m.name,m.value]));
    const i=await metrics();await page.waitForTimeout(800);const j=await metrics();
    await page.evaluate(()=>{const p=window.__audit;p.frames=[];p.sampling=true;let last;function frame(t){if(last!==undefined)p.frames.push(t-last);last=t;if(p.sampling)requestAnimationFrame(frame)}requestAnimationFrame(frame)});
    const a=await metrics();
    if(width<700) {
     await page.evaluate(async()=>{const max=Math.min(document.documentElement.scrollHeight-innerHeight,innerHeight*4);await new Promise(resolve=>{let start;function step(t){start??=t;const q=Math.min(1,(t-start)/1800);window.scrollTo(0,max*(q<.5?q*2:(1-q)*2));if(q<1)requestAnimationFrame(step);else resolve()}requestAnimationFrame(step)})});
    }else{
     await page.mouse.move(800,650);
     for(let k=0;k<8;k++){await page.mouse.wheel(0,k<4?700:-700);await page.waitForTimeout(190)}
    }
    const b=await metrics();
    const scroll=await page.evaluate(()=>{const p=window.__audit;p.sampling=false;return {frames:p.frames,tasks:p.tasks.length}});
    const frames=scroll.frames.filter(x=>x>0).sort((a,b)=>a-b),mean=frames.reduce((a,b)=>a+b,0)/(frames.length||1);
    const row={route,width,cpu,load,idleTaskMs:Math.round((j.TaskDuration-i.TaskDuration)*1000),idleScriptMs:Math.round((j.ScriptDuration-i.ScriptDuration)*1000),scroll:{fps:mean?Math.round(1000/mean):null,p95:Math.round(frames[Math.floor(frames.length*.95)]??0),layoutMs:Math.round((b.LayoutDuration-a.LayoutDuration)*1000),styleMs:Math.round((b.RecalcStyleDuration-a.RecalcStyleDuration)*1000),taskMs:Math.round((b.TaskDuration-a.TaskDuration)*1000)},errors};
    results.push(row);console.log(JSON.stringify({route,width,lcp:Math.round(load.lcp??0),blocking:Math.round(load.blocking),anim:load.animations,paused:load.paused,idle:row.idleTaskMs,scroll:row.scroll,errors}));
    if (errors.length) failures++;
    await writeFile(reportPath,JSON.stringify({browser:browser.version(),results},null,2));
   }catch(e){failures++;console.log("ERROR",route,width,String(e));}
   await context.close();
  }
 }
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r))}

if (failures) process.exitCode = 1;
