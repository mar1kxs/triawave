import { renderToString } from "react-dom/server";
import App from "./app/App";
import { loadPage } from "./app/pageLoader";

export { SEO_ROUTES, canonicalForPath, robotsForRoute, seoForPath, socialImageForPath, structuredDataForPath } from "./app/seo";
export { SITE } from "./config/site";
export { pageEntryForPath } from "./app/pageLoader";

export async function render(path: string) {
  const page = await loadPage(path);
  return renderToString(<App initialPath={path} initialPage={page} />);
}
