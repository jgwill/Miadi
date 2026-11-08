/**
 * Everything the browser prints passes through here first.
 *
 * Chronicle files, titles, file names, attention questions, ceremony
 * intentions and server messages are written by many agents and people, so
 * none of it is trusted to reach a terminal as it is: an escape sequence in a
 * file planted its own hyperlink, hid text, or rewrote a line in 0.3.0
 * (jgwill/Miadi#706 security review, F2). This module removes terminal control
 * sequences and controls, expands tabs (a terminal moves to the next stop, a
 * width measure counts nothing), and decides which URLs may become links.
 */

import { osc8 } from "@miadi/inquiry-weave"

export const TAB_WIDTH = 4

// ESC sequences: CSI (incl. SGR), OSC (to BEL or ST), DCS/SOS/PM/APC (to ST), and two-byte ESC forms.
const ESCAPE_SEQUENCE =
  /\u001b\[[0-?]*[ -/]*[@-~]|\u001b\][\s\S]*?(?:\u0007|\u001b\\|$)|\u001b[PX^_][\s\S]*?(?:\u001b\\|$)|\u001b[ -/]*[0-~]/g
// What is left: C0 except tab and newline, DEL, C1 (incl. 8-bit CSI/OSC), and bidi overrides and isolates.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g
const BIDI = /[‪-‮⁦-⁩]/g

/** Text as a terminal may print it: no control sequence, no control, no bidi override, tabs expanded. */
export function clean(text: string, tabWidth = TAB_WIDTH): string {
  const stripped = text.replace(ESCAPE_SEQUENCE, "").replace(/\r/g, "").replace(BIDI, "")
  return expandTabs(stripped, tabWidth).replace(CONTROL, "�")
}

/** One line of text for a single-line slot: newlines become spaces. */
export function cleanLine(text: string): string {
  return clean(text).replace(/\n+/g, " ")
}

/** Tabs to spaces, up to the next stop, line by line. */
export function expandTabs(text: string, tabWidth = TAB_WIDTH): string {
  if (!text.includes("\t")) return text
  return text
    .split("\n")
    .map((line) => {
      let out = ""
      for (const char of line) {
        if (char === "\t") out += " ".repeat(tabWidth - (out.length % tabWidth))
        else out += char
      }
      return out
    })
    .join("\n")
}

/** A URL that may be printed as a link and handed to an opener: http(s) or file, no control, no space. */
export function isSafeUrl(url: string): boolean {
  if (/[\u0000- \u007f-\u009f]/.test(url)) return false
  return /^(https?|file):\/\//i.test(url)
}

/** A clickable link where the URL is safe; otherwise the clean label alone. */
export function link(url: string, label: string = url): string {
  const shown = cleanLine(label)
  return isSafeUrl(url) ? osc8(url, shown) : shown
}
