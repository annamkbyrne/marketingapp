// Console UI strings (Wren's fix round): size wording, new keys.
import { describe, it, expect } from "vitest";
import { COPY, sizeText, t } from "../../../src/console/copy.js";

describe("sizeText (Wren)", () => {
  it.each([
    [0, "0 bytes"], [1, "1 byte"], [2, "2 bytes"], [999, "999 bytes"],
    [1000, "1 KB"], [1049, "1 KB"], [1050, "1.1 KB"], [12_345, "12.3 KB"], [204_800, "204.8 KB"],
    [undefined, "0 bytes"], [-5, "0 bytes"], [Number.NaN, "0 bytes"],
  ])("%s → %s", (n, want) => expect(sizeText(n)).toBe(want));
});

describe("copy keys (Wren, Iris)", () => {
  it("has the fix-round strings", () => {
    expect(COPY["review.conflict.notApplicable"]).toBe("This change couldn't be applied to the site, so nothing was published. You can ask for a redo.");
    expect(COPY["result.deploying"]).toBe("Deploying...");
    expect(t("review.file.bytes", { n: 1 })).toBe("1 byte");
    expect(COPY["review.stale.prompt"]).toBe("The site changed after your proposal, so approving may not work. Please read the current files again and propose the change again.");
    expect(`${t("review.diff.unchanged")}${t("review.diff.blank")}`).toBe("Unchanged: blank line");
  });
});
