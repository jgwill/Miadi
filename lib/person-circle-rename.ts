/**
 * What a rename does to a person's own circle. The wheel wrote its name and its
 * intention from the person's name when it was opened (`personCircleName`,
 * `personCircleIntention`, jgwill/medicine-wheel#189), so those follow the new
 * name. A name or an intention someone wrote for the circle stays as written.
 *
 * The ceremony opened in the circle keeps the intention said when it opened: it
 * is a record of that moment.
 *
 * Run:
 *   node --experimental-strip-types --test lib/person-circle-rename.test.ts
 */

import { personCircleIntention, personCircleName } from "@medicine-wheel/community-identity";

export type OwnCircleRename = { name?: string; intention?: string };

/** The circle patch a rename calls for, or null when the circle keeps what it holds. */
export function ownCirclePatchOnRename(circle: { name: string; intention: string }, before: string, after: string): OwnCircleRename | null {
  if (!before.trim() || !after.trim() || before.trim() === after.trim()) return null;
  const patch: OwnCircleRename = {};
  if (circle.name === personCircleName({ name: before })) patch.name = personCircleName({ name: after });
  if (circle.intention === personCircleIntention({ name: before })) patch.intention = personCircleIntention({ name: after });
  return patch.name !== undefined || patch.intention !== undefined ? patch : null;
}
