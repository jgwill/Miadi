/**
 * What a person is told they can do matches the catalog, and what nothing checks is named as doing nothing.
 *
 * Run:
 *   node --experimental-strip-types --test lib/community/permissions.test.ts
 *
 * Ref: jgwill/Miadi#925
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { explainPermissions, isGrantable, PERMISSION_CATALOG, permissionsMailDraft, mayGive, roleCarries } from "./permissions.ts";

test("what works today is apart from what was given and does nothing yet, and each says where it came from", () => {
  const e = explainPermissions(["create_circles", "moderate"], ["tide_peek", "create_wisdom", "ncp_comment"]);
  assert.equal(e.everything, false);
  assert.deepEqual(e.works.map((p) => [p.id, p.from]).sort(), [["create_circles", "role"], ["tide_peek", "given"]]);
  assert.deepEqual(e.not_active.map((p) => p.id).sort(), ["create_wisdom", "moderate", "ncp_comment"]);
});

test("what the catalog does not know is left out, and an admin holds everything", () => {
  assert.deepEqual(explainPermissions(["unknown_thing"], []).works, []);
  const admin = explainPermissions(["*"], []);
  assert.equal(admin.everything, true);
  assert.equal(admin.works.length, PERMISSION_CATALOG.filter((p) => !p.reserved && !p.named).length);
});

test("publishing and managing shared skills are held by name: an admin's * does not carry them (jgwill/Miadi#1206)", () => {
  assert.deepEqual(PERMISSION_CATALOG.filter((p) => p.named).map((p) => p.id), ["skills_publish", "skills_admin"]);
  assert.equal(roleCarries(["*"], "skills_publish"), false);
  assert.equal(roleCarries(["*"], "skills_contribute"), true);
  const given = explainPermissions(["*"], ["skills_publish"]).works;
  assert.equal(given.find((p) => p.id === "skills_publish")?.from, "given");
  assert.equal(given.some((p) => p.id === "skills_admin"), false);
});

test("the email says what each permission does and names what does nothing yet", () => {
  const explained = explainPermissions(["create_circles"], ["tide_peek", "create_wisdom"]);
  const mail = permissionsMailDraft({ name: "Jerry", roleLabel: "Firekeeper", explained, siteUrl: "https://miadi.example/", adminName: "William" });
  assert.equal(mail.subject, "What you can do on Miadi, Jerry");
  assert.ok(mail.text.includes("William gave you the role Firekeeper"));
  assert.ok(mail.text.includes("Read a pane's screen: Read what any tmux pane"));
  assert.ok(mail.text.includes("doing nothing yet because no feature uses them: Create wisdom"));
});

test("the Story Architect prototype has a family of its own, given ahead of its gate and apart from the studio at /ncp (jgwill/Miadi#1158)", () => {
  const family = ["story_architect_read", "story_architect_write", "story_architect_generate"];
  for (const id of family) {
    const entry = PERMISSION_CATALOG.find((p) => p.id === id);
    assert.ok(entry, id + " is in the catalog");
    assert.equal(entry.source, "miadi");
    assert.equal(entry.reserved, true);
    assert.equal(isGrantable(id), true);
  }
  // Given to a person, each is named as held and not yet active. Holding the /ncp family gives none of them.
  const given = explainPermissions([], family);
  assert.deepEqual(given.not_active.map((p) => p.id).sort(), [...family].sort());
  const ncp = explainPermissions([], ["ncp_read", "ncp_write", "ncp_agent"]);
  assert.equal([...ncp.works, ...ncp.not_active].some((p) => p.id.startsWith("story_architect_")), false);
});

test("a skills permission is given by a holder of skills_admin, which an admin's * is not (jgwill/Miadi#1206)", () => {
  for (const id of ["skills_read", "skills_contribute", "skills_publish", "skills_admin"]) {
    assert.equal(mayGive(["*"], id), false, id);
    assert.equal(mayGive(["*", "skills_admin"], id), true, id);
  }
  assert.equal(mayGive(["*"], "tide_peek"), true);
});
