/**
 * What an episode room shows, and what it does not.
 *
 * A ceremony's notes (circle, intention, participants) under `ceremonies/` and
 * capture bundles (recordings) under `captures/` are not part of the room. The
 * room's file listing leaves them out, its reader refuses them to anyone who
 * cannot write there, and `/v` does not serve them to a visitor
 * (jgwill/Miadi#712, jgwill/Miadi#680). Two kinds of file under `captures/` are
 * not recordings and are in the room: a notebook's media (`captures/notebook-<id>/`)
 * and a screenwalk's record (`captures/screenwalk-<id>/screenwalk.json`).
 *
 * The rule itself lives in @miadi/episode-vessel, so the terminal browser
 * (@miadi/chronicle-tui) keeps the same room (jgwill/Miadi#706).
 */

export { isOutsideTheRoom } from "@miadi/episode-vessel"

/**
 * True for a drawing's marks, `diagrams/<name>.<kind>.marks.json`: a person's words on
 * the drawing and the seat's answers. Read by the people the episode's conversation opens
 * to (lib/private-exchange.ts, jgwill/Miadi#1367, #1427).
 */
export function isExchangeFile(relativePath: string): boolean {
  return /\.marks\.json$/i.test(relativePath)
}
