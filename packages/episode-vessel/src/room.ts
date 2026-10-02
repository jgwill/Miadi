/**
 * What an episode room shows, and what it does not (jgwill/Miadi#712,
 * jgwill/Miadi#680), stated once for every surface that opens a vessel: the
 * web room, its file routes, `/v`, and the terminal browser.
 *
 * A ceremony's notes (circle, intention, participants) under `ceremonies/` and
 * capture bundles (recordings) under `captures/` are not part of the room. A
 * listing leaves them out, and a reader who cannot write there is refused them.
 */

export const OUTSIDE_THE_ROOM: readonly string[] = ["captures/", "ceremonies/"]

/** True for a path, relative to the episode folder, that the room does not show. */
export function isOutsideTheRoom(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\.\//, "")
  return OUTSIDE_THE_ROOM.some((prefix) => normalized.startsWith(prefix))
}
