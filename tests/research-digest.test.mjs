// What the shelf shows about a report is computed from the report (jgwill/Miadi#879). Run: node --experimental-strip-types --test tests/research-digest.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { digestReport, folderTitle } from "../lib/research-digest.ts";

test("title, opening, length, sections and sources come from the file", () => {
  const md = `---\nfoo: bar\n---\n# The **real** title\n\nShort line.\n\nThis first real paragraph has [a link](https://a.example/one) and enough words to count as prose.\n\n## First part\n\n\`\`\`\n## not a heading\nhttps://code.example\n\`\`\`\n\n### Inner\n\nSee https://a.example/one and https://b.example/two.\n`;
  const d = digestReport(md, "folder-261104-abc");
  assert.equal(d.title, "The real title");
  assert.match(d.excerpt, /^This first real paragraph has a link and enough/);
  assert.deepEqual(d.headings, ["First part", "Inner"]);
  assert.equal(d.sections, 2);
  assert.equal(d.sources, 3, "distinct addresses, the fence's included: it is cited text");
  assert.ok(d.words > 10);
  assert.equal(d.minutes, 1);
});

test("a report with no heading is named by its folder, with the date and uuid gone", () => {
  assert.equal(digestReport("words only", "my-long-report-261104-a89d1522-b36e-4434-8ac8-0d75495803b2").title, "My long report");
  assert.equal(folderTitle("ep060-vocabulary-definition-and-application-of-the"), "Ep060 vocabulary definition and application of the");
  assert.equal(folderTitle("four-review-contribution-map-pilot-261104-a89d1522-b36e-4434-8ac8-0d75495803b2"), "Four review contribution map pilot");
  assert.equal(digestReport("", "x").excerpt, undefined);
});

test("a long opening is cut at a word, and an empty report does not break the shelf", () => {
  const long = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ");
  const d = digestReport(`# T\n\n${long}\n`, "x");
  assert.ok(d.excerpt.length <= 281);
  assert.ok(d.excerpt.endsWith("…"));
  const empty = digestReport("", "x");
  assert.equal(empty.words, 0);
  assert.equal(empty.sources, 0);
});

test("an opening that is only provenance is passed over for the first paragraph about the work", () => {
  const d = digestReport("# T\n\nFor the author's review. Mission run_request:a89d1522-b36e-4434-8ac8-0d75495803b2, accountable circle Evaluation.\n\nFour reviews were read whole, and three contributions stand out for the author.\n", "x");
  assert.match(d.excerpt, /^Four reviews were read whole/);
});
