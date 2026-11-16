// The events a sender kept because its webhook did not take them, sent again.
//
// A mentor seat (`claude/miadi-mentorship`) writes every event to its `events.jsonl` whether or not the
// webhook answered. Sending the whole file again is safe: the receiver answers `duplicate` for what it
// already holds, by the event's `source` and `id`.

import { readFileSync } from "node:fs";

import { postCloudEvent, type CloudEvent, type PostOptions } from "./cloudevent";

export function readKeptEvents(file: string): CloudEvent[] {
  const events: CloudEvent[] = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      const e = JSON.parse(line) as CloudEvent;
      if (e && e.specversion === "1.0" && typeof e.id === "string" && typeof e.type === "string") events.push(e);
    } catch {
      // a line that is not JSON is not an event; it is skipped
    }
  }
  return events;
}

export type ResendReport = { accepted: number; duplicate: number; refused: Array<{ id: string; reason: string }>; unreached: Array<{ id: string; reason: string }> };

export async function resendEvents(url: string, events: CloudEvent[], opts: PostOptions = {}): Promise<ResendReport> {
  const report: ResendReport = { accepted: 0, duplicate: 0, refused: [], unreached: [] };
  for (const event of events) {
    const d = await postCloudEvent(url, event, opts);
    if (d.sent) {
      if (d.state === "duplicate") report.duplicate += 1;
      else report.accepted += 1;
    } else if (d.status !== undefined && d.status < 500) report.refused.push({ id: event.id, reason: d.reason });
    else report.unreached.push({ id: event.id, reason: d.reason });
  }
  return report;
}
