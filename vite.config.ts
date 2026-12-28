// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Vercel serves the app's own pages while the Lovable-hosted server keeps the private
// account and answer work. A Vercel build therefore renders in the browser and writes
// static documents, so no app code and no private key ever runs on Vercel.
const clientOnly = process.env["VITE_CLIENT_ONLY"] === "1";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    ...(clientOnly ? { prerender: { enabled: true, crawlLinks: false } } : {}),
  },
  vite: {
    define: {
      "import.meta.env.VITE_CLIENT_ONLY": JSON.stringify(clientOnly ? "1" : ""),
    },
  },
});
