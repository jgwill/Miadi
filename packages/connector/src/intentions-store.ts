/**
 * Every intention as one coaia-narrative store, so the chart pages people browse can read them
 * (step 4 of intention:71d4f20b-7c50-4eba-bcd3-5eb50c1cc1c3, jgwill/Miadi rispecs/factory-charts/).
 *
 * Each intention's chart is written as `read_intention` builds it: its records with the steward on the
 * chart entity, the live Mission on `mission` and the ended ones on `missionHistory` (stc contract
 * version 2). The file sits beside the ledger, readable by the service's own account only (0600), and
 * is rewritten only when what it would hold changes. Asterion reads it as one project registered
 * `--private`, so its rows are shown to signed-in writers only (FD2's answer: the write tier that reads
 * intentions here). Nothing reads it back into the connector: the ledger stays the record.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { chartWithMissions, isIntention, missionRecordOf, missionsOf } from "./intentions.js";
import { current, type ConnectorRecord } from "./records.js";
import type { Ledger } from "./store.js";

/** The file's name beside the ledger. */
export const INTENTIONS_STORE_FILE = "intentions.coaia-narrative.jsonl";

/** Where the store is written: MIADI_INTENTIONS_STORE when set ("off" writes none), else beside the ledger. */
export function intentionsStorePath(ledgerPath: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const set = env.MIADI_INTENTIONS_STORE?.trim();
  if (set === "off") return null;
  return set || join(dirname(ledgerPath), INTENTIONS_STORE_FILE);
}

/** Every current intention's chart, oldest intention first, as JSONL. Empty when there is none. */
export function intentionsStore(folded: ConnectorRecord[]): string {
  const lines: string[] = [];
  const intentions = folded.filter(isIntention).sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const r of intentions) {
    const missions = missionsOf(r.id, folded).map((m) => missionRecordOf(m, folded));
    for (const record of chartWithMissions(r.body, missions)) lines.push(JSON.stringify(record));
  }
  return lines.length ? `${lines.join("\n")}\n` : "";
}

/** Write the store when it differs from the file. Atomic: a reader never sees half a file. */
export function writeIntentionsStore(path: string, folded: ConnectorRecord[]): "written" | "unchanged" {
  const text = intentionsStore(folded);
  if (existsSync(path) && readFileSync(path, "utf8") === text) return "unchanged";
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, text, { mode: 0o600 });
  renameSync(tmp, path);
  return "written";
}

/** Keep the store current: once shortly after the start, then every minute. A failed pass is logged and retried. */
export function startIntentionsStore(ledger: Ledger<ConnectorRecord>, path: string | null, log: (event: Record<string, unknown>) => void): void {
  if (!path) return;
  const pass = () => {
    try {
      const outcome = writeIntentionsStore(path, current(ledger.all()));
      if (outcome === "written") log({ path, outcome });
    } catch (error) {
      log({ path, error: error instanceof Error ? error.message : String(error) });
    }
  };
  setTimeout(pass, 10_000).unref();
  setInterval(pass, 60_000).unref();
}
