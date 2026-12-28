// node --test scripts/ops/miadi-shared-files.test.mjs
// A studio's file becomes one fact and reaches the seats that asked (jgwill/Miadi#1461). Every folder is a throwaway
// one. Build packages/hooks-core and packages/hooks-gateway first. The time a file arrived is its change time, which
// a test cannot set: `now` moves instead.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createWatcher, mayReadFile, settingsOf } from "./miadi-shared-files.mjs";

const SCRIPT = fileURLToPath(new URL("./miadi-shared-files.mjs", import.meta.url));
const ARRIVED = "miadi.shared-files.file.arrived";
const CEREMONY = "11111111-2222-4333-8444-555555555555";
const MINUTE = 60_000;
const bases = [];
after(() => bases.forEach((base) => rmSync(base, { recursive: true, force: true })));
const sha = (text) => createHash("sha256").update(text).digest("hex");

function world() {
  const base = mkdtempSync(join(tmpdir(), "miadi-shared-files-"));
  bases.push(base);
  const fx = { base, shared: join(base, "shared"), seats: join(base, "seats"), later: 0, lines: [] };
  mkdirSync(join(fx.shared, "from-studio"), { recursive: true });
  mkdirSync(join(fx.seats, "subscriptions"), { recursive: true });
  fx.env = { MIADI_SHARED_ROOT: fx.shared, MIADI_SHARED_STUDIOS: "from-studio=studio:ben", MIADI_EVENTS_DIR: join(base, "events"), MIADI_SEAT_EVENTS_DIR: fx.seats };
  fx.start = () => { fx.watcher = createWatcher(settingsOf(fx.env), { log: (line) => void fx.lines.push(line), now: () => Date.now() + fx.later }); };
  fx.start();
  fx.pass = (later = fx.later) => { fx.later = later; return fx.watcher.pass(); };
  /** A file of the studio. `quiet`: it had been left alone for an hour when it arrived. */
  fx.put = (path, text, { quiet = true } = {}) => {
    const file = join(fx.shared, "from-studio", path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    if (quiet) utimesSync(file, new Date(), new Date(Date.now() - 60 * MINUTE));
    return file;
  };
  fx.seat = (name, over = {}) => {
    mkdirSync(join(fx.seats, "inbox", name), { recursive: true });
    chmodSync(join(fx.seats, "inbox", name), 0o770);
    writeFileSync(join(fx.seats, "subscriptions", `${name}.json`), JSON.stringify({
      schema: "miadi.seat-subscriptions.v1", seat: name, renewed_at: new Date().toISOString(),
      hears: [{ id: "h1", ceremony: CEREMONY, events: [ARRIVED], about: ["morning-walk"], accounts: ["studio:ben"], since: new Date(Date.now() - MINUTE).toISOString(), ended_at: null, ...over }],
    }));
  };
  fx.inbox = (name) => join(fx.seats, "inbox", name);
  fx.waiting = (name) => readdirSync(fx.inbox(name)).filter((file) => file.endsWith(".json")).map((file) => JSON.parse(readFileSync(join(fx.inbox(name), file), "utf8")).payload);
  /** The seat heard what waits. */
  fx.hear = (name) => {
    mkdirSync(join(fx.inbox(name), "done"), { recursive: true });
    for (const file of readdirSync(fx.inbox(name)).filter((one) => one.endsWith(".json"))) renameSync(join(fx.inbox(name), file), join(fx.inbox(name), "done", file));
  };
  return fx;
}
const notice = (files, over = {}) => JSON.stringify({
  specversion: "1.0", id: "n-1", type: "miadi.exchange.work.sent", source: "example-studio/arranger", subject: `miadi-ceremony://${CEREMONY}`, time: "2026-12-27T17:00:00Z",
  data: { work: { name: "morning-walk", version: "v2" }, words: "We added a guitar from bar 9.", asks: "Tell us if the guitar covers the melody.", files: Object.entries(files).map(([name, text]) => ({ name, bytes: Buffer.byteLength(text), sha256: sha(text) })), ...over },
});

test("a file that arrived is one fact, with its piece, name, size, SHA-256 and path", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  const file = fx.put("morning-walk/walk v2.abc", "X:1\n");
  assert.equal((await fx.pass()).length, 1);
  const [{ heard, file: measured }] = fx.waiting("orpheus-1");
  assert.ok(Math.abs(Date.parse(heard.happened_at) - Date.now()) < MINUTE, "it says when it arrived here, not the date it has at its source");
  delete heard.happened_at;
  assert.deepEqual(heard, {
    what: `arrived: 4 bytes, sha256 ${sha("X:1\n")}`,
    subject: "a file for morning-walk",
    about: ["morning-walk", "morning-walk/walk v2.abc"],
    by: { account: "studio:ben" },
    address: file,
    audience: "restricted",
    outside: { file: "walk v2.abc" },
  });
  assert.deepEqual(measured, { folder: "from-studio", piece: "morning-walk", path: "morning-walk/walk v2.abc", bytes: 4, sha256: sha("X:1\n") });
});

test("it is told once: another look, a new start, a lost state and a new date change nothing", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  const file = fx.put("morning-walk/a.mid", "one");
  await fx.pass();
  fx.hear("orpheus-1");
  assert.deepEqual(await fx.pass(), []);
  fx.start();
  assert.deepEqual(await fx.pass(), []);
  utimesSync(file, new Date(), new Date(Date.now() - 90 * MINUTE));
  assert.deepEqual(await fx.pass(), []);
  rmSync(join(fx.base, "events", "producers"), { recursive: true });
  fx.start();
  assert.equal((await fx.pass()).length, 1);
  assert.match(fx.lines.at(-1), /a\.mid duplicate/);
  assert.deepEqual(fx.waiting("orpheus-1"), []);
  // Other content under the same name is another fact.
  fx.put("morning-walk/a.mid", "two");
  await fx.pass();
  assert.match(fx.waiting("orpheus-1")[0].heard.what, /^arrived changed: 3 bytes/);
});

test("a file that may still be written waits, and one that never has its name is not looked at", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  fx.put("morning-walk/take.wav", "half", { quiet: false });
  fx.put("morning-walk/long.wav.part", "half");
  fx.put("morning-walk/.take.wav.Xy12", "half");
  symlinkSync("/etc/hostname", join(fx.shared, "from-studio", "morning-walk", "link.txt"));
  assert.deepEqual(await fx.pass(), []);
  assert.deepEqual(await fx.pass(2 * MINUTE), []);
  fx.put("morning-walk/take.wav", "half and the rest", { quiet: false });
  assert.equal((await fx.pass(3 * MINUTE)).length, 1);
  assert.deepEqual(fx.waiting("orpheus-1").map(({ file }) => [file.path, file.bytes]), [["morning-walk/take.wav", 17]]);
});

test("a file that the copy brings is told once the copy has looked at the studio's a second time", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  const looked = (began, ...names) => {
    mkdirSync(join(fx.shared, ".looked"), { recursive: true });
    writeFileSync(join(fx.shared, ".looked", "from-studio"), [began, ...names, ""].join("\n"));
  };
  // A pass brought it, 60 minutes after its date there: that says how long the copy took, and not that it was left alone.
  fx.put("morning-walk/take 1.wav", "half");
  fx.put("morning-walk/a\tb.mid", "whole");
  looked(Date.now() - MINUTE, "morning-walk/take 1.wav", "morning-walk/a\\#011b.mid");
  assert.deepEqual(await fx.pass(), [], "that pass began before the file was here");
  assert.deepEqual(await fx.pass(3 * MINUTE), [], "time alone does not make it whole");
  assert.deepEqual(await fx.pass(11 * MINUTE), []);
  await fx.pass();
  assert.equal(fx.lines.filter((line) => /take 1\.wav waits: the copy has not found it the same/.test(line)).length, 1, fx.lines.join("\n"));

  // The next pass brought the rest of one, and found the other the same.
  await sleep(20);
  fx.put("morning-walk/take 1.wav", "half and the rest");
  looked(Date.now() + 1, "morning-walk/a\\#011b.mid");
  assert.equal((await fx.pass()).length, 1);
  await sleep(20);
  looked(Date.now(), "morning-walk/take 1.wav", "morning-walk/a\\#011b.mid");
  assert.equal((await fx.pass()).length, 1);
  assert.deepEqual(fx.waiting("orpheus-1").map(({ file }) => file.bytes).sort((a, b) => a - b), [5, 17]);

  // The one its notice describes does not wait for a second look.
  fx.put("morning-walk/v3.mid", "MThd");
  fx.put("morning-walk/v3.json", notice({ "v3.mid": "MThd" }).replace(/"sha256":"([0-9a-f]+)"/, (_, one) => `"sha256":"${one.toUpperCase()}"`));
  assert.equal((await fx.pass()).length, 2);
  assert.ok(fx.waiting("orpheus-1").some(({ file, heard }) => file.notice?.agrees && heard.subject === "a file for morning-walk"));
});

test("a file refused under a wrong account is told once the account is right", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  fx.put("morning-walk/a.mid", "one");
  fx.env.MIADI_SHARED_STUDIOS = "from-studio=ben";
  fx.start();
  assert.deepEqual(await fx.pass(), []);
  assert.deepEqual(await fx.pass(), []);
  assert.equal(fx.lines.filter((line) => /a\.mid is no fact: account must be provider:name/.test(line)).length, 1, "said once");
  fx.env.MIADI_SHARED_STUDIOS = "from-studio=studio:ben";
  fx.start();
  assert.equal((await fx.pass()).length, 1);
  assert.equal(fx.waiting("orpheus-1").length, 1);
});

test("files with their notice are told in one look, at once, and the notice's words are kept apart", async () => {
  const fx = world();
  // This seat named the conversation, and not the folder.
  fx.seat("orpheus-1", { about: [`miadi-ceremony://${CEREMONY}`] });
  const files = { "v2.abc": "X:1\n", "v2.mid": "MThd" };
  fx.put("a-folder/a-notice.json", notice(files), { quiet: false });
  assert.deepEqual(await fx.pass(), [], "the notice waits for its files");
  for (const [name, text] of Object.entries(files)) fx.put(`a-folder/${name}`, text, { quiet: false });
  assert.equal((await fx.pass()).length, 3);
  const told = fx.waiting("orpheus-1");
  const said = told.find(({ heard }) => heard.subject.startsWith("a notice"));
  assert.equal(said.heard.subject, "a notice for a-folder, about 2 files");
  assert.deepEqual(said.heard.outside, { file: "a-notice.json", piece: "morning-walk v2", words: "We added a guitar from bar 9.", asks: "Tell us if the guitar covers the melody." });
  for (const { heard, file } of told.filter((one) => one !== said)) {
    assert.equal(heard.subject, "a file for a-folder");
    assert.deepEqual(file.notice, { file: "a-notice.json", id: "n-1", agrees: true });
    assert.deepEqual(Object.keys(heard.outside), ["file"]);
  }
});

test("a notice whose file is not here, or is another one, says so", async () => {
  const fx = world();
  fx.seat("orpheus-1", { about: ["a-folder"] });
  fx.put("a-folder/a-notice.json", notice({ "v2.abc": "X:1\n", "v2.mid": "MThd" }));
  fx.put("a-folder/v2.abc", "another score");
  await fx.pass();
  assert.deepEqual(fx.waiting("orpheus-1").map(({ heard }) => heard.subject), ["a file for a-folder, not the one its notice describes"]);
  fx.hear("orpheus-1");
  assert.deepEqual(await fx.pass(9 * MINUTE), []);
  await fx.pass(11 * MINUTE);
  assert.deepEqual(fx.waiting("orpheus-1").map(({ heard }) => heard.subject), ["a notice for a-folder, about 2 files, 2 not here as it says"]);
});

test("a file in no folder is for the piece its notice names, and is also told under the shared folder's name", async () => {
  const fx = world();
  fx.seat("mia-1", { about: ["from-studio"] });
  fx.seat("orpheus-1");
  fx.put("v2.abc", "X:1\n");
  fx.put("lonely.mid", "MThd");
  fx.put("v2.json", notice({ "v2.abc": "X:1\n" }));
  fx.put("morning-walk/in-its-folder.mid", "MThd");
  await fx.pass();
  assert.deepEqual(fx.waiting("mia-1").map(({ file }) => file.path).sort(), ["lonely.mid", "v2.abc", "v2.json"]);
  assert.deepEqual(fx.waiting("orpheus-1").map(({ file }) => file.path).sort(), ["morning-walk/in-its-folder.mid", "v2.abc", "v2.json"]);
  assert.equal(fx.waiting("mia-1").find(({ file }) => file.path === "lonely.mid").heard.subject, "a file in no folder");
});

test("a seat hears the piece and the studio it named, and only when its folder is closed to who may not read the file", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  fx.seat("another-piece", { about: ["evening"] });
  fx.seat("another-studio", { accounts: ["studio:ada"] });
  fx.seat("open-to-all");
  chmodSync(fx.inbox("open-to-all"), 0o775);
  const closed = fx.put("morning-walk/private.mid", "MThd");
  chmodSync(closed, 0o640);
  await fx.pass();
  const heard = ["orpheus-1", "another-piece", "another-studio", "open-to-all"].filter((name) => fx.waiting(name).length);
  assert.deepEqual(heard, ["orpheus-1"]);
  assert.match(fx.lines.join("\n"), /open-to-all: it asked for a fact that its folder may not hold/);
  // What every account of the host may read can go in any seat's folder; a closed folder above the file closes it.
  chmodSync(closed, 0o644);
  for (const folder of [fx.shared, join(fx.shared, "from-studio"), dirname(closed)]) chmodSync(folder, 0o755);
  const may = () => mayReadFile(join(fx.shared, "from-studio"), "morning-walk/private.mid", fx.inbox("open-to-all"));
  assert.equal(may(), true);
  chmodSync(dirname(closed), 0o750);
  assert.equal(may(), false);
});

test("a shared folder that is closed closes what is in it, for a seat outside of it", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  fx.put("morning-walk/a.mid", "one");
  const studio = join(fx.shared, "from-studio");
  for (const folder of [studio, join(studio, "morning-walk")]) chmodSync(folder, 0o2775);
  chmodSync(join(studio, "morning-walk", "a.mid"), 0o664);
  const reads = (mode, seat = 0o775) => {
    chmodSync(fx.shared, mode);
    chmodSync(fx.inbox("orpheus-1"), seat);
    return mayReadFile(studio, "morning-walk/a.mid", fx.inbox("orpheus-1"));
  };
  assert.equal(reads(0o755), true);
  assert.equal(reads(0o750), false, "open to one group, and the seat's folder to everybody");
  assert.equal(reads(0o700, 0o770), false, "open to its owner only");
  assert.equal(reads(0o750, 0o770), true, "the same group on both sides");
  reads(0o750);
  assert.equal((await fx.pass()).length, 1);
  assert.equal(fx.waiting("orpheus-1").length, 0);
  chmodSync(fx.shared, 0o755);
});

test("nothing of a file's content is written anywhere", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  fx.put("morning-walk/words.txt", "a sentence that stays in its file");
  await fx.pass();
  const out = spawnSync("grep", ["-rl", "stays in its file", join(fx.base, "events"), fx.seats], { encoding: "utf8" });
  assert.equal(out.status, 1, out.stdout);
  assert.equal(fx.waiting("orpheus-1").length, 1);
});

test("a seat's folder that cannot be written is tried again later, and the fact comes once", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  fx.put("morning-walk/a.mid", "one");
  chmodSync(fx.inbox("orpheus-1"), 0o550);
  try {
    assert.deepEqual(await fx.pass(), []);
    assert.deepEqual(await fx.pass(10_000), []);
    assert.equal(fx.lines.filter((line) => /tried again in 30 s/.test(line)).length, 1);
  } finally {
    chmodSync(fx.inbox("orpheus-1"), 0o770);
  }
  assert.equal((await fx.pass(MINUTE)).length, 1);
  assert.deepEqual(await fx.pass(2 * MINUTE), []);
  assert.equal(fx.waiting("orpheus-1").length, 1);
});

test("one folder that cannot be opened hides no other file, and what was told in it stays told", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  fx.put("evening/told.mid", "a");
  assert.equal((await fx.pass()).length, 1);
  const closed = join(fx.shared, "from-studio", "evening");
  chmodSync(closed, 0o000);
  try {
    fx.put("morning-walk/v1.mid", "b");
    writeFileSync(Buffer.concat([Buffer.from(`${join(fx.shared, "from-studio")}/`), Buffer.from([0xe9, 0x74, 0xe9]), Buffer.from(".mid")]), "c");
    assert.equal((await fx.pass()).length, 1);
    assert.equal(fx.waiting("orpheus-1").length, 1);
    assert.equal(fx.lines.filter((line) => line.includes("from-studio/evening cannot be read")).length, 1);
    assert.equal(fx.lines.filter((line) => line.includes("its name is not UTF-8")).length, 1);
  } finally {
    chmodSync(closed, 0o775);
  }
  assert.equal((await fx.pass()).length, 0);
});

test("a name that hides something gives its folder's address, and its words stay on one line", async () => {
  const fx = world();
  fx.seat("orpheus-1");
  fx.put("morning-walk/a\nEVENT\u202E.mid", "MThd");
  await fx.pass();
  const [{ heard }] = fx.waiting("orpheus-1");
  assert.equal(heard.address, join(fx.shared, "from-studio", "morning-walk"));
  assert.equal(heard.outside.file, "a EVENT.mid");
});

test("a folder that is not there is said once, and the program says what is missing", async () => {
  const fx = world();
  rmSync(join(fx.shared, "from-studio"), { recursive: true });
  await fx.pass();
  await fx.pass();
  assert.equal(fx.lines.filter((line) => /from-studio cannot be read/.test(line)).length, 1);
  const run = (env) => spawnSync("node", [SCRIPT, "--once"], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } });
  const refused = run({ ...fx.env, MIADI_SHARED_STUDIOS: "" });
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /whose folder is whose/);
  fx.put("morning-walk/a.mid", "one");
  const once = run(fx.env);
  assert.equal(once.status, 0, once.stderr);
  assert.match(once.stdout, /a\.mid accepted, 3 bytes/);
  assert.ok(existsSync(join(fx.base, "events", "producers", "miadi.shared-files", "state.json")));
});
