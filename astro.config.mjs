import { defineConfig } from "astro/config";

// Netlify sets URL (primary site URL) and DEPLOY_PRIME_URL at build time.
// Locally, fall back to the dev server address. SITE_URL can override both.
const site = process.env.SITE_URL || process.env.URL || "http://localhost:4321";

export default defineConfig({
  output: "static", // plain files in dist/; Functions and the edge gate handle everything dynamic
  site,
  trailingSlash: "always", // matches /login/ and the member-gate redirects
  build: { format: "directory" },
  devToolbar: { enabled: false },
});
