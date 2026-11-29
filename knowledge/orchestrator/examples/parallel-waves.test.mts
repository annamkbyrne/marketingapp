import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { planWaves, libraryScreen } from "./parallel-waves.mts";

test("independent design tasks start together; builds wait for their inputs", () => {
  const waves = planWaves(libraryScreen).map((w) => w.map((t) => t.id));
  assert.deepEqual(waves, [
    ["T1-flows", "T2-tokens", "T3-schema", "T4-threats"],   // wave 1: four experts in parallel
    ["T5-build-page", "T6-offline"],                       // wave 2
    ["T7-a11y-review", "T8-tests", "T9-perf"],             // wave 3: reviews in parallel
    ["T10-release"],                                       // wave 4: gate
  ]);
});

test("every owner in the example plan is a real agent in .claude/agents", () => {
  const agents = new Set(readdirSync(new URL("../../../.claude/agents/", import.meta.url)).map((f) => f.replace(/\.md$/, "")));
  for (const t of libraryScreen) assert.ok(agents.has(t.owner), t.owner);
});

test("cycles and unknown dependencies are caught before dispatch", () => {
  assert.throws(() => planWaves([{ id: "a", owner: "x", dependsOn: ["b"] }, { id: "b", owner: "y", dependsOn: ["a"] }]), /cycle/);
  assert.throws(() => planWaves([{ id: "a", owner: "x", dependsOn: ["zzz"] }]), /unknown task/);
});
