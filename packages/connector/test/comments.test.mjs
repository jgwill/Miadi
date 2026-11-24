import test from "node:test";
import assert from "node:assert/strict";

import { anchorOf, commentOf, commentsOf, formatPosition, isComment, sameMedia } from "../dist/comments.js";
import { cites, parseChronicleAddress, refMatcher, sameRef } from "../dist/refs.js";

// The first comment published on an episode, as the ledger holds it (jgwill/Miadi#1093): Gérico's
// Space « Banque d'épisodes » wrote it with append_observation on 2026-11-23.
const FOLDER_92 = "2026-06-24-episode-092-relational-accountability-in-practice";
const SPACE_COMMENT = {
  id: "observation:2626dde3-7ade-4e9e-84cb-e4834424d23c",
  kind: "observation",
  created_at: "2026-11-23T19:30:54.000Z",
  actor: { person_id: "node:human:1793984994409:gwdamn", name: "Jerry (Gerico)", client_id: "direct" },
  intention: "Commentaire laissé depuis la Banque d'épisodes, sur « episode092-relational-accountability-overview.mp3 », à 105 s du média.",
  claim_category: "observed",
  refs: ["miadi-chronicle://92"],
  evidence_refs: [],
  idempotency_key: "banque-episodes-92-a898a606",
  body: { text: "Test for Willam" },
};
const record = (over) => ({ id: `observation:${over.n}`, kind: "observation", created_at: `2026-11-24T00:00:0${over.n}.000Z`, actor: { person_id: "person:a", name: "A", client_id: "direct" }, refs: [], evidence_refs: [], body: { text: `comment ${over.n}` }, ...over });

test("a chronicle address is compared by the episode it names", () => {
  for (const other of ["miadi-chronicle://092", "miadi-chronicle:92", "miadi-chronicle://0092", "miadi-chronicle://ep092", "MIADI-CHRONICLE://92", "miadi-chronicle://92/", `chronicle:${FOLDER_92}`, `miadi-chronicle://${FOLDER_92}`]) {
    assert.equal(sameRef("miadi-chronicle://92", other), true, other);
    assert.equal(sameRef(other, "miadi-chronicle://92"), true, `${other}, the other way`);
  }
  for (const other of ["miadi-chronicle://920", "miadi-chronicle://9", "miadi-chronicle://192", "miadi-chronicle://92/audio/x.mp3", "miadi-chronicle://92#t=105", "miadi-review:92", "92", "jgwill/Miadi#92"]) {
    assert.equal(sameRef("miadi-chronicle://92", other), false, other);
  }
  // What follows the episode is compared as written.
  assert.equal(sameRef("miadi-chronicle://092/audio/x.mp3#t=105", "miadi-chronicle:92/audio/x.mp3#t=105"), true);
  assert.equal(sameRef("miadi-chronicle://92/audio/x.mp3", "miadi-chronicle://92/audio/y.mp3"), false);
  // Two folders are two episodes, even when they carry one number: the folder is the key.
  assert.equal(sameRef(`chronicle:${FOLDER_92}`, "chronicle:2026-07-01-episode-092-another"), false);
  // Every other reference is compared as written.
  assert.equal(sameRef("jgwill/Miadi#92", "jgwill/Miadi#092"), false);
  assert.equal(sameRef("session:abc", "session:abc"), true);
  assert.deepEqual(parseChronicleAddress("miadi-chronicle://092/audio/x.mp3#t=105"), { number: 92, folder: null, rest: "audio/x.mp3#t=105" });
  assert.deepEqual(parseChronicleAddress(`chronicle:${FOLDER_92}`), { number: 92, folder: FOLDER_92, rest: "" });
  assert.equal(parseChronicleAddress("miadi-review:4804bd57"), null);
  assert.equal(cites(SPACE_COMMENT, "miadi-chronicle://092"), true);
  assert.equal(cites(SPACE_COMMENT, refMatcher("miadi-chronicle://93")), false);
});

test("the Space's first comment is read as a comment, with the media file and position its sentence states", () => {
  assert.equal(isComment(SPACE_COMMENT), true);
  assert.deepEqual(anchorOf(SPACE_COMMENT), { episode: null, media: "episode092-relational-accountability-overview.mp3", at_seconds: 105, until_seconds: null, stated_in: "intention" });
  const episode = { number: 92, folder: FOLDER_92 };
  const found = commentsOf([SPACE_COMMENT], episode);
  assert.equal(found.length, 1);
  assert.deepEqual(found[0], {
    id: SPACE_COMMENT.id,
    at: SPACE_COMMENT.created_at,
    text: "Test for Willam",
    author: { person_id: "node:human:1793984994409:gwdamn", name: "Jerry (Gerico)" },
    client: null,
    claim_category: "observed",
    intention: SPACE_COMMENT.intention,
    anchor: { episode: null, media: "episode092-relational-accountability-overview.mp3", at_seconds: 105, until_seconds: null, stated_in: "intention" },
    circle_turn: null,
  });
  // The listed path and the bare name the Space wrote are one file.
  assert.equal(commentsOf([SPACE_COMMENT], episode, { media: "audio/episode092-relational-accountability-overview.mp3" }).length, 1);
  assert.equal(commentsOf([SPACE_COMMENT], episode, { media: "audio/another.mp3" }).length, 0);
  assert.equal(commentsOf([SPACE_COMMENT], episode, { from_seconds: 60, to_seconds: 180 }).length, 1);
  assert.equal(commentsOf([SPACE_COMMENT], episode, { from_seconds: 106 }).length, 0);
  assert.equal(commentsOf([SPACE_COMMENT], { number: 93, folder: "2026-06-25-episode-093-next" }).length, 0);
  // A number two folders carry names neither: the comment is shown on no page.
  assert.equal(commentsOf([SPACE_COMMENT], { ...episode, number_shared: true }).length, 0);
  // A sentence that does not match stays a comment on the whole episode; nothing is read from its text.
  const loose = { ...SPACE_COMMENT, intention: "Un mot sur l'épisode.", body: { text: "à 105 s du média, sur « x.mp3 »" } };
  assert.equal(isComment(loose), true);
  assert.equal(anchorOf(loose), null);
  assert.equal(anchorOf({ ...SPACE_COMMENT, intention: "sur « a.mp3 », à 12,5 s du média" }).at_seconds, 12.5);
  // The same sentence under another key is not read: only the Space's own records are.
  assert.equal(anchorOf({ ...SPACE_COMMENT, idempotency_key: "report-92" }), null);
});

test("a report that cites an episode is not a comment", () => {
  const report = record({ n: 1, refs: ["miadi-chronicle://92"], idempotency_key: "loomino-261119-track-a", body: { text: "# A report" } });
  assert.equal(isComment(report), false);
  assert.equal(isComment(record({ n: 2, refs: ["miadi-chronicle://92"], body: { text: "x", anchor: { episode: { folder: FOLDER_92, number: 92 }, media: null, at_seconds: null, until_seconds: null } } })), true);
  assert.equal(isComment(record({ n: 3, kind: "inquiry", idempotency_key: "banque-episodes-92-x" })), false);
  assert.equal(isComment(record({ n: 4, idempotency_key: "banque-episodes-92-x", state: "withdrawn" })), false);
  assert.equal(isComment(record({ n: 5, idempotency_key: "banque-episodes-92-x", body: { text: "x", reading: { stage: "draft" } } })), false);
  assert.equal(isComment(record({ n: 6, idempotency_key: "banque-episodes-92-x", body: {} })), false);
  assert.deepEqual(commentsOf([report, SPACE_COMMENT], { number: 92, folder: FOLDER_92 }).map((c) => c.id), [SPACE_COMMENT.id]);
});

test("anchored comments are read by folder, ordered by media file, position and time", () => {
  const anchor = (media, at, folder = FOLDER_92) => ({ episode: { folder, number: 92 }, media, at_seconds: at, until_seconds: null });
  const records = [
    record({ n: 1, refs: ["miadi-chronicle://92"], body: { text: "late", anchor: anchor("audio/a.mp3", 200) } }),
    record({ n: 2, refs: ["miadi-chronicle://92"], body: { text: "early", anchor: anchor("audio/a.mp3", 5) } }),
    record({ n: 3, refs: ["miadi-chronicle://92"], body: { text: "whole", anchor: anchor(null, null) } }),
    record({ n: 4, refs: ["miadi-chronicle://92"], body: { text: "same moment, later", anchor: anchor("audio/a.mp3", 5) } }),
    record({ n: 5, refs: ["miadi-chronicle://92"], body: { text: "other folder, same number", anchor: anchor("audio/a.mp3", 1, "2026-07-01-episode-092-another") } }),
    record({ n: 6, refs: ["miadi-chronicle://092"], body: { text: "video", anchor: { ...anchor("video/b.mp4", 1), until_seconds: 9 } } }),
  ];
  const read = commentsOf(records, { number: 92, folder: FOLDER_92 });
  assert.deepEqual(read.map((c) => c.text), ["whole", "early", "same moment, later", "late", "video"]);
  assert.equal(read.at(-1).anchor.until_seconds, 9);
  assert.equal(read[1].anchor.stated_in, "fields");
  assert.deepEqual(commentsOf(records, { number: 92, folder: "2026-07-01-episode-092-another" }).map((c) => c.text), ["other folder, same number"]);
  // The turn a comment became in the Root Circle travels with it.
  const turned = { ...records[0], completion_receipt: { circle_turn: { ceremony_id: "c1", beat_id: "b1" } } };
  assert.deepEqual(commentOf(turned).circle_turn, { ceremony_id: "c1", beat_id: "b1" });
  assert.equal(commentOf({ ...records[0], completion_receipt: { circle_turn: { ceremony_id: 3 } } }).circle_turn, null);
  // An end that does not follow its start is not kept.
  assert.equal(anchorOf(record({ n: 7, body: { text: "x", anchor: { ...anchor("audio/a.mp3", 10), until_seconds: 4 } } })).until_seconds, null);
});

test("positions and media names", () => {
  assert.equal(formatPosition(105), "1:45");
  assert.equal(formatPosition(0), "0:00");
  assert.equal(formatPosition(12.9), "0:12");
  assert.equal(formatPosition(3725), "1:02:05");
  assert.equal(sameMedia("audio/x.mp3", "x.mp3"), true);
  assert.equal(sameMedia("audio/x.mp3", "audio/x.mp3"), true);
  assert.equal(sameMedia("audio/x.mp3", "takes/x.mp3"), false);
  assert.equal(sameMedia("audio/x.mp3", "y.mp3"), false);
});
