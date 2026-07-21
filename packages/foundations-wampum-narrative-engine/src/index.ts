/**
 * @miadi/foundations-wampum-narrative-engine
 *
 * A travelling beacon for the Wampum Narrative Engine academic foundation.
 * Install it, and you can reach the grounded fields, their cited sources, the
 * NCP "second eye" finding, and the governance that binds any use — without
 * depending on the studio team. Upgraded as the foundation advances.
 *
 * @example
 *   import {
 *     listFields, getField, getSourcesFor, governanceNotice,
 *   } from "@miadi/foundations-wampum-narrative-engine";
 *
 *   for (const f of listFields()) console.log(f.discipline, "→", f.summary);
 *   const sources = getSourcesFor("material-rhetoric-and-nonlinear-hypertext");
 */

import { WAMPUM_FOUNDATION } from "./manifest.js";
import type {
  FoundationField,
  FoundationSource,
  GovernanceNotice,
  WampumFoundation,
} from "./types.js";

export type {
  FoundationField,
  FoundationSource,
  GovernanceNotice,
  WampumFoundation,
  VerificationStatus,
} from "./types.js";
export { WAMPUM_FOUNDATION } from "./manifest.js";

/** The whole beacon payload. */
export function foundation(): WampumFoundation {
  return WAMPUM_FOUNDATION;
}

/** The four grounded academic fields (MECE). */
export function listFields(): FoundationField[] {
  return WAMPUM_FOUNDATION.fields;
}

/** Look up one field by its id (kebab-case, matches the markdown stem). */
export function getField(id: string): FoundationField | undefined {
  return WAMPUM_FOUNDATION.fields.find((f) => f.id === id);
}

/** Every cited source in the provenance ledger. */
export function listSources(): FoundationSource[] {
  return WAMPUM_FOUNDATION.sources;
}

/** The sources that ground a given field id. */
export function getSourcesFor(fieldId: string): FoundationSource[] {
  const field = getField(fieldId);
  if (!field) return [];
  const byId = new Map(WAMPUM_FOUNDATION.sources.map((s) => [s.id, s]));
  return field.sourceIds
    .map((sid) => byId.get(sid))
    .filter((s): s is FoundationSource => Boolean(s));
}

/**
 * The load-bearing cultural-protocol notice. Any consumer that *presents* this
 * foundation must carry it. Calling this is the cheapest way to do the right
 * thing; ignoring it is the failure mode this beacon exists to prevent.
 */
export function governanceNotice(): GovernanceNotice {
  return WAMPUM_FOUNDATION.governance;
}

/** The one-sentence central finding (NCP's second eye). */
export function centralFinding(): string {
  return WAMPUM_FOUNDATION.centralFinding;
}

/**
 * Relative path (within this installed package) to a field's full markdown,
 * or `undefined` if the id is unknown. Consumers that want the prose resolve
 * this against their package root; the manifest itself stays fs-free.
 */
export function docPath(fieldId: string): string | undefined {
  return getField(fieldId)?.doc;
}
