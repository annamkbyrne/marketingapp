// Parse a unified diff (from the `diff` package's createTwoFilesPatch) into rows for the review view.
// Pure data: the caller renders every line with textContent only.
/**
 * @param {string} text
 * @returns {{ hunks: { oldStart: number, newStart: number, gapBefore: number, rows: { kind: "add"|"del"|"ctx", oldNo: number|null, newNo: number|null, text: string }[] }[], added: number, removed: number }}
 */
export function parseUnifiedDiff(text) {
  const hunks = [];
  let cur = null, oldNo = 0, newNo = 0, added = 0, removed = 0, prevOldEnd = 1;
  for (const line of String(text ?? "").split("\n")) {
    const h = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (h) {
      oldNo = Number(h[1]);
      newNo = Number(h[3]);
      const oldStart = Number(h[2]) === 0 ? oldNo + 1 : oldNo;
      cur = { oldStart: oldNo, newStart: newNo, gapBefore: Math.max(0, oldStart - prevOldEnd), rows: [] };
      hunks.push(cur);
      continue;
    }
    if (!cur) continue; // headers (===, ---, +++) before the first hunk
    if (line.startsWith("\\")) continue; // "\ No newline at end of file"
    const kind = line[0];
    const body = line.slice(1);
    if (kind === "+") { cur.rows.push({ kind: "add", oldNo: null, newNo: newNo++, text: body }); added++; }
    else if (kind === "-") { cur.rows.push({ kind: "del", oldNo: oldNo++, newNo: null, text: body }); removed++; }
    else if (kind === " ") { cur.rows.push({ kind: "ctx", oldNo: oldNo++, newNo: newNo++, text: body }); }
    else continue;
    prevOldEnd = oldNo;
  }
  return { hunks, added, removed };
}
