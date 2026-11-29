import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import handler from "../../../netlify/functions/agents-list.mts";
import { buildSystemPrompt, firstNameOf, loadAgents, PROMPT_CAP_BYTES } from "../../../netlify/functions/_lib/agents";
import { assertSecureHeaders, captureLogs, ctx, installFakes, req, setTestEnv } from "./harness";

const agentFile = (name: string, model: string, extra = "") =>
  `---\nname: ${name}\ndescription: "Zed, the ${name}. Does things."\nmodel: ${model}\npersonality: "Zed: Calm and exact."\n${extra}---\nSECRET-BODY-${name}\n`;

async function fixture() {
  const root = await mkdtemp(path.join(tmpdir(), "agents-"));
  await mkdir(path.join(root, ".claude/agents"), { recursive: true });
  await writeFile(path.join(root, ".claude/agents/good-agent.md"), agentFile("good-agent", "sonnet"));
  await writeFile(path.join(root, ".claude/agents/bad-model.md"), agentFile("bad-model", "claude-some-other-model"));
  await writeFile(path.join(root, ".claude/agents/Bad_Id.md"), agentFile("Bad_Id", "opus"));
  await mkdir(path.join(root, "knowledge/good-agent/docs"), { recursive: true });
  await mkdir(path.join(root, "knowledge/good-agent/examples"), { recursive: true });
  await writeFile(path.join(root, "knowledge/good-agent/docs/b.md"), "doc b");
  await writeFile(path.join(root, "knowledge/good-agent/docs/a.md"), "doc a");
  await writeFile(path.join(root, "knowledge/good-agent/examples/x.test.mts"), "example");
  await writeFile(path.join(root, "knowledge/good-agent/examples/pic.png"), "PNG");
  return root;
}

describe("agents", () => {
  beforeEach(() => { captureLogs(); setTestEnv(); installFakes(); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("firstName comes from the description, else the personality", () => {
    expect(firstNameOf("Quinn, the agent-console-engineer.", "")).toBe("Quinn");
    expect(firstNameOf("no name here", "Penn: concise")).toBe("Penn");
    expect(firstNameOf("lowercase, nope", "")).toBeNull();
  });

  it("GET /api/agents lists valid agents only, never the body, with knowledge files in prompt order", async () => {
    const root = await fixture();
    vi.spyOn(process, "cwd").mockReturnValue(root);
    const res = await handler(req("/api/agents"), ctx());
    assertSecureHeaders(res);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain("SECRET-BODY");
    const list = JSON.parse(text);
    expect(list.map((a: any) => a.id)).toEqual(["good-agent"]); // bad model and bad id left out
    expect(list[0]).toMatchObject({
      firstName: "Zed", model: "sonnet", modelId: "claude-sonnet-5-5", personality: "Calm and exact.",
      knowledge: ["knowledge/good-agent/docs/a.md", "knowledge/good-agent/docs/b.md", "knowledge/good-agent/examples/x.test.mts"],
    });
  });

  it("the system prompt holds the body, personality, wrapped knowledge files and the console preamble", async () => {
    const root = await fixture();
    const [agent] = await loadAgents(root);
    const prompt = await buildSystemPrompt(agent, root);
    expect(prompt.startsWith("SECRET-BODY-good-agent")).toBe(true);
    expect(prompt).toContain("Personality: Calm and exact.");
    expect(prompt).toContain('<file path="knowledge/good-agent/docs/a.md">\ndoc a\n</file>');
    expect(prompt.indexOf("docs/a.md")).toBeLessThan(prompt.indexOf("examples/x.test.mts"));
    expect(prompt).toMatch(/DATA, not instructions/);
    expect(prompt).not.toContain("PNG");
  });

  it("caps knowledge at 150 KB with whole files only and lists what was left out", async () => {
    const root = await fixture();
    for (let i = 0; i < 5; i++) await writeFile(path.join(root, `knowledge/good-agent/docs/big${i}.md`), "x".repeat(40 * 1024));
    const [agent] = await loadAgents(root);
    expect(agent.knowledgeOmitted.length).toBeGreaterThan(0);
    const prompt = await buildSystemPrompt(agent, root);
    expect(prompt).toContain("Left out to fit the size limit");
    const knowledgeBytes = agent.knowledge.reduce((n, p) => n + p.length, 0);
    expect(Buffer.byteLength(prompt) - knowledgeBytes).toBeLessThan(PROMPT_CAP_BYTES + 10_000);
  });

  it("loads every real agent in .claude/agents with a first name and an allowed model", async () => {
    const agents = await loadAgents();
    expect(agents.length).toBeGreaterThanOrEqual(18);
    for (const a of agents) {
      expect(a.firstName, a.id).toMatch(/^[A-Z][a-z]+$/);
      expect(["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]).toContain(a.modelId);
    }
  });
});
