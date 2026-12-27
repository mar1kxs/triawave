import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "@fontsource/space-grotesk/latin-300.css";
import "@fontsource/space-grotesk/latin-400.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import App from "./app/App";
import { loadPage } from "./app/pageLoader";
import { normalizePath } from "./config/routes";

import "./styles/index.css";

async function start() {
  const root = document.getElementById("root")!;
  const page = await loadPage(window.location.pathname);
  const app = (
    <React.StrictMode>
      <App initialPath={window.location.pathname} initialPage={page} />
    </React.StrictMode>
  );
  if (root.hasChildNodes() && document.documentElement.dataset.prerenderPath === normalizePath(window.location.pathname)) hydrateRoot(root, app);
  else createRoot(root).render(app);
}

void start();
