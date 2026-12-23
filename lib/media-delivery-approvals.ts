/**
 * What this Miadi keeps of the deliveries a person approved: the secret that signs them, and the list of them
 * (jgwill/Miadi#1390, rispecs/media-provider/connector-delivery.spec.md).
 *
 * Both are files of the account the app runs as, in MIADI_MEDIA_DELIVERY_DIR or `miadi-media-delivery` of its state
 * folder, outside what the daily data backup copies. No other account reads them. The secret is made at the first approval and comes
 * from no token, because agents carry tokens. An agent of the app's own account can read it all the same, so a
 * signature is not enough: only what is in the list is taken, and only an approval writes there.
 *
 * Lost or replaced, the approvals still waiting for their bytes end, and their people are asked again.
 */

import { createHash, randomBytes } from "node:crypto";
import { appendFileSync, chmodSync, linkSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

type Env = Readonly<Record<string, string | undefined>>;

const OTHERS = 0o077;
const SECRET = /^[A-Za-z0-9_-]{43}$/;

export function approvalsDir(env: Env = process.env): string {
  return env.MIADI_MEDIA_DELIVERY_DIR?.trim() || join(env.XDG_STATE_HOME?.trim() || join(homedir(), ".local", "state"), "miadi-media-delivery");
}

/** The folder, made or closed to every other account. It throws when this account cannot answer for it. */
function ownDir(env: Env): string {
  const dir = approvalsDir(env);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const at = lstatSync(dir);
  if (!at.isDirectory() || (process.getuid && at.uid !== process.getuid())) throw new Error(`${dir} is not a folder of this account.`);
  if (at.mode & OTHERS) chmodSync(dir, 0o700);
  return dir;
}

/** The secret this account alone reads, or why it cannot be used. */
function readSecret(file: string): { secret: string } | { why: "absent" | "readable by another account" | "damaged" } {
  const at = lstatSync(file, { throwIfNoEntry: false });
  if (!at) return { why: "absent" };
  if (!at.isFile() || at.mode & OTHERS) return { why: "readable by another account" };
  const secret = readFileSync(file, "utf8").trim();
  return SECRET.test(secret) ? { secret } : { why: "damaged" };
}

/** The secret that signs deliveries, made at its first use. */
export function deliverySecret(env: Env = process.env): string {
  const dir = ownDir(env);
  const file = join(dir, "secret");
  const kept = readSecret(file);
  if ("secret" in kept) return kept.secret;
  const made = join(dir, `.secret-${randomBytes(6).toString("hex")}`);
  writeFileSync(made, `${randomBytes(32).toString("base64url")}\n`, { flag: "wx", mode: 0o600 });
  try {
    if (kept.why === "absent") {
      // Two first uses at once: the first file stays, and both read it.
      try {
        linkSync(made, file);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    } else {
      console.error(`[media-delivery] the secret that signs deliveries was ${kept.why}. It is replaced, and approvals that waited for their file are asked again.`);
      renameSync(made, file);
    }
  } finally {
    rmSync(made, { force: true });
  }
  const now = readSecret(file);
  if (!("secret" in now)) throw new Error(`The secret that signs deliveries is ${now.why}.`);
  return now.secret;
}

const idOf = (payload: string) => createHash("sha256").update(payload).digest("hex");
const listOf = (dir: string) => join(dir, "approved.jsonl");

/** Write down that a person approved exactly this. */
export function rememberApproval(payload: string, said: { approver: string; episode: string; sha256: string; exp: number }, env: Env = process.env): void {
  // Each line begins on its own, so a line cut before it takes nothing from it.
  appendFileSync(listOf(ownDir(env)), `\n${JSON.stringify({ approval: idOf(payload), at: new Date().toISOString(), ...said })}\n`, { mode: 0o600 });
}

/** Whether a person approved exactly this, on this Miadi. */
export function wasApproved(payload: string, env: Env = process.env): boolean {
  const file = listOf(ownDir(env));
  const at = lstatSync(file, { throwIfNoEntry: false });
  if (!at?.isFile()) return false;
  const id = idOf(payload);
  return readFileSync(file, "utf8").split("\n").some((line) => {
    if (!line.includes(id)) return false;
    try {
      return (JSON.parse(line) as { approval?: string }).approval === id;
    } catch {
      return false;
    }
  });
}
