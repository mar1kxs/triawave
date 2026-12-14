import { chromium } from "playwright";

const origin = process.env.COOKIE_AUDIT_ORIGIN ?? "http://127.0.0.1:5174/";
const browser = await chromium.launch({ headless: true, executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const context = await browser.newContext();
const page = await context.newPage();
const requests = [];
const responses = [];
const report = { origin, results: {} };
page.on("request", (request) => {
  if (/googletagmanager\.com\/gtag|google-analytics\.com|analytics\.google\.com|\/g\/collect/.test(request.url())) requests.push(request.url());
});
page.on("response", (response) => {
  if (/googletagmanager\.com\/gtag|google-analytics\.com|analytics\.google\.com|\/g\/collect/.test(response.url())) responses.push({ url: response.url(), status: response.status() });
});
const state = () => page.evaluate(() => ({
  consent: localStorage.getItem("triawave-cookie-consent"),
  script: document.querySelector("#triawave-ga4")?.src ?? null,
  gaDisable: window["ga-disable-G-L9308H9475"],
  gtag: typeof window.gtag,
  dataLayer: (window.dataLayer ?? []).map((item) => {
    const command = Array.isArray(item) ? item : Object.prototype.toString.call(item) === "[object Arguments]" ? Array.from(item) : [];
    return command.slice(0, 3);
  }),
  tallyIframes: [...document.querySelectorAll("iframe")].filter((frame) => /tally/i.test(frame.src)).map((frame) => frame.src),
  localStorage: Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)])),
  sessionStorage: Object.fromEntries(Object.keys(sessionStorage).map((key) => [key, sessionStorage.getItem(key)])),
}));
const cookies = async () => (await context.cookies()).filter((cookie) => /^_ga(?:_|$)/.test(cookie.name)).map(({ name, domain, path, expires }) => ({ name, domain, path, expires, expiresIso: expires > 0 ? new Date(expires * 1000).toISOString() : "session" }));
const allCookies = async () => (await context.cookies()).map(({ name, domain, path, expires }) => ({ name, domain, path, expires, expiresIso: expires > 0 ? new Date(expires * 1000).toISOString() : "session" }));
const collectionCount = () => requests.filter((url) => /\/g\/collect/.test(url)).length;
const pageViewCount = () => requests.filter((url) => { try { return new URL(url).searchParams.get("en") === "page_view"; } catch { return false; } }).length;
const requestSummary = (url) => { const parsed = new URL(url); return `${parsed.hostname}${parsed.pathname}${parsed.searchParams.get("en") ? `?en=${parsed.searchParams.get("en")}` : ""}`; };
const assert = (condition, message) => { if (!condition) throw new Error(message); };
try {
  await page.goto(origin, { waitUntil: "domcontentloaded", timeout: 15000 });
  await page.getByRole("button", { name: /ACCEPT ALL/i }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(1000);
  report.results.preConsent = { state: await state(), allCookies: await allCookies(), gaCookies: await cookies(), requests: [...requests] };
  assert(!report.results.preConsent.state.script && report.results.preConsent.state.gtag === "undefined", "GA initialized before consent");
  assert(requests.length === 0, "GA-related network request occurred before consent");

  await page.getByRole("button", { name: /REJECT OPTIONAL COOKIES/i }).click();
  report.results.reject = { state: await state(), gaCookies: await cookies(), collectionCount: collectionCount() };
  assert(JSON.parse(report.results.reject.state.consent).analytics === false, "Reject did not persist analytics:false");
  await page.reload({ waitUntil: "domcontentloaded" });
  report.results.rejectReload = { bannerCount: await page.getByRole("button", { name: /REJECT OPTIONAL COOKIES/i }).count(), state: await state() };
  assert(report.results.rejectReload.bannerCount === 0, "Banner reappeared after rejection");

  await page.getByRole("button", { name: "Cookie Settings" }).click();
  await page.getByLabel("Enable analytics cookies").check();
  await page.getByRole("button", { name: "Save Preferences" }).click();
  await page.waitForTimeout(5000);
  report.results.grant = { state: await state(), allCookies: await allCookies(), gaCookies: await cookies(), requests: [...requests], responses: [...responses], pageViews: pageViewCount() };
  assert(JSON.parse(report.results.grant.state.consent).analytics === true, "Grant not persisted");
  assert(report.results.grant.state.script?.includes("G-L9308H9475"), "GA tag script did not load");
  assert(pageViewCount() === 1, `Expected one initial page_view; observed ${pageViewCount()}`);

  const beforeRoute = pageViewCount();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "About" }).click();
  await page.waitForTimeout(2500);
  report.results.spaNavigation = { pageViewsBefore: beforeRoute, pageViewsAfter: pageViewCount(), newRequests: requests.slice(1) };
  assert(pageViewCount() === beforeRoute + 1, `SPA navigation should add one page_view; saw ${pageViewCount() - beforeRoute}`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);
  report.results.grantReload = { bannerCount: await page.getByRole("button", { name: /ACCEPT ALL/i }).count(), state: await state() };
  assert(report.results.grantReload.bannerCount === 0, "Banner reappeared after analytics grant");

  await page.getByRole("button", { name: "Cookie Settings" }).click();
  await page.getByLabel("Enable analytics cookies").uncheck();
  await page.getByRole("button", { name: "Save Preferences" }).click();
  await page.waitForTimeout(1500);
  const requestsAtWithdrawal = requests.length;
  report.results.withdrawal = { state: await state(), gaCookies: await cookies(), requestsAtWithdrawal };
  assert(JSON.parse(report.results.withdrawal.state.consent).analytics === false, "Withdrawal not persisted");
  assert(!report.results.withdrawal.state.script, "GA script element remains after withdrawal");
  assert(report.results.withdrawal.gaCookies.length === 0, "Accessible GA cookies remain after withdrawal");
  await page.waitForTimeout(1000);
  report.results.postWithdrawalNetwork = { before: requestsAtWithdrawal, after: requests.length, requests: [...requests] };
  assert(requests.length === requestsAtWithdrawal, "GA request occurred after withdrawal");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);
  report.results.withdrawalReload = { state: await state(), gaCookies: await cookies() };
  assert(!report.results.withdrawalReload.state.script, "Reload reactivated GA after withdrawal");

  await page.getByRole("button", { name: "Cookie Settings" }).click();
  await page.getByLabel("Enable analytics cookies").check();
  await page.getByRole("button", { name: "Save Preferences" }).click();
  await page.waitForTimeout(4000);
  report.results.regrant = { state: await state(), gaCookies: await cookies(), requests: [...requests], responses: [...responses], pageViews: pageViewCount() };
  assert(JSON.parse(report.results.regrant.state.consent).analytics === true, "Regrant did not persist");
  assert(report.results.regrant.state.script?.includes("G-L9308H9475"), "GA did not reactivate after regrant");
  report.results.tally = { iframeSources: (await state()).tallyIframes };

  const acceptContext = await browser.newContext();
  const acceptPage = await acceptContext.newPage();
  const acceptRequests = [];
  acceptPage.on("request", (request) => {
    if (/googletagmanager\.com\/gtag|google-analytics\.com|analytics\.google\.com|\/g\/collect/.test(request.url())) acceptRequests.push(request.url());
  });
  await acceptPage.goto(origin, { waitUntil: "domcontentloaded", timeout: 15000 });
  await acceptPage.getByRole("button", { name: /ACCEPT ALL/i }).click();
  await acceptPage.waitForTimeout(5000);
  const accepted = await acceptPage.evaluate(() => JSON.parse(localStorage.getItem("triawave-cookie-consent") ?? "null"));
  const acceptPageViews = () => acceptRequests.filter((url) => { try { return new URL(url).searchParams.get("en") === "page_view"; } catch { return false; } }).length;
  assert(accepted?.analytics === true, "Accept All did not store analytics:true");
  assert(acceptPageViews() === 1, `Accept All should produce one initial page_view; observed ${acceptPageViews()}`);
  const acceptedPageViewsBeforeReload = acceptPageViews();
  await acceptPage.reload({ waitUntil: "domcontentloaded" });
  await acceptPage.waitForTimeout(2500);
  const acceptedReload = await acceptPage.evaluate(() => ({
    consent: JSON.parse(localStorage.getItem("triawave-cookie-consent") ?? "null"),
    banner: !!document.querySelector(".cookie-banner"),
    script: !!document.querySelector("#triawave-ga4"),
  }));
  assert(acceptedReload.consent?.analytics === true && !acceptedReload.banner && acceptedReload.script, "Accept All preference was not respected after reload");
  assert(acceptPageViews() === acceptedPageViewsBeforeReload + 1, `Reload should add one page_view; observed ${acceptPageViews() - acceptedPageViewsBeforeReload}`);
  report.results.acceptAll = { consent: accepted, initialPageViews: acceptedPageViewsBeforeReload, reload: acceptedReload, totalPageViewsAfterReload: acceptPageViews(), analyticsRequests: acceptRequests.length };
  console.log(JSON.stringify({
    origin,
    preConsent: { tag: report.results.preConsent.state.script, gtag: report.results.preConsent.state.gtag, requests: report.results.preConsent.requests.length, cookies: report.results.preConsent.allCookies, storage: { localStorage: report.results.preConsent.state.localStorage, sessionStorage: report.results.preConsent.state.sessionStorage } },
    rejectAndReload: { consent: report.results.rejectReload.state.consent, bannerReappeared: report.results.rejectReload.bannerCount > 0, requestsBeforeGrant: report.results.reject.collectionCount },
    consentGrant: { measurementId: new URL(report.results.grant.state.script).searchParams.get("id"), pageViews: report.results.grant.pageViews, cookies: report.results.grant.allCookies, storage: { localStorage: report.results.grant.state.localStorage, sessionStorage: report.results.grant.state.sessionStorage }, responses: report.results.grant.responses.map(({ url, status }) => ({ request: requestSummary(url), status })) },
    spaNavigation: report.results.spaNavigation,
    acceptAllAndReload: report.results.acceptAll,
    withdrawal: { consent: report.results.withdrawal.state.consent, gaDisable: report.results.withdrawal.state.gaDisable, scriptElementRemoved: !report.results.withdrawal.state.script, remainingGaCookies: report.results.withdrawal.gaCookies.length, requestsAfterWithdrawal: report.results.postWithdrawalNetwork.after - report.results.postWithdrawalNetwork.before, reloadNoTag: !report.results.withdrawalReload.state.script },
    regrant: { consent: report.results.regrant.state.consent, pageViews: report.results.regrant.pageViews, cookies: report.results.regrant.gaCookies },
    tally: report.results.tally,
  }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ failure: String(error), resultsCompleted: Object.keys(report.results), finalRequests: requests.map((url) => { try { const parsed = new URL(url); return `${parsed.hostname}${parsed.pathname}${parsed.searchParams.get("en") ? `?en=${parsed.searchParams.get("en")}` : ""}`; } catch { return url; } }) }, null, 2));
  process.exitCode = 1;
} finally {
  await browser.close();
}
