import type { ConnectorRecord } from "../records.js";
import { agentInFullOf, type ServedBy } from "../record-shares.js";

/** Processing approval never grants other readers access to drafts or completion text. */
export function readingOwner(record: ConnectorRecord, records: ConnectorRecord[]): string | undefined {
  if (record.body.reading || record.body.reading_import) return record.actor.person_id;
  if (record.kind === "session_completion_proposal") {
    const parent = records.find(r => r.kind === "run_request" && (r.body.reading || r.body.reading_import) && (r.id === record.body.mission || record.refs.includes(r.id)));
    return parent?.actor.person_id;
  }
  return undefined;
}
/** The source's owner, the factory's operators, and the owner's agent with full reach (H3 of jgwill/Miadi#1203). */
export function canReadReading(record: ConnectorRecord, records: ConnectorRecord[], viewer: { id: string; api_tier?: string | null; serves?: readonly ServedBy[] }): boolean {
  const owner = readingOwner(record, records);
  return !owner || viewer.api_tier === "write" || owner === viewer.id || agentInFullOf(viewer.serves, owner);
}
