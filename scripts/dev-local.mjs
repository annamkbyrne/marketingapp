// scripts/dev-local.mjs: build the site, start the mock services, then the local Netlify stand-in.
// Cross-platform (no shell syntax). Usage: npm run dev:local [-- --no-build]
// Owner: netlify-engineer. Test-only values below are fake; real secrets are never read here.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.PORT || "8888";
const MOCK_PORT = process.env.MOCK_PORT || "9999";
const mock = `http://localhost:${MOCK_PORT}`;

const env = {
  ...process.env,
  PORT,
  MOCK_PORT,
  URL: `http://localhost:${PORT}`,
  CONTEXT: "dev",
  ANTHROPIC_API_KEY: "test-key",
  ANTHROPIC_BASE_URL: `${mock}/anthropic`,
  GITHUB_API_URL: `${mock}/github`,
  GITHUB_TOKEN: "test-token",
  GITHUB_REPO: "annamkbyrne/marketingapp",
  GITHUB_BRANCH: "main",
  // Routed through the local server (LOCAL_PROXY) so the browser stays same-origin and the CSP is not loosened.
  SUPABASE_URL: `http://localhost:${PORT}/supabase`,
  SUPABASE_ANON_KEY: "test-anon-key",
  LOCAL_PROXY: `/supabase=${mock}`,
  ALLOW_TEST_OVERRIDES: "1", // placeholder name; Rook/Quinn may rename the gating flag
  DAILY_TOKEN_BUDGET: process.env.DAILY_TOKEN_BUDGET || "500000",
};

const children = [];
const run = (cmd, args, opts = {}) => {
  const c = spawn(cmd, args, { cwd: ROOT, stdio: "inherit", env, ...opts });
  children.push(c);
  return c;
};
const stopAll = (code = 0) => { for (const c of children) c.kill("SIGTERM"); process.exit(code); };
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => stopAll(0));

if (!process.argv.includes("--no-build")) {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const code = await new Promise((resolve) => run(npm, ["run", "build"], { shell: process.platform === "win32" }).on("exit", resolve));
  if (code !== 0) { console.error("[dev-local] build failed; fix it or run with --no-build to serve the last dist/."); process.exit(code ?? 1); }
}

const mocks = run(process.execPath, ["scripts/mock-services.mjs"]);
mocks.on("exit", (code) => { if (code) stopAll(code); });
for (let i = 0; ; i++) {
  try { if ((await fetch(`${mock}/__mock/health`)).ok) break; } catch { /* not up yet */ }
  if (i > 50) { console.error("[dev-local] mock services did not start"); stopAll(1); }
  await new Promise((r) => setTimeout(r, 100));
}

const server = run(process.execPath, ["scripts/local-server.mjs"]);
server.on("exit", (code) => stopAll(code ?? 0));
console.log(`[dev-local] open http://localhost:${PORT}  (owner@example.com / correct-horse-battery-staple)`);
