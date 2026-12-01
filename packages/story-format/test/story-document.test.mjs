import assert from "node:assert/strict";
import test from "node:test";
import {
  readStory,
  seedStory,
  storySchema,
  markdown,
  displayValue,
} from "../dist/index.js";

test("reading v1 preserves the story and leaves its telling for the writer", () => {
  const { telling, ...base } = seedStory("From the archive");
  base.structure[0].components[0].content = "Keep these words.";
  const legacy = { ...base, version: 1 };
  assert.deepEqual(readStory(legacy), {
    ...base,
    version: 3,
    telling: { teller: "", occasion: { when: "", where: "" }, level: null },
  });
  assert.equal(legacy.version, 1);
  assert.throws(
    () => readStory({ ...base, version: 4 }),
    /Accepted versions: 1, 2 and 3/,
  );
  assert.throws(() => readStory(base), /telling/);
  assert.throws(
    () => readStory({ ...base, telling: { ...telling, level: "unknown" } }),
    /level/,
  );
});

test("v2 upgrades without links and preserves the writer's telling", () => {
  const current = seedStory();
  current.telling.teller = "Jo";
  current.telling.retoldFrom = "Aunt May";
  const upgraded = readStory({ ...current, version: 2 });
  assert.deepEqual(upgraded, current);
  assert.ok(!Object.hasOwn(upgraded, "links"));
});

test("v3 links round-trip separately from telling and follow it in Markdown", () => {
  const base = seedStory();
  const story = { ...base, links: { source: "Workshop notes", project: "ncp-12", episode: "miadi-chronicle://560", tags: ["memory", "winter"] } };
  const imported = readStory(JSON.parse(JSON.stringify(story)));
  assert.deepEqual(imported, story);
  assert.equal(imported.telling.teller, "");
  assert.ok(markdown(imported).includes("**Level:** Not selected\n\n## Links\n\n**Source:** Workshop notes\n\n**Project:** ncp-12\n\n**Episode:** miadi-chronicle://560\n\n**Tags:** memory, winter\n\n## Structure"));
  for (const links of [{}, { source: "", tags: [] }])
    assert.deepEqual(readStory({ ...base, links }), base);
  assert.throws(() => readStory({ ...base, links: { tags: "memory" } }), /links.tags/);
});

test("whole-story round trip preserves drafts, profiles, world details and subplot targets", () => {
  const story = seedStory("Round trip");
  story.telling = {
    teller: "Jo",
    occasion: { when: "Last winter", where: "At home" },
    level: "legend",
    retoldFrom: "Aunt May",
  };
  assert.equal(story.version, 3);
  assert.deepEqual(readStory(JSON.parse(JSON.stringify(story))), story);
  assert.match(
    markdown(story),
    /^# Round trip\n\n## Telling\n\n\*\*Teller:\*\* Jo\n\n\*\*When:\*\* Last winter\n\n\*\*Where:\*\* At home\n\n\*\*Level:\*\* legend\n\n\*\*Retold from:\*\* Aunt May\n\n## Structure/,
  );
  story.structure[0].components[0].content = "Opening line";
  story.characters.push({
    id: "c",
    name: "Archivist",
    role: "Guide",
    description: "",
    background: "",
    personality: ["Patient"],
    motivations: [],
    relationships: { mentor: "Conductor" },
    notes: "",
  });
  story.worldElements.push({
    id: "w",
    name: "Archive",
    type: "location",
    description: "",
    details: { floors: [1, 2] },
  });
  story.subplots.push({
    id: "s",
    title: "Missing score",
    description: "",
    content: "Search",
    plotPoints: [],
    linkedComponentIds: ["comp1"],
  });
  assert.deepEqual(storySchema.parse(JSON.parse(JSON.stringify(story))), story);
  for (const text of [
    "Opening line",
    "Archivist",
    "Archive",
    "Missing score",
    "Inciting Incident",
    "mentor: Conductor",
  ])
    assert.ok(markdown(story).includes(text));
  assert.equal(
    displayValue(story.characters[0].relationships),
    "mentor: Conductor",
  );
  story.subplots[0].linkedComponentIds = ["absent"];
  assert.equal(storySchema.safeParse(story).success, false);
});
