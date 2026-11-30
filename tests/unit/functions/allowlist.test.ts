import { describe, it, expect } from "vitest";
import { checkPath, checkProposal, scanContent, LIMITS, WRITE_DENY } from "../../../netlify/functions/_lib/allowlist";

describe("write allow-list (Atlas Wave 2 + Rook §3.8, §5.25-26)", () => {
  it.each([
    "content/blog/x.md", "content/articles/price-your-first-offer.md", "content/trainings/a-1.md",
    "content/resources/checklist.md",
  ])("allows %s", (p) => expect(checkPath(p)).toEqual({ ok: true }));

  it.each([
    // Rook §5.25
    "src/pages/agents/index.astro", "knowledge/x.md", ".claude/agents/x.md", "docs/04-agent-console.md", "docs/README.md",
    "docs/security/x.md", "src/styles/../pages/agents/x.css", "content/blog/x.js",
    // Atlas: src/styles and docs/*.md are no longer writable
    "src/styles/components.css", "src/styles/x.css", "docs/new-doc.md",
    // Rook S1 (fix round): owner guides are not agent-writable
    "docs/guides/x.md", "docs/guides/local-setup.md", "docs/adr/0004-x.md", "docs/design/api.md",
    // code, config, infra
    "netlify/functions/proposal-approve.mts", "netlify/functions/_lib/allowlist.ts", "netlify.toml", ".github/workflows/x.yml",
    "package.json", "package-lock.json", "astro.config.mjs", "tsconfig.json", "public/sw.js", "public/_headers",
    "scripts/x.mjs", "src/console/console.js", "src/pages/index.astro", "tests/unit/x.test.ts", "CLAUDE.md", ".env", "content/blog/.env",
    // traversal and encoding tricks
    "content/blog/../../netlify/x.md", "/content/blog/x.md", "content\\blog\\x.md", "content//blog/x.md", "./content/blog/x.md",
    "content/blog/x.md\0", "C:/content/blog/x.md", "content/blog/X.md", "content/blog/x.MD", "content/blog/x y.md",
    "content/blog/caf\u0065\u0301.md", "content/blog/-x.md", "content/blog/x.md.js", "content/blog/sub/x.md", "",
    "content/blog/" + "a".repeat(300) + ".md",
  ])("denies %s", (p) => expect(checkPath(p).ok).toBe(false));

  it("Rook R5: WRITE_DENY itself refuses every docs/ path (belt and braces, independent of the allow rule)", () => {
    for (const p of ["docs/new-doc.md", "docs/notes/x.md", "docs/guides/x.md", "docs/x.txt"]) expect(WRITE_DENY.some((re) => re.test(p)), p).toBe(true);
    expect(checkPath("docs/notes/x.md")).toEqual({ ok: false, reason: "denied path" });
    expect(WRITE_DENY.some((re) => re.test("content/blog/docs.md"))).toBe(false);
  });

  it("checkProposal enforces counts, duplicates, sizes and content", () => {
    const f = (path: string, content = "# hi\n") => ({ path, action: "create" as const, content });
    expect(checkProposal([f("content/blog/a.md")]).ok).toBe(true);
    expect(checkProposal([]).ok).toBe(false);
    expect(checkProposal(Array.from({ length: LIMITS.maxFiles + 1 }, (_, i) => f(`content/blog/a${i}.md`))).ok).toBe(false);
    expect(checkProposal([f("content/blog/a.md"), f("content/blog/a.md")]).ok).toBe(false);
    expect(checkProposal([f("content/blog/a.md", "x".repeat(LIMITS.maxFileBytes + 1))]).ok).toBe(false);
    expect(checkProposal([f("content/blog/a.md", "a\0b")]).ok).toBe(false);
    expect(checkProposal([{ path: "content/blog/a.md", action: "update" }]).ok).toBe(false); // missing content
    expect(checkProposal([{ path: "content/blog/a.md", action: "delete" }]).ok).toBe(true);
    expect(checkProposal([{ path: "content/blog/a.md", action: "chmod" as any, content: "" }]).ok).toBe(false);
    const big = Array.from({ length: 6 }, (_, i) => f(`content/blog/b${i}.md`, "x".repeat(190 * 1024)));
    expect(checkProposal(big)).toEqual({ ok: false, reason: "proposal too large" });
  });

  it("rejects <script> in Markdown and flags other risky HTML as warnings (Rook §5.26)", () => {
    expect(checkProposal([{ path: "content/blog/a.md", action: "create", content: "hi <SCRIPT src=x></script>" }]).ok).toBe(false);
    expect(checkProposal([{ path: "content/blog/a.md", action: "create", content: '<meta http-equiv="refresh" content="0;url=https://evil">' }]).ok).toBe(true);
    expect(scanContent('<meta http-equiv="refresh">').warnings).toContain("<meta>");
    expect(scanContent("[x](javascript:alert(1))").warnings).toContain("javascript: link");
    expect(scanContent('<img src=x onerror="a()">').warnings).toContain("inline event handler (on...=)");
    expect(scanContent("Plain text about online pricing.").warnings).toEqual([]);
  });
});
