/**
 * Whether a request comes from Miadi's own connector (`@miadi/connector`).
 *
 * WHY THIS EXISTS. A Research Participant seat's token is a Miadi credential
 * (jgwill/Miadi#976). Used directly against Miadi it must open nothing beyond
 * `GET /api/identity/me`, and used through the connector it must read what the
 * connector lets it read there. The connector proves it is the caller with a
 * key both services hold, `MIADI_CONNECTOR_KEY`, sent as `x-miadi-connector-key`.
 * RFC 8707 calls this audience: the credential is good at the resource it was
 * issued for, and only there.
 *
 * FAIL CLOSED. Without a key of at least 32 characters in the environment no
 * request is attested, so a seat reaches only `GET /api/identity/me`.
 */

import { timingSafeEqual } from "node:crypto";

export const CONNECTOR_KEY_HEADER = "x-miadi-connector-key";
const MIN_KEY_LENGTH = 32;

/** The key this host shares with its connector, or null when none long enough is configured. */
export function connectorKey(): string | null {
  const key = process.env.MIADI_CONNECTOR_KEY?.trim();
  return key && key.length >= MIN_KEY_LENGTH ? key : null;
}

/** True when the request carries this host's connector key. */
export function connectorAttested(request: Request): boolean {
  const key = connectorKey();
  if (!key) return false;
  const given = request.headers.get(CONNECTOR_KEY_HEADER)?.trim();
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}
