/**
 * A person's own circle carries that person's name, and the person is the one place the name is
 * kept. The wheel wrote the circle's name and intention from it when the circle opened
 * (`personCircleName`, `personCircleIntention`, jgwill/medicine-wheel#189), so both are read again
 * from the person's name today. A name or an intention someone wrote for the circle stays as written.
 *
 * Whether the wheel wrote them is read from the circle itself: the intention is the wheel's sentence
 * around one name. So a circle left with a former name, however long ago and by whichever door the
 * person was renamed, is recognised without knowing that former name (jgwill/Miadi#1502).
 *
 * The ceremony opened in the circle keeps the intention said when it opened: it is a record of that
 * moment.
 *
 * Run:
 *   node --experimental-strip-types --test lib/person-circle-rename.test.ts
 */

import { personCircleIntention, personCircleName } from "@medicine-wheel/community-identity";

export type OwnCircleRename = { name?: string; intention?: string };
type OwnCircle = { name: string; intention: string; person_id?: string; person_role?: string };

const SLOT = "\u0000";
const [BEFORE_NAME, BETWEEN_NAMES] = personCircleIntention({ name: SLOT }).split(SLOT) as [string, string, string];

/** The name the wheel put in this intention, or null when someone wrote the intention. */
export function nameTheWheelWrote(intention: string): string | null {
  if (!intention.startsWith(BEFORE_NAME)) return null;
  const rest = intention.slice(BEFORE_NAME.length);
  for (let at = rest.indexOf(BETWEEN_NAMES); at > 0; at = rest.indexOf(BETWEEN_NAMES, at + 1)) {
    const name = rest.slice(0, at);
    if (personCircleIntention({ name }) === intention) return name;
  }
  return null;
}

/**
 * What a person's own circle needs to carry the name the person has now, or null when it needs
 * nothing. `former` is the name just replaced, when a rename is what asks: it recognises a circle
 * whose intention someone rewrote and whose name is still the wheel's.
 */
export function ownCirclePatch(circle: OwnCircle, now: string, former?: string): OwnCircleRename | null {
  const name = now.trim();
  if (!name) return null;
  const written = nameTheWheelWrote(circle.intention);
  const patch: OwnCircleRename = {};
  if ([written, former?.trim()].some((n) => n && circle.name === personCircleName({ name: n })) && circle.name !== personCircleName({ name })) patch.name = personCircleName({ name });
  if (written !== null && written !== name) patch.intention = personCircleIntention({ name });
  return patch.name !== undefined || patch.intention !== undefined ? patch : null;
}

/** A circle as it reads today: a person's own circle under the person's name now, any other as the wheel holds it. */
export function circleNamedNow<T extends OwnCircle>(circle: T, person: { id: string; name: string } | null | undefined): T {
  // A person the wheel could not name is listed under their id: that is not a name to give the circle.
  if (circle.person_role !== "main" || !person || circle.person_id !== person.id || person.name === person.id) return circle;
  return { ...circle, ...ownCirclePatch(circle, person.name) };
}
