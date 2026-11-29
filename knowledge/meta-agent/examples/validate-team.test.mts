// Runs the validator against THIS repository's real team. A failure here means the team is out of spec.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTeam } from "./validate-team.mts";

test("the team in .claude/ and knowledge/ follows the official formats and our rules", () => {
  const problems = validateTeam(new URL("../../../", import.meta.url));
  assert.deepEqual(problems, []);
});
