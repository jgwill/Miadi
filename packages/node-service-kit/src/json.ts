/**
 * Durable JSON persistence for files more than one writer touches.
 *
 * Ported from `web/lib/atomic-json.js` on `Gerico1007/gmtermux` branch
 * `141-r2-integration` (authored by Gerico1007, 2026-07-16, issue #141),
 * whose reasoning is kept verbatim because it is the whole point:
 *
 *   "A crash mid-write must never leave a truncated file, and a corrupt
 *    file must never be silently replaced by an empty one — it holds the
 *    record of which media are excluded from git."
 *
 * Behaviour is unchanged from that original. What is added here is types,
 * an injectable clock for deterministic backup names, and `readJsonSafe`
 * returning a discriminated union so a caller cannot forget the third state.
 */

import {
  readFileSync,
  renameSync,
  writeFileSync,
  openSync,
  writeSync,
  fsyncSync,
  closeSync,
  unlinkSync,
} from "node:fs";
import { dirname, basename, join } from "node:path";

/** A read that found the file and parsed it. */
export interface JsonReadOk<T> {
  ok: true;
  data: T;
}

/** A read that found no file. Absence is not an error. */
export interface JsonReadMissing {
  ok: false;
  missing: true;
  corrupt?: undefined;
  unreadable?: undefined;
}

/**
 * A read that failed for a reason other than absence — permissions, a
 * directory where a file was expected, an I/O fault. Kept apart from
 * `missing` on purpose: a caller that treats EACCES as "not there yet" will
 * write a fresh empty document over a file it simply could not open.
 */
export interface JsonReadUnreadable {
  ok: false;
  missing?: undefined;
  corrupt?: undefined;
  unreadable: true;
  /** The underlying errno code, e.g. `"EACCES"`. */
  code: string;
}

/**
 * A read that found a file it could not parse. `raw` is the bytes as read —
 * hand it to {@link preserveCorruptFile} before anything overwrites the path.
 */
export interface JsonReadCorrupt {
  ok: false;
  missing?: undefined;
  unreadable?: undefined;
  corrupt: true;
  raw: string;
}

/**
 * The three states a caller must treat differently. Narrow on `ok` first,
 * then on `missing` — TypeScript will not let you conflate absent with
 * unreadable, which is the mistake this type exists to prevent.
 */
export type JsonReadResult<T> =
  | JsonReadOk<T>
  | JsonReadMissing
  | JsonReadUnreadable
  | JsonReadCorrupt;

/**
 * Write JSON through a temp file and a rename, so a reader never observes a
 * partial document. The temp name carries pid and timestamp so two processes
 * writing the same path do not collide on the temp itself.
 *
 * The rename is atomic only within one filesystem — `filePath`'s directory is
 * used for the temp precisely so that holds.
 */
export function writeJsonAtomic(
  filePath: string,
  value: unknown,
  options: { now?: () => number; pid?: number; fsync?: boolean } = {},
): void {
  const now = options.now ?? Date.now;
  const pid = options.pid ?? process.pid;
  const sync = options.fsync ?? true;
  const dir = dirname(filePath);
  const tmp = join(dir, `.${basename(filePath)}.tmp-${pid}-${now()}`);
  const payload = JSON.stringify(value, null, 2);

  try {
    if (sync) {
      // Rename is only atomic with respect to *ordering*; without flushing the
      // temp file first, a power cut can leave the new name pointing at
      // unwritten blocks. ext4's heuristic usually hides this; f2fs on Android
      // is where it would be found.
      const fd = openSync(tmp, "w");
      try {
        writeSync(fd, payload);
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
    } else {
      writeFileSync(tmp, payload);
    }
    renameSync(tmp, filePath);
  } catch (err) {
    try {
      unlinkSync(tmp);
    } catch {
      /* the temp may never have been created */
    }
    throw err;
  }

  if (sync) {
    // Flush the directory entry too, so the rename itself survives.
    try {
      const dirFd = openSync(dir, "r");
      try {
        fsyncSync(dirFd);
      } finally {
        closeSync(dirFd);
      }
    } catch {
      /* not every platform permits opening a directory; the data is flushed */
    }
  }
}

/**
 * Read JSON, distinguishing absent from unreadable. Never throws for either
 * condition — a caller that wants to throw can, on a state it chose.
 */
export function readJsonSafe<T = unknown>(filePath: string): JsonReadResult<T> {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code ?? "UNKNOWN";
    // Only a genuinely absent file is `missing`. Reporting EACCES or EISDIR as
    // absence is how a caller ends up writing an empty document over a file it
    // merely could not open — the exact loss this module exists to prevent.
    if (code === "ENOENT") return { ok: false, missing: true };
    return { ok: false, unreadable: true, code };
  }
  try {
    return { ok: true, data: JSON.parse(raw) as T };
  } catch {
    return { ok: false, corrupt: true, raw };
  }
}

/**
 * Copy an unparseable file's contents aside before anything overwrites it.
 * Returns the backup path, or `null` if the backup itself could not be
 * written — the caller decides whether that is fatal.
 */
export function preserveCorruptFile(
  filePath: string,
  raw: string,
  options: { now?: () => Date } = {},
): string | null {
  try {
    const at = (options.now ?? (() => new Date()))();
    const stamp = at.toISOString().replace(/[:.]/g, "-");
    const backupPath = `${filePath}.corrupt-${stamp}`;
    writeFileSync(backupPath, raw);
    return backupPath;
  } catch {
    return null;
  }
}
