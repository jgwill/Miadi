#!/usr/bin/env node
// A file that a studio put in its shared folder becomes one fact, and reaches the companions' seats that asked for it
// (jgwill/Miadi#1461, rispecs/events/04-a-seat-hears-its-ceremony.spec.md, S9).
//
// A service, not an agent. It looks at each studio's folder, measures a file that has arrived whole, records the fact
// once in the event ledger, then hands it to each seat whose own file names it (@miadi/hooks-gateway). The copy between
// two computers (miadi-shared-sync.sh) knows nothing of it. No content of a file leaves this program: the fact carries
// the name, the size, the SHA-256 and the path.
//
// When a file is whole. The copy brings a file under its own name only when all of it is here, but the studio may
// still have been writing it when the copy read it. So a file is whole when
//   - it is the one a notice beside it describes (size and SHA-256), or
//   - the copy looked at the studio's a second time, in a pass that began after the file arrived, and found the same
//     size and the same date. The copy says so in <shared folder>/.looked/<folder>.
// A folder that no copy brings has no such list. There a file is whole when it had been left alone for QUIET seconds
// when it arrived, or has been here, unchanged, for SETTLE seconds.
// A name that starts with a dot or ends in .part is never looked at, as in the copy.
//
// A notice (rispecs/orpheus-exchange, a draft) is a JSON file beside the files it names. It is told after them, so
// that they make one wake, or HOLD seconds after it arrived when one of them is not here.
//
//   MIADI_SHARED_ROOT             the shared folder (default /srv/miadi/shared)
//   MIADI_SHARED_STUDIOS          whose folder is whose, comma-separated: from-studio=studio:ben
//   MIADI_EVENTS_DIR              the ledger's folder, and this program's state (default /srv/miadi/events)
//   MIADI_SEAT_EVENTS_DIR         the seats' folder (default .companion-events beside MIADI_CHRONICLE_ROOT)
//   MIADI_SHARED_FILES_EVERY_S    seconds between two looks (default 10)
//   MIADI_SHARED_FILES_QUIET_S, _SETTLE_S, _HOLD_S   the three times above (defaults 30, 150, 600)
//
//   miadi-shared-files.mjs [--once]
//
// Installed as a systemd user service: scripts/ops/etc/miadi-shared-files.user.service.

import { createHash } from "node:crypto";
import { constants, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, posix } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { SHARED_FILES, normalizeSharedFile } = require("@miadi/hooks-core");
const { JsonlLedger, receiveEnvelope, seatPublisher } = require("@miadi/hooks-gateway");

const MAX_NOTICE_BYTES = 64 * 1024;
const MAX_LEVELS = 10;
const RETRY_FIRST_MS = 30_000;
const RETRY_AT_MOST_MS = 15 * 60_000;

export function settingsOf(env = process.env) {
  const seconds = (name, otherwise) => (env[name] !== undefined && env[name] !== "" && Number(env[name]) >= 0 ? Number(env[name]) : otherwise) * 1000;
  const studios = (env.MIADI_SHARED_STUDIOS ?? "").split(",").map((one) => one.trim()).filter(Boolean).map((one) => {
    const [folder, account] = one.split("=").map((part) => part.trim());
    if (!folder || folder.includes("/") || folder.startsWith(".") || !account) throw new Error(`MIADI_SHARED_STUDIOS: "${one}" is not <folder>=<provider>:<name>`);
    return { folder, account };
  });
  if (!studios.length) throw new Error("MIADI_SHARED_STUDIOS says whose folder is whose, such as from-studio=studio:ben");
  let chronicle = env.MIADI_CHRONICLE_ROOT || "/srv/miadi/episodes/miadi-chronicle";
  try { chronicle = realpathSync(chronicle); } catch { /* a host with no chronicle has no seats' folder either */ }
  return {
    root: env.MIADI_SHARED_ROOT || "/srv/miadi/shared",
    studios,
    eventsDir: env.MIADI_EVENTS_DIR || "/srv/miadi/events",
    seatsDir: env.MIADI_SEAT_EVENTS_DIR || join(dirname(chronicle), ".companion-events"),
    everyMs: Math.max(1000, seconds("MIADI_SHARED_FILES_EVERY_S", 10)),
    quietMs: seconds("MIADI_SHARED_FILES_QUIET_S", 30),
    settleMs: seconds("MIADI_SHARED_FILES_SETTLE_S", 150),
    holdMs: seconds("MIADI_SHARED_FILES_HOLD_S", 600),
  };
}

/**
 * Every file of a folder, from that folder, with `/` between levels. Links are not followed. A folder in it that cannot
 * be opened is kept in `closed` with the reason, and hides no other.
 */
function* filesOf(root, closed, folder = "", level = 1) {
  let entries;
  try {
    entries = readdirSync(join(root, folder), { withFileTypes: true });
  } catch (error) {
    if (!folder) throw error;
    closed.set(folder, error.message);
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name.endsWith(".part")) continue;
    const path = posix.join(folder, entry.name);
    if (entry.isDirectory() && level < MAX_LEVELS) yield* filesOf(root, closed, path, level + 1);
    else if (entry.isFile()) yield path;
  }
}

/** The SHA-256 of a file, or null when it changed while it was read. */
async function digestOf(path, stat) {
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const hash = createHash("sha256");
    for await (const chunk of handle.createReadStream({ autoClose: false })) hash.update(chunk);
    const after = await handle.stat();
    return after.size === stat.size && after.mtimeMs === stat.mtimeMs ? hash.digest("hex") : null;
  } finally {
    await handle.close();
  }
}

/**
 * What the copy found the same on both sides in its last pass, and when that pass began (miadi-shared-sync.sh), or null
 * for a folder that no copy brings. rsync writes a control character of a name as \#ooo.
 */
function lookedAt(root, folder) {
  let text;
  try {
    text = readFileSync(join(root, ".looked", folder), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  const [began, ...names] = text.split("\n");
  return { began: Number(began), names: new Set(names.map((name) => name.replace(/\\#([0-7]{3})/g, (_, octal) => String.fromCharCode(parseInt(octal, 8))))) };
}

/** What a notice says and the files it names, or null when this file is no notice. */
function noticeOf(path, stat) {
  if (!path.endsWith(".json") || stat.size > MAX_NOTICE_BYTES) return null;
  try {
    const body = JSON.parse(readFileSync(path, "utf8"));
    const data = body?.data;
    if (body?.specversion !== "1.0" || !/^miadi\.exchange\./.test(body.type) || !data || typeof data !== "object") return null;
    return {
      says: { id: body.id, subject: body.subject, work: data.work, words: data.words, asks: data.asks },
      files: (Array.isArray(data.files) ? data.files : [])
        .filter((file) => typeof file?.name === "string")
        // The same digest in capitals is the same digest.
        .map((file) => (typeof file.sha256 === "string" ? { ...file, sha256: file.sha256.toLowerCase() } : file)),
    };
  } catch {
    return null;
  }
}

/**
 * Whether whoever opens a seat's folder could open this file: every account of the host may read it, or the seat's
 * folder is closed to the others and the file is open to the same group. The levels down to the file count too, and so
 * does every folder above them, up to the first that the seat's folder is in as well: who opens the seat's folder went
 * through that one.
 */
export function mayReadFile(root, path, seatFolder) {
  const seat = statSync(seatFolder);
  const levels = [join(root, path)];
  for (let folder = posix.dirname(path); ; folder = posix.dirname(folder)) {
    levels.push(join(root, folder));
    if (folder === ".") break;
  }
  const stats = levels.map((level) => statSync(level));
  const shared = `${realpathSync(seatFolder)}/`;
  const above = [];
  for (let folder = dirname(realpathSync(root)); !shared.startsWith(folder === "/" ? "/" : `${folder}/`); folder = dirname(folder)) above.push(statSync(folder));
  if ([...stats.map((stat) => stat.mode & 0o004), ...above.map((stat) => stat.mode & 0o001)].every(Boolean)) return true;
  const group = (stat, bit) => stat.gid === seat.gid && stat.mode & bit;
  return !(seat.mode & 0o007) && stats.every((stat) => group(stat, 0o040)) && above.every((stat) => stat.mode & 0o001 || group(stat, 0o010));
}

export function createWatcher(settings, { log = (line) => console.log(`${new Date().toISOString()} ${line}`), now = Date.now } = {}) {
  const { root, studios, eventsDir, seatsDir, quietMs, settleMs, holdMs } = settings;
  const stateDir = join(eventsDir, "producers", SHARED_FILES);
  const stateFile = join(stateDir, "state.json");
  const ledger = new JsonlLedger(join(eventsDir, "ledger"));
  const digests = new Map(); // of files not told yet, so that one that waits is read once
  const retries = new Map();
  let said = new Set();

  // What was told already, by path. Lost, every file is measured again and the ledger knows each fact.
  let told = {};
  try { told = JSON.parse(readFileSync(stateFile, "utf8")).files ?? {}; } catch { /* the first start */ }
  function keep() {
    mkdirSync(stateDir, { recursive: true, mode: 0o750 });
    const tmp = `${stateFile}.${process.pid}.tmp`;
    writeFileSync(tmp, `${JSON.stringify({ files: told, at: new Date(now()).toISOString() })}\n`, { mode: 0o640 });
    renameSync(tmp, stateFile);
  }

  async function measured(key, file, stat) {
    const mark = `${stat.size}:${stat.mtimeMs}`;
    if (digests.get(key)?.mark !== mark) {
      const sha256 = await digestOf(file, stat);
      if (!sha256) return null;
      digests.set(key, { mark, sha256 });
    }
    return digests.get(key).sha256;
  }

  /** One look at every folder. Returns the keys of the facts it recorded or handed on. */
  async function pass() {
    const problems = new Set();
    const facts = [];
    let changed = false;

    async function tell(studio, one, extra) {
      const { key, path, stat } = one;
      const retry = retries.get(key);
      if (retry && now() < retry.at) return;
      const sha256 = await measured(key, join(studio.root, path), stat);
      if (!sha256) return; // it changed while it was read: the next look measures it again
      const known = told[key];
      if (known?.sha256 !== sha256) {
        const read = normalizeSharedFile(
          { folder: studio.folder, root: studio.root, account: studio.account, path, bytes: stat.size, sha256, arrived_at: new Date(stat.ctimeMs).toISOString(), changed: Boolean(known), ...extra(sha256) },
          { received_at: new Date(now()).toISOString() },
        );
        if ("error" in read) {
          // Not told, so not kept as told: a setting that was wrong is put right at a later start.
          problems.add(`${key} is no fact: ${read.error}`);
          return;
        }
        try {
          const mayRead = (_seat, envelope, folder) => mayReadFile(studio.root, envelope.payload.file.path, folder);
          const publishers = [seatPublisher(seatsDir, { now, onProblem: (problem) => problems.add(problem), mayRead })];
          const received = await receiveEnvelope(read.envelope, { ledger, publishers, now: () => new Date(now()).toISOString() });
          if ("problems" in received) throw new Error(received.problems.join("; "));
          facts.push(received.receipt.idempotency_key);
          log(`shared files: ${key} ${received.receipt.status}, ${stat.size} bytes, key ${received.receipt.idempotency_key.slice(0, 12)}`);
        } catch (error) {
          const wait = Math.min(RETRY_AT_MOST_MS, (retry?.wait ?? RETRY_FIRST_MS / 2) * 2);
          retries.set(key, { at: now() + wait, wait });
          log(`shared files: ${key} is tried again in ${Math.round(wait / 1000)} s: ${error instanceof Error ? error.message : error}`);
          return;
        }
      }
      retries.delete(key);
      digests.delete(key);
      told[key] = { bytes: stat.size, mtime_ms: stat.mtimeMs, sha256 };
      changed = true;
    }

    for (const { folder, account } of studios) {
      const studio = { folder, account, root: join(root, folder) };
      const closed = new Map();
      let paths;
      try {
        paths = [...filesOf(studio.root, closed)];
      } catch (error) {
        problems.add(`${folder} cannot be read: ${error.message}`);
        continue;
      }
      for (const [path, why] of closed) problems.add(`${folder}/${path} cannot be read: ${why}`);
      const fresh = [];
      for (const path of paths) {
        const key = `${folder}/${path}`;
        let stat;
        try {
          stat = lstatSync(join(studio.root, path));
        } catch {
          // Gone since the list was made, or a name that is not UTF-8, which no path here can say.
          if (path.includes("\uFFFD")) problems.add(`${key} cannot be read: its name is not UTF-8`);
          continue;
        }
        const known = told[key];
        if (known?.bytes === stat.size && known.mtime_ms === stat.mtimeMs) continue;
        fresh.push({ key, path, stat, notice: noticeOf(join(studio.root, path), stat) });
      }
      const here = new Set(paths.map((path) => `${folder}/${path}`));
      const hidden = [...closed.keys()].map((path) => `${folder}/${path}/`);
      for (const key of Object.keys(told)) {
        if (!key.startsWith(`${folder}/`) || here.has(key) || hidden.some((path) => key.startsWith(path))) continue;
        delete told[key];
        changed = true;
      }

      // The notices beside the files that are new, those told before included.
      const notices = new Map();
      for (const level of new Set(fresh.map(({ path }) => posix.dirname(path)))) {
        notices.set(level, paths.filter((path) => posix.dirname(path) === level && path.endsWith(".json")).flatMap((path) => {
          try {
            const notice = noticeOf(join(studio.root, path), lstatSync(join(studio.root, path)));
            return notice ? [{ file: posix.basename(path), ...notice }] : [];
          } catch {
            return [];
          }
        }));
      }

      let looked = null;
      try {
        if (fresh.length) looked = lookedAt(root, folder);
      } catch (error) {
        problems.add(`what the copy looked at in ${folder} cannot be read: ${error.message}`);
        looked = { began: 0, names: new Set() };
      }
      for (const one of fresh.filter(({ notice }) => !notice)) {
        try {
          const name = posix.basename(one.path);
          const named = notices.get(posix.dirname(one.path)).flatMap(({ files, ...notice }) => files.filter((file) => file.name === name).map((file) => ({ file, notice })));
          const describes = (sha256) => named.find(({ file }) => file.sha256 === sha256 && (file.bytes === undefined || file.bytes === one.stat.size));
          const here = now() - one.stat.ctimeMs;
          const whole = looked
            ? looked.began > one.stat.ctimeMs && looked.names.has(one.path)
            : one.stat.ctimeMs - one.stat.mtimeMs >= quietMs || here >= settleMs;
          if (!whole) {
            if (looked && here >= holdMs) problems.add(`${one.key} waits: the copy has not found it the same at the studio since it arrived`);
            if (!named.some(({ file }) => file.sha256 && (file.bytes === undefined || file.bytes === one.stat.size))) continue;
            const sha256 = await measured(one.key, join(studio.root, one.path), one.stat);
            if (!sha256 || !describes(sha256)) continue;
          }
          await tell(studio, one, (sha256) => {
            const right = describes(sha256);
            const beside = right ?? named.at(-1);
            // A notice that gives no SHA-256 for this file says nothing against it.
            return beside ? { notice: { ...beside.notice, agrees: Boolean(right) || !beside.file.sha256 } } : {};
          });
        } catch (error) {
          problems.add(`${one.key} cannot be read: ${error.message}`);
        }
      }
      for (const one of fresh.filter(({ notice }) => notice)) {
        try {
          const beside = (name) => told[`${folder}/${posix.join(posix.dirname(one.path), name)}`];
          const missing = one.notice.files.filter((file) => (file.sha256 ? beside(file.name)?.sha256 !== file.sha256 : !beside(file.name))).length;
          if (missing && now() - one.stat.ctimeMs < holdMs) continue;
          await tell(studio, one, () => ({ is_notice: { says: one.notice.says, files: one.notice.files.length, missing } }));
        } catch (error) {
          problems.add(`${one.key} cannot be read: ${error.message}`);
        }
      }
    }
    if (changed) keep();
    for (const problem of problems) if (!said.has(problem)) log(`shared files: ${problem}`);
    said = problems;
    return facts;
  }
  return { pass };
}

async function main() {
  let settings;
  try {
    settings = settingsOf();
  } catch (error) {
    console.error(`shared files: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  const watcher = createWatcher(settings);
  if (process.argv.includes("--once")) {
    await watcher.pass();
    return;
  }
  console.log(`${new Date().toISOString()} shared files: watching ${settings.studios.map(({ folder }) => folder).join(", ")} in ${settings.root}, for the seats of ${settings.seatsDir}`);
  for (;;) {
    await watcher.pass();
    await sleep(settings.everyMs);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
