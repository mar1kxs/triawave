import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Prerendered pages share the full design stylesheet before hydration.
  build: { cssCodeSplit: false, manifest: true },
});
