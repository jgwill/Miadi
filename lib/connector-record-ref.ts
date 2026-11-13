/**
 * A connector record's id as an address: `<kind>:<uuid>`, the id the Miadi Factory
 * connector mints (`newRecordId`) and an agent prints after it opens an inquiry, a
 * handoff or a request (`inquiry:f6938a49-d7d5-4d64-bd47-fd2004f38865`). The open
 * door sends it to My Research, which opens the thread holding it.
 *
 * Only the connector's own kinds with a whole UUID count, so `inquiry:` in a
 * sentence and `session:<uuid>` stay text.
 *
 * Ref: jgwill/Miadi#879
 */

import { RECORD_KINDS } from "@miadi/connector/records"

const RECORD_ID_RE = /^([a-z_]+):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const KINDS: ReadonlySet<string> = new Set(RECORD_KINDS)

/** The record id, lowercased, or null when `uri` is not a connector record id. */
export function parseConnectorRecordRef(uri: string): string | null {
  const m = RECORD_ID_RE.exec(uri.trim())
  if (!m) return null
  const kind = m[1].toLowerCase()
  return KINDS.has(kind) ? `${kind}:${m[2].toLowerCase()}` : null
}

/** Where a record opens: the Research page, told which record to open. */
export function connectorRecordRoute(id: string): string {
  return `/research?${new URLSearchParams({ ref: id }).toString()}`
}

/**
 * The Research page that can show the record. The connector keeps its ledger on one host; the
 * Miadi front of that host is `MIADI_PUBLIC_URL`. A front whose own ledger holds the record opens
 * it here. Any other front (eury, which the terminal there opens on) sends the reader to the
 * public front's Research page, where the record is.
 */
export function connectorRecordLocation(id: string, holds: (id: string) => boolean, publicUrl: string | undefined): string {
  const route = connectorRecordRoute(id)
  const front = publicUrl?.trim().replace(/\/+$/, "")
  return holds(id) || !front ? route : `${front}${route}`
}
