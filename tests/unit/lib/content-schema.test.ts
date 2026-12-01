// title_em (editorial italic word): optional, backward compatible, and must appear inside the title.
import { describe, expect, it } from "vitest";
import { articleSchema } from "../../../src/lib/content-schema";

const base = {
  type: "article", title: "Price your first offer", slug: "price-your-first-offer",
  summary: "A short summary that is long enough to pass.", outcome: "A price you can say out loud.",
  topics: ["pricing"], level: "start", minutes: 7, access: "public", published: "2026-12-01",
  next_step: { label: "Do the next thing", href: "/library/" }, takeaways: ["One.", "Two.", "Three."],
};

describe("title_em", () => {
  it("is optional: front matter without it still validates", () => expect(articleSchema.safeParse(base).success).toBe(true));
  it("accepts a word that appears in the title", () => expect(articleSchema.safeParse({ ...base, title_em: "first" }).success).toBe(true));
  it("rejects a phrase that is not in the title", () => {
    const r = articleSchema.safeParse({ ...base, title_em: "second" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual(["title_em"]);
  });
});
