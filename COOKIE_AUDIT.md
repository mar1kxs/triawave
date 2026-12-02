# Triawave Cookie and Browser Storage Audit

Audit date: 2026-12-02  
Test target: local Vite application at `http://127.0.0.1:5173/`  
Verification: Playwright-driven Chrome/Chromium browser, fresh browser contexts, actual storage/cookie inspection and network request/response events. DevTools Application and Network panels were not opened; production hostname behavior was not tested.

## Verification results

| Scenario | Result | Observed evidence |
|---|---|---|
| Fresh page before consent | **Passed** | No GA script element, `window.gtag` undefined, no GA cookies and no requests to Google Tag Manager or Analytics. |
| Reject optional cookies | **Passed** | `triawave-cookie-consent` stored `analytics:false`; no collection request. The banner stayed hidden after reload. |
| Accept all | **Passed** | Stored `analytics:true`; GA4 initialized and sent one initial `page_view`. |
| Analytics toggle and Save Preferences | **Passed** | Footer Cookie Settings opened the modal; the checkbox was changed through a real locator interaction and preferences were saved. The checkbox was initially not clickable because its decorative switch track covered it. CSS now places the input above the track and makes the track ignore pointer events. |
| Accepted preference after reload | **Passed** | Preference persisted, banner stayed hidden, GA4 initialized, and exactly one page view was added for the reloaded document. |
| SPA navigation | **Passed** | Navigating to `/about` added exactly one `page_view`; the initial document had exactly one. GA4 also sent a `scroll` event during the run. |
| Withdraw consent | **Passed** | Saved `analytics:false`; `ga-disable-G-L9308H9475` became true; the script element was removed; accessible GA cookies disappeared; no additional Analytics requests appeared during the observation window. Reload did not reactivate the tag. |
| Grant again after withdrawal | **Passed** | Settings accepted analytics again; GA4 initialized and sent one new initial page view. |
| Tally embed | **Not applicable** | No Tally iframe exists in the current app. Tally cookies and storage therefore could not be inspected here. |

The runner is available as `npm run audit:cookies` ([scripts/cookie-audit.mjs](./scripts/cookie-audit.mjs)); Playwright is a development dependency. It uses clean contexts and records requests to `googletagmanager.com`, `google-analytics.com`, and `analytics.google.com`, including `/g/collect` events. The observed GA loader returned HTTP 200; collection requests to `region1.google-analytics.com/g/collect` returned HTTP 204. No redirects or blocks were observed.

## A. Website cookies and browser storage

Confirmed from source and browser inspection:

| Name | Provider | Purpose | Category | Storage type | Expiration / creation |
|---|---|---|---|---|---|
| `triawave-cookie-consent` | Triawave | Stores `{version, necessary, analytics, decidedAt}` preferences | Necessary / preference | localStorage | No time-based expiry is configured. Written after a choice and overwritten after preference changes. Not present in the clean pre-consent state. |
| `twpSeen-v3` | Triawave | Remembers that the preloader ran, so it is suppressed for the rest of the tab session | Functional | sessionStorage | Current tab session. Source writes it after the preloader completes; browser inspection observed value `1` after completion. It was absent in the earlier clean pre-consent snapshot. |
| `_ga` | Google Analytics 4, set on the Triawave page origin | Distinguishes browser users for analytics | Analytics | Cookie | Created after analytics consent. In the local Chromium run, Domain `127.0.0.1`, Path `/`, and browser expiration was about 400 days after creation (observed expiry: `2028-01-06T22:04:37.602Z`). |
| `_ga_L9308H9475` | Google Analytics 4, set on the Triawave page origin | Persists GA4 session/state for Measurement ID `G-L9308H9475` | Analytics | Cookie | Created after analytics consent. In the local Chromium run, Domain `127.0.0.1`, Path `/`, and browser expiration was about 400 days after creation (observed expiry: `2028-01-06T22:04:37.611Z`). |

The GA cookies were first-party cookies in this local test: the browser reported the page host as their domain, even though collection requests went to Google. The implementation does not set an explicit GA cookie expiration option; the dates above are the browser-observed expiry values for this run, not a production-domain guarantee. No other cookies were observed in the clean pre-consent state or in the GA cookie inventory after grant. No additional GA-related localStorage or sessionStorage item was observed. `window.dataLayer` and `window.gtag` are in-memory JavaScript values, not persistent browser storage.

## B. Consent storage

- **Mechanism/key:** First-party `localStorage`, key `triawave-cookie-consent`.
- **Stored fields:** `version` (currently `1`), `necessary` (`true`), `analytics` (boolean), and `decidedAt` (ISO timestamp).
- **Timestamp:** Recorded each time the user accepts, rejects, or saves updated preferences.
- **Retention:** No expiry is configured. The record remains until overwritten or browser storage is cleared.
- **Configuration changes:** `readConsent()` accepts only version `1` with a boolean analytics field. Missing, malformed, or version-mismatched data is treated as no valid consent and the banner is shown. A later choice overwrites the stored value.
- **Withdrawal/update:** Footer Cookie Settings reopens the preference modal. Saving analytics off writes a new record with `analytics:false` and a new timestamp, sets `ga-disable-G-L9308H9475`, sends a denied consent update when the tag is present, removes accessible `_ga*` cookies for the host/domain at `/`, and removes the tag script element. The already evaluated JavaScript may remain in memory until reload; the test observed no further Analytics collection requests after withdrawal. The clean reload stayed opted out.

## C. GA4 cookies and requests

The source configures Measurement ID `G-L9308H9475` and sets `send_page_view:false`; there is no explicit cookie lifetime override in the source. Observed cookies:

| Cookie | Domain | Path | Browser-observed expiry | First/third party |
|---|---|---|---|---|
| `_ga` | `127.0.0.1` | `/` | `2028-01-06T21:58:11Z` in the recorded run, approximately 400 days after issue | First-party for the tested local origin |
| `_ga_L9308H9475` | `127.0.0.1` | `/` | `2028-01-06T21:58:11Z` in the recorded run, approximately 400 days after issue | First-party for the tested local origin |

Before consent there was no GA script, tag function, GA cookie, or analytics request. After consent, `https://www.googletagmanager.com/gtag/js?id=G-L9308H9475` loaded successfully (HTTP 200); GA collection requests went to `https://region1.google-analytics.com/g/collect` (HTTP 204). One page view was observed for initial consent, exactly one additional page view on SPA navigation, one after an accepted reload, and one after regrant. Withdrawal caused no further GA requests during the test observation window. Reload after withdrawal did not initialize GA. No GA-specific localStorage or sessionStorage was observed.

The audit found a missing page view on a fresh page load with a saved analytics preference. The app now sends one explicit initial event for that case, while continuing to avoid a second event when consent is granted during the current page. The tested reload and SPA route each produced one page view.

## D. Tally forms

There is no embedded Tally iframe in the current application (browser DOM check returned no Tally iframe; source inspection also found no embed). Tally cookies, localStorage, and sessionStorage cannot be audited against this app until an actual Tally embed is present. If one is added, inspect the iframe's own origin in a browser context that allows its storage to be viewed, and repeat before/after consent and form interaction.

## E. Consolidated inventory

| Name | Provider | Purpose | Category | Storage Type | Expiration |
|---|---|---|---|---|---|
| `triawave-cookie-consent` | Triawave | Consent preferences and timestamp | Necessary / preference | localStorage | No configured expiry; until overwritten or cleared |
| `twpSeen-v3` | Triawave | Preloader shown state | Functional | sessionStorage | Current tab session |
| `_ga` | Google Analytics 4 on Triawave origin | Distinguish users for analytics | Analytics | Cookie | Observed local expiry about 400 days after creation |
| `_ga_L9308H9475` | Google Analytics 4 on Triawave origin | GA4 session/state | Analytics | Cookie | Observed local expiry about 400 days after creation |

All four names above were **confirmed in source and/or browser testing**. The two GA cookies were browser-observed only after analytics consent. No marketing storage or Tally storage was confirmed. Production hostname/domain behavior remains **unverified**.

## F. Cookie Policy technical notes

The current implementation uses necessary preference storage (`triawave-cookie-consent`), functional session storage (`twpSeen-v3`), and optional GA4 analytics (`_ga`, `_ga_L9308H9475`). The tested GA loader and collection endpoints are Google services; GA cookies were first-party to the tested site origin. No marketing cookies or Tally embed were found. Consent can be accepted or rejected in the banner and changed or withdrawn through **Cookie Settings** in the footer. The user choice has no configured time-based expiry. The browser-observed GA cookie lifetime on the local host was about 400 days; verify on the production hostname before publishing that as a site-wide duration.

This report documents observed implementation behavior and is not legal advice or a compliance determination.
