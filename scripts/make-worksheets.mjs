// Generates public/files/pricing-worksheet.pdf and public/files/first-offer-worksheet.pdf.
// Text is final copy from docs/content-plan.md ("Resource files"). Run: node scripts/make-worksheets.mjs
// Uses the Playwright Chromium already installed (set PLAYWRIGHT_BROWSERS_PATH if it is not at the default).
// Output is committed; re-run only when the worksheet text changes, then update file_size_kb in content/resources/*.md.
import { createRequire } from "node:module";
import { mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const TAGLINE = "The Solo Journal: Resources and tools to help you create a profitable business";
const LINE = "____________________________________________";

const worksheets = {
  "pricing-worksheet": {
    title: "PRICING WORKSHEET",
    blocks: [
      ["1. THE RESULT", "Who do you help, and what result do they get?", LINE, LINE],
      ["2. WHAT IT CHANGES FOR THEM", "In their words, what is different once they have this result?", LINE, LINE],
      ["3. YOUR ANCHOR OFFER", "The bigger offer your first one will sit next to:", LINE],
      ["4. THE REASON (write this before the number)", "I charge this because ______________________", LINE],
      ["5. THE PRICE", "My price: ____________   What is included: ____________________"],
      ["6. SAY IT OUT LOUD", "Read your reason and price to one person. What did they ask?", LINE, LINE],
    ],
    next: "NEXT STEP: Book 10 minutes this week to show your price to one client.",
  },
  "first-offer-worksheet": {
    title: "FIRST OFFER WORKSHEET",
    blocks: [
      ["1. WHO IT IS FOR", "One kind of person you help:", LINE],
      ["2. THE RESULT", "I help ____________ get ____________ so they can ____________."],
      ["3. WHAT IS INCLUDED (three things at most)", "a) _________________________________________", "b) _________________________________________", "c) _________________________________________"],
      ["4. PRICE AND REASON", "Price: ____________", "I charge this because ______________________"],
      ["5. WHO WILL I SHOW THIS TO, AND WHEN?", "Name: ____________________   Day: ____________"],
    ],
    next: "NEXT STEP: Show this page to that person.",
  },
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const html = (w) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(w.title[0] + w.title.slice(1).toLowerCase())}</title>
<style>
  @page { size: A4; margin: 18mm; }
  body { font: 14pt/1.5 Helvetica, Arial, sans-serif; color: #000; background: #fff; margin: 0; }
  h1 { font-size: 24pt; margin: 0 0 2pt; }
  .tag { font-size: 11pt; margin: 0 0 14pt; }
  h2 { font-size: 14pt; margin: 16pt 0 2pt; }
  p { margin: 0 0 6pt; white-space: pre; }
  .next { margin-top: 20pt; font-weight: bold; white-space: normal; }
</style></head><body>
<h1>${esc(w.title)}</h1>
<p class="tag">${esc(TAGLINE)}</p>
<p>Name: ____________________   Date: ____________</p>
${w.blocks.map(([h, ...lines]) => `<h2>${esc(h)}</h2>${lines.map((l) => `<p>${esc(l)}</p>`).join("")}`).join("\n")}
<p class="next">${esc(w.next)}</p>
</body></html>`;

mkdirSync(join(root, "public/files"), { recursive: true });
const browser = await chromium.launch();
for (const [slug, w] of Object.entries(worksheets)) {
  const page = await browser.newPage();
  await page.setContent(html(w));
  const out = join(root, "public/files", `${slug}.pdf`);
  await page.pdf({ path: out, format: "A4", printBackground: false, preferCSSPageSize: true });
  await page.close();
  console.log(`${slug}.pdf ${Math.ceil(statSync(out).size / 1024)} KB`);
}
await browser.close();
