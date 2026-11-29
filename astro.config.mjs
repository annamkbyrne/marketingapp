import { defineConfig } from "astro/config";
import remarkNoHtml from "./src/lib/remark-no-html.mjs";

// Netlify sets URL (primary site URL) and DEPLOY_PRIME_URL at build time.
// Locally, fall back to the dev server address. SITE_URL can override both.
const site = process.env.SITE_URL || process.env.URL || "http://localhost:4321";

export default defineConfig({
  output: "static", // plain files in dist/; Functions and the edge gate handle everything dynamic
  site,
  trailingSlash: "always", // matches /login/ and the member-gate redirects
  build: { format: "directory" },
  devToolbar: { enabled: false },
  // No raw HTML from Markdown (threat model: frontend notes).
  markdown: { remarkPlugins: [remarkNoHtml] },
  // CSP is script-src 'self': never inline script bodies as data: URLs or inline <script>.
  vite: { build: { assetsInlineLimit: 0 } },
});
