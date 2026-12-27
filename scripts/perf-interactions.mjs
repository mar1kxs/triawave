import { chromium } from "playwright";
import { preview } from "vite";
const server=await preview({preview:{host:"127.0.0.1",port:4198,strictPort:true}});
let browser;const failures=[], checks=[];
const check=(name,ok,details)=>{checks.push({name,ok,details});if(!ok)failures.push(name)};
try{
browser=await chromium.launch({channel:"chrome",headless:true});
for(const width of [1440,390]){
 const c=await browser.newContext({viewport:{width,height:width<700?844:900},isMobile:width<700,hasTouch:width<700,deviceScaleFactor:width<700?3:1});
 const p=await c.newPage();p.setDefaultTimeout(7000);const errors=[];const requests=[];
 p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
 p.on("request",r=>requests.push(r.url()));
 await p.goto("http://127.0.0.1:4198/");await p.waitForTimeout(1200);
 if(width>700){
  await p.mouse.wheel(0,700);await p.waitForTimeout(800);
  check("desktop wheel after idle",await p.evaluate(()=>scrollY>100),await p.evaluate(()=>scrollY));
  await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(500);
  await p.getByRole("button",{name:"Services",exact:true}).hover();
  check("desktop services menu",await p.locator("#services-menu").isVisible());
  await p.keyboard.press("Escape");
 }else{
  await p.getByRole("button",{name:"Open menu"}).click();
  check("mobile menu opens",await p.getByRole("navigation",{name:"Mobile navigation"}).isVisible());
  await p.getByRole("navigation",{name:"Mobile navigation"}).getByRole("link",{name:"Work"}).click();
  await p.waitForURL("**/work");
  check("mobile navigation",await p.locator("h1").textContent()==="Projects");
  await p.goBack();await p.waitForTimeout(500);
 }
 await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(500);
 const nav=width>700?p.locator('.desktop-nav a[href="/work"]'):null;
 if(nav){await nav.click();await p.waitForURL("**/work");}
 else {await p.getByRole("button",{name:"Open menu"}).click();await p.getByRole("navigation",{name:"Mobile navigation"}).getByRole("link",{name:"Work"}).click();await p.waitForURL("**/work");}
 const anchor=p.locator('a[href="#work-projects"]');
 await anchor.evaluate(e=>e.click());await p.waitForTimeout(900);
 check("work anchor "+width,new URL(p.url()).pathname==="/work"&&new URL(p.url()).hash==="#work-projects"&&await p.evaluate(()=>scrollY>0));
 await p.goBack();await p.waitForTimeout(500);await p.goForward();await p.waitForTimeout(500);
 check("history "+width,new URL(p.url()).pathname==="/work");
 await p.setViewportSize({width:width>700?390:1440,height:900});await p.waitForTimeout(400);
 check("resize overflow "+width,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1));
 if(width>700){
  await p.goto("http://127.0.0.1:4198/services/website-strategy");await p.waitForTimeout(800);
  const card=p.locator(".service-project-card").first();
  check("hover art deferred",await card.locator(".service-project-card-hover-image").count()===0);
  await card.hover();await p.waitForTimeout(1200);
  check("hover artwork loads",await card.locator('[data-artwork-ready="true"]').count()>0);
 }
 const broken=await p.evaluate(()=>Array.from(document.images).filter(i=>i.complete&&i.currentSrc&&i.naturalWidth===0).map(i=>i.currentSrc));
 check("broken images "+width,!broken.length,broken);check("console "+width,!errors.length,errors);
 await c.close();
}
const c=await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce"});
const p=await c.newPage();await p.goto("http://127.0.0.1:4198/");await p.waitForTimeout(500);
check("reduced motion",await p.evaluate(()=>!document.documentElement.matches(".hm-on,.hm-m")&&document.querySelectorAll("[data-home-motion-pending]").length===0));
await c.close();
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r))}
console.log(JSON.stringify({checks,failures},null,2));if(failures.length)process.exitCode=1;
