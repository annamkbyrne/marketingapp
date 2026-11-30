// Arlo H1: propose_changes checks front matter with the site's own content schema. Plus Rook S1/S6 and Arlo L1/L4.
import { describe, it, expect } from "vitest";
import { checkContentFile, contentTarget, parseFrontMatter, slugCollisions } from "../../../netlify/functions/_lib/content-check";
import { checkReadPath, checkReadPrefix, scanContent, WRITABLE_DESCRIPTION, WRITABLE_FOLDERS, WRITABLE_PATTERN } from "../../../netlify/functions/_lib/allowlist";
import { CONSOLE_PREAMBLE } from "../../../netlify/functions/_lib/agents";
import { CONTENT_FOLDERS } from "../../../src/lib/content-schema";
import { validMd } from "./harness";

type Folder = "blog" | "articles" | "trainings" | "resources";
const FOLDERS: Folder[] = ["blog", "articles", "trainings", "resources"];
/** Swap one front-matter line (by its key) or drop it. */
const edit = (md: string, key: string, line: string | null) =>
  md.replace(new RegExp(`^${key}:.*$`, "m"), line ?? "").replace(/\n\n(?=[a-z_]+:|---)/g, "\n");

describe("content-check: one valid and several invalid cases per type", () => {
  describe.each(FOLDERS)("%s", (folder) => {
    const path = `content/${folder}/my-post.md`;
    const good = validMd(folder, "my-post");

    it("valid front matter passes", () => expect(checkContentFile(path, good)).toEqual([]));

    it("no front matter block", () => expect(checkContentFile(path, "# Just a heading\n")[0]).toMatch(/^front matter: the file must start/));

    it("broken YAML names the problem without echoing the file", () => {
      const errs = checkContentFile(path, "---\ntitle: [unclosed\n---\nbody\n");
      expect(errs[0]).toMatch(/^front matter: not valid YAML/);
    });

    it("missing required field is named", () => expect(checkContentFile(path, edit(good, "outcome", null)).join("\n")).toMatch(/^outcome:/m));

    it("summary over 160 characters is named", () =>
      expect(checkContentFile(path, edit(good, "summary", `summary: ${"x".repeat(161)}`)).join("\n")).toMatch(/^summary:/m));

    it("slug must equal the file name", () =>
      expect(checkContentFile(path, edit(good, "slug", "slug: another-post")).join("\n")).toMatch(/slug: must equal the file name "my-post"/));

    it("type must match the folder", () => {
      const wrong = folder === "blog" ? "type: article" : "type: blog";
      expect(checkContentFile(path, edit(good, "type", wrong)).join("\n")).toMatch(/^type:/m);
    });

    it("unknown extra fields are refused", () =>
      expect(checkContentFile(path, validMd(folder, "my-post", "x\n", "evil_field: 1")).join("\n")).toMatch(/evil_field/));

    it("hero_image needs hero_alt", () =>
      expect(checkContentFile(path, validMd(folder, "my-post", "x\n", "hero_image: /img/a.jpg")).join("\n")).toMatch(/^hero_alt:/m));
  });

  it("type-specific fields: training needs action_steps, resource file must match file_type", () => {
    expect(checkContentFile("content/trainings/my-post.md", edit(validMd("trainings", "my-post"), "series", null)).join("\n")).toMatch(/^series:/m);
    expect(checkContentFile("content/resources/my-post.md", edit(validMd("resources", "my-post"), "file_type", "file_type: docx")).join("\n")).toMatch(/^file:/m);
  });

  it("YAML alias bombs are refused, not expanded", () => {
    const bomb = "---\na: &a [x,x,x,x,x,x,x,x,x,x]\nb: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a,*a]\nc: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b,*b]\n---\n";
    expect(parseFrontMatter(bomb).ok).toBe(false);
  });

  it("only content/<folder>/<stem>.md is checked", () => {
    expect(contentTarget("content/blog/a-b.md")).toEqual({ folder: "blog", stem: "a-b" });
    expect(contentTarget("content/_templates/blog.md")).toBeNull();
    expect(contentTarget("docs/guides/x.md")).toBeNull();
  });

  it("slug collisions across folders and inside one proposal", () => {
    const existing = ["content/articles/pricing.md", "content/blog/other.md"];
    expect(slugCollisions([{ path: "content/blog/pricing.md", action: "create" }], existing)[0]).toMatch(/already used by content\/articles\/pricing\.md/);
    expect(slugCollisions([{ path: "content/blog/fresh.md", action: "create" }], existing)).toEqual([]);
    expect(slugCollisions([{ path: "content/blog/other.md", action: "update" }], existing)).toEqual([]); // same folder = itself
    // moving a post: delete the old one in the same proposal → no collision
    expect(slugCollisions([{ path: "content/articles/pricing.md", action: "delete" }, { path: "content/blog/pricing.md", action: "create" }], existing)).toEqual([]);
    expect(slugCollisions([{ path: "content/blog/x.md", action: "create" }, { path: "content/articles/x.md", action: "create" }], [])[0]).toMatch(/also used by content\/blog\/x\.md/);
  });
});

describe("one write rule, one description (Rook S1, Arlo L4)", () => {
  it("WRITABLE_FOLDERS equals the content schema's folders", () => expect([...WRITABLE_FOLDERS].sort()).toEqual([...CONTENT_FOLDERS].sort()));
  it("the preamble and the error text are built from the same constant and never mention docs/guides", () => {
    expect(WRITABLE_PATTERN).toBe("content/(blog|articles|trainings|resources)/<slug>.md");
    expect(CONSOLE_PREAMBLE).toContain(WRITABLE_DESCRIPTION);
    expect(CONSOLE_PREAMBLE).not.toContain("docs/guides");
    expect(WRITABLE_DESCRIPTION).not.toContain("docs/");
  });
});

describe("Rook S6: invisible and bidi characters are flagged", () => {
  it.each([["RLO", "‮"], ["LRI", "⁦"], ["zero-width space", "​"], ["RLM", "‏"], ["BOM", "﻿"]])("%s", (_n, ch) =>
    expect(scanContent(`price ${ch}free`).warnings).toContain("invisible or bidi characters"));
  it("plain text and ordinary accents are not flagged", () => expect(scanContent("Café — “quoted” – fine").warnings).toEqual([]));
  // Rook R3: tag characters ("ASCII smuggling"), invisible operators, soft hyphen, ALM, MVS
  it.each([
    ["tag LATIN SMALL I (U+E0069)", "\u{E0069}"], ["TAG first (U+E0000)", "\u{E0000}"], ["CANCEL TAG (U+E007F)", "\u{E007F}"],
    ["word joiner (U+2060)", "\u2060"], ["invisible plus (U+2064)", "\u2064"], ["soft hyphen (U+00AD)", "\u00AD"],
    ["Arabic letter mark (U+061C)", "\u061C"], ["Mongolian vowel separator (U+180E)", "\u180E"],
  ])("R3: %s", (_n, ch) => expect(scanContent(`price ${ch}free`).warnings).toContain("invisible or bidi characters"));
  it("R3: neighbours of the ranges are not flagged", () =>
    expect(scanContent("a\u2065b\u{E0080}c\u00ACd\u{1F600}").warnings).toEqual([]));
});

describe("read rules (Arlo L1)", () => {
  it.each(["content/blog/a.md", "docs/guides/local-development.md", "docs/README.md", "content/data.json"])("readable: %s", (p) => expect(checkReadPath(p).ok).toBe(true));
  it.each(["netlify/functions/x.mts", "content/.env", "docs/.secret.md", "docs/key.pem", "content/../netlify/x.md", "/content/a.md", "content//a.md", 'content/a".md', "content/a.png", "knowledge/x/docs/a.md"])("not readable: %s", (p) => expect(checkReadPath(p).ok).toBe(false));
  it("prefixes", () => {
    expect(checkReadPrefix("content/").ok).toBe(true);
    expect(checkReadPrefix("docs/guides/").ok).toBe(true);
    for (const p of ["", "netlify/", "content/../", ".github/", "docs/.x"]) expect(checkReadPrefix(p).ok, p).toBe(false);
  });
});
