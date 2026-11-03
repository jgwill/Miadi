/** Shared, read-only factory queue evidence for every request-state surface. */
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ConnectorRecord } from "./records.js";

export function factoryDir(env: NodeJS.ProcessEnv = process.env): string {
  // The factory's data folder, beside the connector's own /srv/miadi/connector: never a home directory (jgwill/Miadi#911).
  return env.MIADI_FACTORY_DIR || "/srv/miadi/factory";
}

export function runBriefFile(record: { id: string }): string {
  return `connector-${record.id.replace(/[^\w-]/g, "-")}.md`;
}

/** Evidence only: never creates a queue, dispatches work, or changes a request. */
export function readQueueState(record: ConnectorRecord, dir: string = factoryDir()) {
  const file = runBriefFile(record);
  const queue = join(dir, "queue");
  if (existsSync(join(queue, file))) return { state: "queued", file };
  if (existsSync(join(queue, "delivered", file))) return { state: "delivered", file };
  if (existsSync(join(queue, "cancelled", file))) return { state: "cancelled", file };
  if (existsSync(join(queue, "stale", file))) return { state: "stale", file, note: "Its seat did not take it in time; the intake moved it aside." };
  return { state: record.approval_state === "approved" ? "missing" : "not_queued", file };
}
