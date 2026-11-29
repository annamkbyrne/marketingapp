// Validates the schema itself and every content example the content agents keep in their knowledge folders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { parseContentFile } from "./content-schema.mts";

const good = `---
type: article
title: Price your first offer
slug: price-your-first-offer
summary: A three-step way to set a price you can defend, even if you've never charged before.
outcome: You leave with a price and a one-line justification.
topics: [pricing, offers]
level: start
minutes: 7
access: members
published: 2026-11-01
next_step: { label: Book a pricing review, href: /book }
takeaways: [Price the outcome, Anchor with a bigger offer, Write the justification first]
---
Body text.
`;

test("a complete article passes", () => {
  const r = parseContentFile(good);
  assert.equal(r.success, true, (r as any).error);
});

test("missing outcome, bad slug, image without alt and unknown fields all fail with readable messages", () => {
  const cases: [string, RegExp][] = [
    [good.replace(/^outcome:.*\n/m, ""), /outcome/],
    [good.replace("slug: price-your-first-offer", "slug: Price Your Offer"), /slug/],
    [good.replace("minutes: 7", "minutes: 7\nhero_image: /img/hero.avif"), /hero_alt is required/],
    [good.replace("minutes: 7", "minutes: 7\nsecret_field: x"), /secret_field|Unrecognized/i],
    ["no front matter here", /Missing front matter/],
  ];
  for (const [text, msg] of cases) {
    const r = parseContentFile(text);
    assert.equal(r.success, false);
    assert.match((r as any).error, msg);
  }
});

test("every content example in knowledge/content-*/examples is valid", () => {
  const dirs = ["../../content-editor/examples", "../../content-strategist/examples"];
  let checked = 0;
  for (const d of dirs) {
    const url = new URL(d + "/", import.meta.url);
    for (const f of readdirSync(url).filter((f) => f.endsWith(".content.md"))) {
      const r = parseContentFile(readFileSync(new URL(f, url), "utf8"));
      assert.equal(r.success, true, `${d}/${f}: ${(r as any).error}`);
      checked++;
    }
  }
  assert.ok(checked >= 3, `expected at least 3 content examples, found ${checked}`);
});
