// Where receptions are kept (jgwill/Miadi#1024): one private folder on the host.
//
//   records/<id>.json   one reception, as parseReception accepted it
//   events/<key>.json   the event a reception acted on, for the command it runs
//   ledger.jsonl        every step a reception took, and every event that met no reception
//
// A record is replaced whole (written beside, then renamed). The ledger is append-only.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { EVENT_KEY, type EventLike } from "./match";
import { parseReception, RECEPTION_ID, type Reception } from "./record";

export type LedgerLine = {
  at: string;
  reception?: string;
  event_key: string;
  event?: string;
  /** matched, written, command, offered, told, met, unmatched: what happened. `failed` and `gave_up` name the step in `of`. */
  step: string;
  of?: string;
  attempt?: number;
  detail?: Record<string, unknown>;
};

export function receptionsDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_RECEPTIONS_DIR || "/srv/miadi/factory/receptions";
}

export class ReceptionStore {
  private readonly records: string;
  private readonly events: string;
  readonly ledger: string;

  constructor(readonly dir: string) {
    this.records = join(dir, "records");
    this.events = join(dir, "events");
    this.ledger = join(dir, "ledger.jsonl");
    for (const d of [dir, this.records, this.events]) mkdirSync(d, { recursive: true, mode: 0o700 });
  }

  private write(file: string, value: unknown): void {
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
    renameSync(tmp, file);
  }

  /** Keeps a new reception. It throws when one of that id exists: a reception is revised by withdrawing it. */
  add(reception: Reception): void {
    const file = join(this.records, `${reception.id}.json`);
    if (existsSync(file)) throw new Error(`a reception named ${reception.id} exists`);
    this.write(file, reception);
  }

  save(reception: Reception): void {
    this.write(join(this.records, `${reception.id}.json`), reception);
  }

  get(id: string): Reception | null {
    if (!RECEPTION_ID.test(id)) return null;
    const file = join(this.records, `${id}.json`);
    if (!existsSync(file)) return null;
    try {
      const parsed = parseReception(JSON.parse(readFileSync(file, "utf8")));
      return "reception" in parsed ? parsed.reception : null;
    } catch {
      return null;
    }
  }

  list(): Reception[] {
    return readdirSync(this.records)
      .filter((name) => name.endsWith(".json") && !name.startsWith("."))
      .flatMap((name) => this.get(name.slice(0, -5)) ?? [])
      .sort((a, b) => a.prepared_at.localeCompare(b.prepared_at));
  }

  log(line: LedgerLine): void {
    appendFileSync(this.ledger, `${JSON.stringify(line)}\n`, { mode: 0o600 });
  }

  history(): LedgerLine[] {
    if (!existsSync(this.ledger)) return [];
    return readFileSync(this.ledger, "utf8")
      .split("\n")
      .flatMap((text) => {
        if (!text.trim()) return [];
        try {
          return [JSON.parse(text) as LedgerLine];
        } catch {
          return [];
        }
      });
  }

  /** Keeps the event a reception acts on, and answers its path. */
  keepEvent(event: EventLike): string {
    if (!EVENT_KEY.test(event.idempotency_key)) throw new Error("the event's key cannot name a file");
    const file = join(this.events, `${event.idempotency_key}.json`);
    if (!existsSync(file)) this.write(file, event);
    return file;
  }
}
