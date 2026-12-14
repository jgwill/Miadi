/**
 * The factory runner's delivery receipts (jgwill/Miadi#911, read here for #909 and #921).
 *
 * `@miadi/factory-runner` appends one line to `<factory>/delivered.jsonl` for every
 * brief it hands to a seat: the connector record it carried, the tmux session it
 * went to, the pane, and the Claude Code session id the runner saw take the line
 * (from Claude's own session registry and transcript, deliver.js `submitLine`).
 * That line is the binding between an approved run and the agent that runs it.
 * The connector only reads it: a receipt never dispatches, steers or closes.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { factoryDir } from "./queue-state.js";

export interface FactoryReceipt {
  /** The runner's dedupe key for the delivered block. */
  key: string;
  /** When the runner recorded the delivery. */
  at: string;
  /** The connector record the brief carried, e.g. run_request:<uuid>. */
  record: string;
  /** The tmux session the brief went to (without the runner's `new:` prefix). */
  tmux_session: string;
  /** Whether the runner opened that session for this brief. */
  created: boolean;
  /** tmux pane id the line was typed into, e.g. %140. */
  pane_id?: string;
  /** Claude Code session id the runner saw take the line. */
  session_id?: string;
  /** The local account whose tmux server holds the session, when it is not the runner's own (jgwill/Miadi#1282). */
  account?: string;
  provider?: string;
  launcher?: string;
  /** The brief file the line pointed the seat at. */
  brief?: string;
  /** What the launch asked of the model (jgwill/Miadi#943). */
  model?: FactoryModelReceipt;
}

export interface FactoryModelReceipt {
  requested: string | null;
  source: string | null;
  /** The flag on the launch line. Which model answered is in the session's transcript, not here. */
  flag: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** The runner's ledger file: MIADI_FACTORY_LEDGER, else `<factory>/delivered.jsonl`, as the runner resolves it. */
export function factoryLedgerPath(dir: string = factoryDir(), env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_FACTORY_LEDGER || join(dir, "delivered.jsonl");
}

/** Every delivery the runner recorded as sent, oldest first. Unreadable or malformed lines are skipped, never guessed. */
export function readFactoryReceipts(file: string): FactoryReceipt[] {
  if (!existsSync(file)) return [];
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return [];
  }
  const out: FactoryReceipt[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let r: Record<string, unknown>;
    try {
      r = JSON.parse(line);
    } catch {
      continue;
    }
    const record = str(r.record);
    const to = str(r.to)?.replace(/^new:/, "");
    if (r.sent !== true || !record || !to) continue;
    const sessionId = str(r.session_id);
    out.push({
      key: str(r.key) ?? "",
      at: str(r.at) ?? "",
      record,
      tmux_session: to,
      created: r.created === true,
      ...(str(r.pane) ? { pane_id: str(r.pane) } : {}),
      ...(sessionId && UUID.test(sessionId) ? { session_id: sessionId } : {}),
      ...(str(r.account) ? { account: str(r.account) } : {}),
      ...(str(r.provider) ? { provider: str(r.provider) } : {}),
      ...(str(r.launcher) ? { launcher: str(r.launcher) } : {}),
      ...(str(r.brief) ? { brief: str(r.brief) } : {}),
      ...(r.model && typeof r.model === "object" ? { model: r.model as FactoryModelReceipt } : {}),
    });
  }
  return out;
}

/** The receipts for one connector record, newest first. */
export function receiptsForRecord(receipts: FactoryReceipt[], recordId: string): FactoryReceipt[] {
  return receipts.filter((r) => r.record === recordId).sort((a, b) => b.at.localeCompare(a.at));
}

/** The distinct records delivered to one Claude Code session id. */
export function recordsForSession(receipts: FactoryReceipt[], sessionId: string): string[] {
  return [...new Set(receipts.filter((r) => r.session_id === sessionId).map((r) => r.record))];
}
