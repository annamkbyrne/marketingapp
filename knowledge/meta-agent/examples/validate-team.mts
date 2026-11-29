// Worked example: a validator the meta-agent runs before committing any change to the team.
// Checks the real .claude/agents, .claude/skills and knowledge/ folders against our rules and the official formats.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { parse as parseYaml } from "yaml";

const AGENT_FIELDS = new Set(["name", "description", "tools", "disallowedTools", "model", "permissionMode", "maxTurns", "autoCompactWindow",
  "skills", "mcpServers", "hooks", "memory", "background", "omitClaudeMd", "effort", "isolation", "color", "initialPrompt", "experimental",
  "personality" /* ours, read by the Agent Console; Claude Code ignores it */]);
const SKILL_FIELDS = new Set(["name", "description", "when_to_use", "argument-hint", "arguments", "disable-model-invocation", "user-invocable",
  "allowed-tools", "disallowed-tools", "model", "effort", "context", "agent", "background", "hooks", "paths", "shell", "metadata", "license", "compatibility"]);
const BUNDLED = new Set(["code-review", "simplify", "security-review", "init", "run", "verify", "loop", "ship", "steward"]);
const MODELS = new Set(["opus", "sonnet", "haiku", "inherit", "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]);

function frontmatter(path: string): { fm: Record<string, any>; body: string } {
  const text = readFileSync(path, "utf8");
  if (!text.startsWith("---\n")) throw new Error(`${path}: frontmatter must start on line 1`);
  const end = text.indexOf("\n---\n", 4);
  return { fm: parseYaml(text.slice(4, end)) ?? {}, body: text.slice(end + 5) };
}

export function validateTeam(repoRoot: URL): string[] {
  const problems: string[] = [];
  const skillsDir = new URL(".claude/skills/", repoRoot), agentsDir = new URL(".claude/agents/", repoRoot);
  const skills = new Set<string>();
  for (const dir of readdirSync(skillsDir)) {
    const p = new URL(`${dir}/SKILL.md`, skillsDir);
    if (!existsSync(p)) { problems.push(`skill ${dir}: missing SKILL.md`); continue; }
    const { fm } = frontmatter(p.pathname);
    for (const k of Object.keys(fm)) if (!SKILL_FIELDS.has(k)) problems.push(`skill ${dir}: unknown field "${k}" (silently ignored)`);
    if (fm.name && fm.name !== dir) problems.push(`skill ${dir}: name "${fm.name}" differs from folder`);
    if (!fm.description) problems.push(`skill ${dir}: no description`);
    if (`${fm.description ?? ""}${fm.when_to_use ?? ""}`.length > 1536) problems.push(`skill ${dir}: description over 1,536 chars`);
    if (fm["disable-model-invocation"] === true) problems.push(`skill ${dir}: disable-model-invocation blocks preloading into agents`);
    if (BUNDLED.has(dir)) problems.push(`skill ${dir}: clashes with a bundled skill`);
    if (readFileSync(p, "utf8").split("\n").length > 500) problems.push(`skill ${dir}: over 500 lines`);
    skills.add(dir);
  }
  const used = new Set<string>();
  for (const file of readdirSync(agentsDir).filter((f) => f.endsWith(".md"))) {
    const name = file.replace(/\.md$/, "");
    const { fm, body } = frontmatter(new URL(file, agentsDir).pathname);
    for (const k of Object.keys(fm)) if (!AGENT_FIELDS.has(k)) problems.push(`agent ${name}: unknown field "${k}" (silently ignored)`);
    if (!fm.name || !fm.description) problems.push(`agent ${name}: name and description are required`);
    if (String(fm.name).includes(":")) problems.push(`agent ${name}: ':' is reserved`);
    if (!MODELS.has(fm.model)) problems.push(`agent ${name}: model "${fm.model}" not in allow-list`);
    const hasAgentTool = /(^|[\s,])Agent(\(|,|$|\s)/.test(String(fm.tools ?? ""));
    if (hasAgentTool !== (name === "orchestrator")) problems.push(`agent ${name}: only the orchestrator may have the Agent tool`);
    for (const s of fm.skills ?? []) { if (!skills.has(s)) problems.push(`agent ${name}: skill "${s}" does not exist`); used.add(s); }
    const k = new URL(`knowledge/${name}/`, repoRoot);
    for (const sub of ["docs", "examples"]) {
      const d = new URL(`${sub}/`, k);
      if (!existsSync(d) || !statSync(d).isDirectory() || readdirSync(d).length === 0) problems.push(`agent ${name}: knowledge/${name}/${sub}/ is missing or empty`);
    }
    if (!/^## Before you answer$/m.test(body)) problems.push(`agent ${name}: no "## Before you answer" section`);
    else if (!body.includes(`knowledge/${name}/`)) problems.push(`agent ${name}: "Before you answer" doesn't point at knowledge/${name}/`);
  }
  for (const s of skills) if (!used.has(s)) problems.push(`skill ${s}: not used by any agent`);
  // Every knowledge note must carry a source link.
  for (const agent of readdirSync(new URL("knowledge/", repoRoot)).filter((d) => existsSync(new URL(`knowledge/${d}/docs/`, repoRoot)))) {
    for (const f of readdirSync(new URL(`knowledge/${agent}/docs/`, repoRoot))) {
      const text = readFileSync(new URL(`knowledge/${agent}/docs/${f}`, repoRoot), "utf8");
      if (!/Sources?\b[^\n]*:?[\s\S]{0,400}https?:\/\//.test(text)) problems.push(`knowledge/${agent}/docs/${f}: no source link near the top`);
    }
  }
  return problems;
}
