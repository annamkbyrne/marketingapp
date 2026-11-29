// GET /api/agents: super_admin. Lists the agents bundled with this deploy (api.md). Never returns the body.
import type { Config, Context } from "@netlify/functions";
import { loadAgents } from "./_lib/agents";
import { getConfig } from "./_lib/config";
import { errorResponse, json, logEvent, requireMethod, requireOwner } from "./_lib/http";

const FN = "agents-list";

export default async (req: Request, context: Context): Promise<Response> => {
  const bad = requireMethod(req, "GET");
  if (bad) return bad;
  try {
    const cfg = getConfig(process.env, context);
    const owner = await requireOwner(req, cfg, FN, context?.requestId);
    if (!owner.ok) return owner.response;
    const agents = await loadAgents();
    logEvent({ fn: FN, requestId: context?.requestId, status: 200, userId: owner.user.id });
    return json(
      200,
      agents.map((a) => ({
        id: a.id,
        name: a.name,
        firstName: a.firstName,
        model: a.model,
        modelId: a.modelId,
        personality: a.personality,
        description: a.description,
        knowledge: a.knowledge,
        knowledgeOmitted: a.knowledgeOmitted,
      })),
    );
  } catch {
    logEvent({ fn: FN, requestId: context?.requestId, status: 500, reason: "internal" });
    return errorResponse(500, "internal");
  }
};

export const config: Config = { path: "/api/agents" };
