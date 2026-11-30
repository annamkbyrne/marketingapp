// _lib/config.ts: the ONLY place that reads process.env for the console functions (owner: Quinn).
// Security rules (docs/security/console-threat-model.md §3.5, T16; Atlas's Wave 2 decision):
// - ANTHROPIC_BASE_URL and GITHUB_API_URL are honoured ONLY when ALLOW_TEST_OVERRIDES === "1" AND the deploy
//   context is not production (env CONTEXT and context.deploy.context both checked). Otherwise the fixed
//   production URLs are used and "override_ignored" is logged with the variable NAME only.
// - The Anthropic baseURL is ALWAYS explicit, so the SDK never falls back to reading ANTHROPIC_BASE_URL itself.
// - Honoured overrides must be https:, or http: on localhost / 127.0.0.1 / [::1]. Anything else is a config error.
// - SUPABASE_URL must ALWAYS be the project URL https://<ref>.supabase.co (Atlas, fix round); a custom domain there
//   is a config error. SUPABASE_CUSTOM_DOMAIN is optional and only adds a second accepted token issuer. When
//   overrides are allowed, http://localhost or 127.0.0.1 (with port and path) is also accepted for the local mocks.
//   Invalid → `supabase: null` and endpoints answer 503 (fail closed).
import { logEvent } from "./http";

export const PROD_ANTHROPIC_URL = "https://api.anthropic.com";
export const PROD_GITHUB_API_URL = "https://api.github.com";
export const DEFAULT_DAILY_TOKEN_BUDGET = 2_000_000;
/** Rook T20: the branch only the production deploy may commit to. Previews use GITHUB_BRANCH=console-preview. */
export const PRODUCTION_BRANCH = "main";

export type Env = Record<string, string | undefined>;
export type DeployCtx = { deploy?: { context?: string } } | undefined;

export type AppConfig = {
  overridesAllowed: boolean;
  anthropic: { apiKey: string | null; baseURL: string };
  github: { token: string | null; repo: string | null; branch: string; apiUrl: string };
  /** null when SUPABASE_URL / SUPABASE_ANON_KEY are missing or invalid (fail closed). */
  supabase: { url: string; anonKey: string; issuers: string[] } | null;
  dailyTokenBudget: number;
  /** Netlify deploy context (context.deploy.context, else env CONTEXT); null when unknown. */
  deployContext: string | null;
  /**
   * Rook T20: true when a known non-production context is configured to write PRODUCTION_BRANCH on the REAL GitHub.
   * githubCfg() then returns null, so every function answers 503 not_configured before any GitHub call.
   */
  previewTargetsProduction: boolean;
  /** Optional defense in depth (T5): if set, the user id must also be in this list. */
  consoleOwnerIds: string[] | null;
};

export class ConfigError extends Error {
  constructor(public readonly variable: string) {
    super(`Invalid configuration: ${variable}`); // name only, never the value
    this.name = "ConfigError";
  }
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** An honoured override must be https, or plain http on a loopback host. Throws ConfigError otherwise. */
export function validateOverrideUrl(name: string, raw: string): string {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new ConfigError(name);
  }
  if (u.username || u.password) throw new ConfigError(name);
  if (u.protocol === "https:") return raw.replace(/\/+$/, "");
  if (u.protocol === "http:" && LOCAL_HOSTS.has(u.hostname)) return raw.replace(/\/+$/, "");
  throw new ConfigError(name);
}

export function overridesAllowed(env: Env, ctx?: DeployCtx): boolean {
  return env.ALLOW_TEST_OVERRIDES === "1" && env.CONTEXT !== "production" && ctx?.deploy?.context !== "production";
}

// Project refs are lowercase alphanumerics (20 today). Pinned to *.supabase.co; Rook's fallback pattern.
const SUPABASE_PROD = /^https:\/\/[a-z0-9-]{1,63}\.supabase\.co$/;

/** SUPABASE_URL is ALWAYS the project URL (Atlas, fix round; Supabase custom-domains docs read 2026-11-30: the project
 *  domain keeps working and tokens keep the project issuer). Loopback http only for the local mocks in test mode. */
function supabaseUrlOk(url: string, allowed: boolean): boolean {
  if (SUPABASE_PROD.test(url)) return true;
  if (allowed) {
    try {
      const u = new URL(url);
      return u.protocol === "http:" && LOCAL_HOSTS.has(u.hostname) && !u.username && !u.password;
    } catch {
      return false;
    }
  }
  return false;
}

/** Optional SUPABASE_CUSTOM_DOMAIN: an https origin only (no path, no credentials). Invalid → ignored and logged. */
function customDomain(env: Env): string | null {
  const raw = env.SUPABASE_CUSTOM_DOMAIN?.trim().replace(/\/+$/, "");
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" && !u.username && !u.password && u.pathname === "/" && !u.search && !u.hash && raw === u.origin) return u.origin;
  } catch { /* fall through */ }
  logEvent({ fn: "config", reason: "config_invalid", variable: "SUPABASE_CUSTOM_DOMAIN", result: "must be an https origin like https://auth.example.com" });
  return null;
}

function override(name: string, env: Env, allowed: boolean, prod: string): string {
  const raw = env[name]?.trim();
  if (!raw) return prod;
  if (!allowed) {
    logEvent({ fn: "config", reason: "override_ignored", variable: name });
    return prod;
  }
  return validateOverrideUrl(name, raw);
}

/**
 * Read and validate the environment. Throws ConfigError only for a bad honoured override (a test/local
 * misconfiguration); everything else degrades to `null` fields that the endpoints turn into 503.
 */
export function getConfig(env: Env = process.env, ctx?: DeployCtx): AppConfig {
  const allowed = overridesAllowed(env, ctx);

  const supaUrl = env.SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const anonKey = env.SUPABASE_ANON_KEY?.trim() ?? "";
  let supabase: AppConfig["supabase"] = null;
  if (supaUrl && anonKey) {
    if (supabaseUrlOk(supaUrl, allowed)) {
      // Rook S4 / Atlas: the iss pre-check accepts ${SUPABASE_URL}/auth/v1 or ${SUPABASE_CUSTOM_DOMAIN}/auth/v1.
      const custom = customDomain(env);
      const issuers = [`${supaUrl}/auth/v1`];
      if (custom && custom !== supaUrl) issuers.push(`${custom}/auth/v1`);
      supabase = { url: supaUrl, anonKey, issuers };
    } else {
      logEvent({ fn: "config", reason: "config_invalid", variable: "SUPABASE_URL", result: "must be the project URL https://<ref>.supabase.co" });
    }
  }

  const repo = env.GITHUB_REPO?.trim() ?? "";
  const repoOk = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(repo);
  if (repo && !repoOk) logEvent({ fn: "config", reason: "config_invalid", variable: "GITHUB_REPO" });
  const branch = env.GITHUB_BRANCH?.trim() || "main";
  const branchOk = /^[A-Za-z0-9._-]{1,100}$/.test(branch);
  if (!branchOk) logEvent({ fn: "config", reason: "config_invalid", variable: "GITHUB_BRANCH" });

  const budgetRaw = Number(env.DAILY_TOKEN_BUDGET);
  const dailyTokenBudget = Number.isFinite(budgetRaw) && budgetRaw > 0 ? Math.floor(budgetRaw) : DEFAULT_DAILY_TOKEN_BUDGET;

  const ids = (env.CONSOLE_OWNER_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);

  const githubApiUrl = override("GITHUB_API_URL", env, allowed, PROD_GITHUB_API_URL);
  const effectiveBranch = branchOk ? branch : "main";
  const deployContext = (ctx?.deploy?.context || env.CONTEXT || "").trim() || null;
  // Unknown context → don't block (production must keep working). Only a loopback mock GitHub (honoured test
  // override, never in production) is exempt: it can't reach the real repo. Rook R1: decide by the parsed hostname,
  // never by string equality with PROD_GITHUB_API_URL (https://API.GITHUB.COM, :443 and a trailing-dot host all reach
  // the real GitHub), and compare the branch case-insensitively.
  const mockGithub = (() => {
    try {
      return LOCAL_HOSTS.has(new URL(githubApiUrl).hostname);
    } catch {
      return false;
    }
  })();
  const previewTargetsProduction =
    deployContext !== null &&
    deployContext !== "production" &&
    effectiveBranch.toLowerCase() === PRODUCTION_BRANCH &&
    !mockGithub;

  return {
    overridesAllowed: allowed,
    anthropic: { apiKey: env.ANTHROPIC_API_KEY?.trim() || null, baseURL: override("ANTHROPIC_BASE_URL", env, allowed, PROD_ANTHROPIC_URL) },
    github: {
      token: env.GITHUB_TOKEN?.trim() || null,
      repo: repoOk ? repo : null,
      branch: effectiveBranch,
      apiUrl: githubApiUrl,
    },
    supabase,
    dailyTokenBudget,
    deployContext,
    previewTargetsProduction,
    consoleOwnerIds: ids.length ? ids : null,
  };
}

/**
 * GitHub client config for Kai's github.ts, or null (→ 503 not_configured) if the token or repo is missing, or if a
 * non-production deploy would write the production branch (Rook T20; logged with context and branch only).
 */
export function githubCfg(cfg: AppConfig, fn = "config"): { repo: string; branch: string; token: string; apiUrl: string } | null {
  const { token, repo, branch, apiUrl } = cfg.github;
  if (cfg.previewTargetsProduction) {
    logEvent({ fn, reason: "preview_targets_production_branch", context: cfg.deployContext, branch });
    return null;
  }
  return token && repo ? { repo, branch, token, apiUrl } : null;
}
