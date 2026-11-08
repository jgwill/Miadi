/* The text a steer types into a live pane, made safe without refusing it.
 *
 * React-free and fetch-free, like lib/tide-pane-identity.ts, so the rule is
 * asserted directly (tests/tide-steer-message.test.mjs).
 *
 * WHY THE TEXT IS CHANGED AND NOT REFUSED. A `\n` or `\r` typed into a terminal
 * is an Enter, so a message carrying one would run early and break the
 * `submit: false` promise. A TAB is a mode key in a Claude composer (shift+tab
 * cycles permission modes), and ESC and the other C0 controls reach a live
 * shell on seats that run with confirmation bypassed. The route used to answer
 * all of that with a 400, which is what an operator pasting a paragraph from a
 * phone got back. The safety property only needs those characters kept out of
 * the pane, so they are rewritten before the text is typed:
 *
 *   - a line break, with the spaces and tabs around it, becomes one space
 *   - any other TAB becomes one space
 *   - every other C0 control and DEL is dropped
 *   - the ends are trimmed
 *
 * A pasted paragraph therefore arrives as one line reading the same, and no
 * character that a terminal treats as a key survives.
 *
 * Ref: jgwill/Miadi#381
 */

const LINE_BREAK = /[ \t]*(?:\r\n|\r|\n)+[ \t]*/g
const TAB = /\t/g
// TAB, CR and LF are already gone by the time this runs; the range stays whole
// so a reorder of the steps above cannot reopen a hole.
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g

export function normalizeSteerMessage(raw: string): string {
  return raw
    .replace(LINE_BREAK, " ")
    .replace(TAB, " ")
    .replace(CONTROL_CHARS, "")
    .trim()
}
