/**
 * What an episode room shows, and what it does not.
 *
 * A ceremony's notes (circle, intention, participants) under `ceremonies/` and
 * capture bundles (recordings) under `captures/` are not part of the room. The
 * room's file listing leaves them out, its reader refuses them to anyone who
 * cannot write there, and `/v` does not serve them to a visitor
 * (jgwill/Miadi#712, jgwill/Miadi#680).
 */

const OUTSIDE_THE_ROOM = ["captures/", "ceremonies/"];

/** True for a path, relative to the episode folder, that the room does not show. */
export function isOutsideTheRoom(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\.\//, "");
  return OUTSIDE_THE_ROOM.some((prefix) => normalized.startsWith(prefix));
}
