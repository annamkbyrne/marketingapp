// scripts/local-server.mjs: local stand-in for Netlify (static files + Functions). Owner: netlify-engineer.
//
// What it does
//  - Serves dist/ with the [[headers]] from netlify.toml (static files only, like Netlify).
//  - Bundles each top-level netlify/functions/*.mts (and .ts/.mjs/.js) with esbuild, matches requests to
//    each module's config.path (":param" and "*" supported), and calls
//    handler(Request, { params, site, requestId, ... }). Responses stream (SSE is not buffered).
//  - Sets globalThis.__SOLO_BLOBS__ = new Map() BEFORE importing functions (Blobs shim contract,
//    see docs/guides/local-development.md).
//  - Reads process.env plus an optional .env.local (never committed). Real env wins over the file.
//  - Optional LOCAL_PROXY="/supabase=http://localhost:9999" forwards a path prefix to a mock, so the
//    browser stays same-origin and the CSP (connect-src 'self') needs no loosening.
//
// Not emulated: rateLimit, edge functions (there are none), scheduled functions, deploy contexts.
// Logs one line per request: method, path (no query), status, ms. Never headers or bodies.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import { parse as parseToml } from "smol-toml";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.resolve(process.env.LOCAL_DIST_DIR || path.join(ROOT, "dist"));
const FUNCTIONS_DIR = path.resolve(process.env.LOCAL_FUNCTIONS_DIR || path.join(ROOT, "netlify", "functions"));
const OUT_DIR = path.join(ROOT, ".netlify-local", "functions");

// ------------------------------------------------------------------ env

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, ""); // trailing comment on unquoted values
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}
loadEnvFile(path.join(ROOT, ".env.local"));

const PORT = Number(process.env.PORT || 8888);
const SITE_URL = process.env.URL || `http://localhost:${PORT}`;
process.env.URL ??= SITE_URL;
process.env.CONTEXT ??= "dev"; // Netlify sets CONTEXT; "dev" means not production

// Netlify global used by v2 functions (Netlify.env.get).
globalThis.Netlify = {
  env: {
    get: (k) => process.env[k],
    set: (k, v) => void (process.env[k] = String(v)),
    delete: (k) => void delete process.env[k],
    has: (k) => process.env[k] !== undefined,
    toObject: () => ({ ...process.env }),
  },
};

// Blobs shim contract: functions' _lib/blobs.ts uses this Map when it exists.
globalThis.__SOLO_BLOBS__ = new Map();

// ------------------------------------------------------------------ headers from netlify.toml

function pathPattern(p) {
  const esc = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/:[A-Za-z_]\w*/g, "[^/]+");
  return new RegExp(`^${esc}$`);
}
let headerRules = [];
try {
  const toml = parseToml(fs.readFileSync(path.join(ROOT, "netlify.toml"), "utf8"));
  headerRules = (toml.headers ?? []).map((h) => ({ re: pathPattern(h.for), values: h.values ?? {} }));
} catch (e) {
  console.error(`[local] could not read netlify.toml headers: ${e.message}`);
}
function headersFor(urlPath) {
  const out = new Map(); // lower-case name -> [name, value]; later rules override earlier ones
  for (const r of headerRules) {
    if (!r.re.test(urlPath)) continue;
    for (const [k, v] of Object.entries(r.values)) out.set(k.toLowerCase(), [k, String(v)]);
  }
  return [...out.values()];
}

// ------------------------------------------------------------------ static files

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml", ".pdf": "application/pdf", ".md": "text/markdown; charset=utf-8", ".csv": "text/csv; charset=utf-8",
  ".zip": "application/zip", ".wasm": "application/wasm", ".map": "application/json; charset=utf-8",
  ".pf_meta": "application/octet-stream", ".pf_index": "application/octet-stream", ".pf_fragment": "application/octet-stream",
  ".pagefind": "application/octet-stream",
};

function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch { return false; }
}

/** Map a URL path to a file under dist/, or null. Never leaves dist/. */
function resolveStatic(urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); } catch { return null; }
  if (decoded.includes("\0") || decoded.includes("\\")) return null;
  const base = path.resolve(DIST);
  const target = path.resolve(base, "." + path.posix.normalize("/" + decoded));
  if (target !== base && !target.startsWith(base + path.sep)) return null;
  const candidates = decoded.endsWith("/") ? [path.join(target, "index.html")] : [target, path.join(target, "index.html"), target + ".html"];
  return candidates.find(isFile) ?? null;
}

function serveStatic(req, res, urlPath) {
  let file = resolveStatic(urlPath);
  let status = 200;
  if (!file) {
    const nf = path.join(DIST, "404.html");
    file = isFile(nf) ? nf : null;
    status = 404;
  }
  const headers = { "cache-control": "public, max-age=0, must-revalidate" }; // Netlify's default for static files
  if (!file) {
    res.writeHead(404, { ...headers, "content-type": "text/plain; charset=utf-8" });
    res.end(req.method === "HEAD" ? undefined : "Not found");
    return 404;
  }
  const stat = fs.statSync(file);
  headers["content-type"] = MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  headers["content-length"] = String(stat.size);
  headers["last-modified"] = stat.mtime.toUTCString();
  for (const [k, v] of headersFor(urlPath)) {
    for (const existing of Object.keys(headers)) if (existing.toLowerCase() === k.toLowerCase()) delete headers[existing];
    headers[k] = v;
  }
  res.writeHead(status, headers);
  if (req.method === "HEAD") res.end();
  else fs.createReadStream(file).pipe(res);
  return status;
}

// ------------------------------------------------------------------ functions loader

function compileRoute(p) {
  const names = [];
  const src = p
    .split("/")
    .map((seg) => {
      if (seg === "*") return ".*";
      if (seg.startsWith(":")) { names.push(seg.slice(1)); return "([^/]+)"; }
      return seg.replace(/[.+?^${}()|[\]\\*]/g, "\\$&");
    })
    .join("/");
  return { re: new RegExp(`^${src}/?$`), names };
}

const routes = [];

async function loadFunctions() {
  if (!fs.existsSync(FUNCTIONS_DIR)) return;
  const entries = fs.readdirSync(FUNCTIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isFile() && /\.(mts|ts|mjs|js)$/.test(d.name) && !d.name.endsWith(".d.ts") && !/\.test\./.test(d.name))
    .map((d) => d.name);
  if (entries.length === 0) return;
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const stamp = Date.now(); // cache-busting import query
  for (const file of entries) {
    const name = file.replace(/\.[^.]+$/, "");
    try {
      // esbuild (not node --experimental-strip-types): handles extensionless imports and any TS syntax,
      // and is the same bundler Netlify uses (node_bundler = "esbuild"). npm packages stay external.
      await build({
        entryPoints: [path.join(FUNCTIONS_DIR, file)], outfile: path.join(OUT_DIR, `${name}.mjs`),
        bundle: true, platform: "node", format: "esm", target: "node22", packages: "external", logLevel: "silent", sourcemap: "inline",
      });
      const mod = await import(`${pathToFileURL(path.join(OUT_DIR, `${name}.mjs`)).href}?v=${stamp}`);
      if (typeof mod.default !== "function") throw new Error("no default export handler");
      const cfg = mod.config ?? {};
      const paths = [].concat(cfg.path ?? []);
      paths.push(`/.netlify/functions/${name}`); // Netlify always serves this too
      const methods = cfg.method ? [].concat(cfg.method).map((m) => String(m).toUpperCase()) : null;
      const background = name.endsWith("-background") || cfg.background === true;
      for (const p of paths) routes.push({ name, handler: mod.default, methods, background, ...compileRoute(p), literal: !p.includes(":") && !p.includes("*") });
      console.log(`[local] function ${name}: ${paths.slice(0, -1).join(", ") || "(default path only)"}${background ? " [background]" : ""}`);
    } catch (e) {
      console.error(`[local] function ${name} failed to load: ${String(e.message).split("\n")[0]}`);
    }
  }
  routes.sort((a, b) => Number(b.literal) - Number(a.literal)); // exact paths beat patterns
}

function matchRoute(method, pathname) {
  for (const r of routes) {
    const m = r.re.exec(pathname);
    if (!m) continue;
    if (r.methods && !r.methods.includes(method)) continue;
    const params = {};
    r.names.forEach((n, i) => { params[n] = decodeURIComponent(m[i + 1]); });
    return { route: r, params };
  }
  return null;
}

// ------------------------------------------------------------------ request plumbing

function toWebRequest(req, url, signal) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
    else if (v !== undefined) headers.set(k, v);
  }
  const hasBody = !["GET", "HEAD"].includes(req.method);
  return new Request(url, { method: req.method, headers, signal, ...(hasBody ? { body: Readable.toWeb(req), duplex: "half" } : {}) });
}

async function sendWebResponse(res, response, method) {
  const headers = {};
  for (const [k, v] of response.headers) if (k !== "set-cookie") headers[k] = v;
  const cookies = response.headers.getSetCookie?.() ?? [];
  if (cookies.length) headers["set-cookie"] = cookies;
  res.writeHead(response.status, headers);
  if (method === "HEAD" || !response.body) { res.end(); return; }
  const reader = response.body.getReader();
  res.on("close", () => reader.cancel().catch(() => {}));
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (res.destroyed) break;
      res.write(value); // written as it arrives: SSE streams, never buffers
    }
  } finally {
    res.end();
  }
}

// LOCAL_PROXY="/supabase=http://localhost:9999,/other=http://..." (path kept as is)
const proxies = (process.env.LOCAL_PROXY ?? "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
  const i = s.indexOf("=");
  return { prefix: s.slice(0, i), target: s.slice(i + 1).replace(/\/+$/, "") };
});

async function proxy(req, res, p, url) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (k !== "host" && v !== undefined) headers.set(k, Array.isArray(v) ? v.join(", ") : v);
  const hasBody = !["GET", "HEAD"].includes(req.method);
  const upstream = await fetch(`${p.target}${url.pathname}${url.search}`, {
    method: req.method, headers, ...(hasBody ? { body: Readable.toWeb(req), duplex: "half" } : {}),
  });
  await sendWebResponse(res, upstream, req.method);
  return upstream.status;
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url ?? "/", SITE_URL);
  let status = 500;
  try {
    const px = proxies.find((p) => url.pathname === p.prefix || url.pathname.startsWith(p.prefix + "/"));
    const hit = px ? null : matchRoute(req.method ?? "GET", url.pathname);
    if (px) {
      status = await proxy(req, res, px, url);
    } else if (hit) {
      const ac = new AbortController();
      res.on("close", () => { if (!res.writableFinished) ac.abort(); });
      const requestId = randomUUID();
      const context = {
        params: hit.params, requestId, site: { url: SITE_URL, id: "local" }, ip: req.socket.remoteAddress ?? "127.0.0.1",
        deploy: { context: process.env.CONTEXT }, geo: {}, account: { id: "local" }, server: { region: "local" },
        cookies: { get: () => undefined, set() {}, delete() {} }, waitUntil: (p) => void Promise.resolve(p).catch(() => {}),
        json: (body, init) => Response.json(body, init),
      };
      const webReq = toWebRequest(req, url, ac.signal);
      if (hit.route.background) {
        Promise.resolve().then(() => hit.route.handler(webReq, context)).catch((e) => console.error(`[local] background ${hit.route.name} failed: ${e?.name}: ${e?.message}`));
        res.writeHead(202); res.end();
        status = 202;
      } else {
        const response = await hit.route.handler(webReq, context);
        if (!(response instanceof Response)) throw new Error(`function ${hit.route.name} did not return a Response`);
        status = response.status;
        await sendWebResponse(res, response, req.method);
      }
    } else if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/.netlify/functions/")) {
      status = 404;
      res.writeHead(404, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify({ error: "not_found" }));
    } else if (req.method === "GET" || req.method === "HEAD") {
      status = serveStatic(req, res, url.pathname);
    } else {
      status = 405;
      res.writeHead(405, { allow: "GET, HEAD" }); res.end();
    }
  } catch (e) {
    console.error(`[local] error ${req.method} ${url.pathname}: ${e?.name}: ${e?.message}`); // no headers, no bodies
    if (!res.headersSent) {
      res.writeHead(500, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify({ error: "internal_error" }));
    } else res.end();
  } finally {
    console.log(`${req.method} ${url.pathname} ${status} ${Date.now() - started}ms`);
  }
});

await loadFunctions();
if (!fs.existsSync(DIST)) console.warn("[local] dist/ not found: run `npm run build` first (static pages will 404).");
server.listen(PORT, () => console.log(`[local] listening on ${SITE_URL} (static: dist/, functions: ${routes.length ? "loaded" : "none found"})`));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { server.close(); process.exit(0); });
