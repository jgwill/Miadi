import type { ConnectorRecord } from "../records.js";

/** Processing approval never grants other readers access to drafts or completion text. */
export function readingOwner(record: ConnectorRecord, records: ConnectorRecord[]): string | undefined {
  if (record.body.reading || record.body.reading_import) return record.actor.person_id;
  if (record.kind === "session_completion_proposal") {
    const parent = records.find(r => r.kind === "run_request" && (r.body.reading || r.body.reading_import) && (r.id === record.body.mission || record.refs.includes(r.id)));
    return parent?.actor.person_id;
  }
  return undefined;
}
export function canReadReading(record: ConnectorRecord, records: ConnectorRecord[], viewer: { id: string; api_tier?: string | null }): boolean {
  const owner = readingOwner(record, records);
  return !owner || viewer.api_tier === "write" || owner === viewer.id;
}
