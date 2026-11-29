// GET /api/config: public. Returns ONLY values that are public by design (api.md; Rook §3.4, test §5.40).
import type { Config, Context } from "@netlify/functions";
import { getConfig } from "./_lib/config";
import { errorResponse, json, logEvent, requireMethod } from "./_lib/http";

export default async (req: Request, context: Context): Promise<Response> => {
  const bad = requireMethod(req, "GET");
  if (bad) return bad;
  try {
    const cfg = getConfig(process.env, context);
    if (!cfg.supabase) return errorResponse(503, "not_configured");
    return json(200, { supabaseUrl: cfg.supabase.url, supabaseAnonKey: cfg.supabase.anonKey });
  } catch {
    logEvent({ fn: "config", requestId: context?.requestId, status: 503, reason: "config_invalid" });
    return errorResponse(503, "not_configured");
  }
};

export const config: Config = { path: "/api/config" };
