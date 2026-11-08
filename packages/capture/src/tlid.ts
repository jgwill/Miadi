/**
 * TLID — the take's name is the local instant it began, `YYMMDDHHMMSS`.
 *
 * This rule existed three times in gmtermux (`web/pixel/recorder.js`,
 * `web/ritual/recorder.js`, `web/pixel/routes/import.js`) and the copies had
 * already begun to drift. This is the one implementation.
 *
 * LOCAL time, deliberately: the name is what the human who pressed record
 * would call that moment on that device. Cross-device correlation (the Forest
 * principle) matches takes of one instant by this prefix plus the device
 * identity carried in provenance — never by merging audio.
 */

/** Exactly a TLID: twelve digits, `YYMMDDHHMMSS`. */
export const TLID_RE = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/

/** The TLID of an instant, in that instant's local time. */
export function tlidOf(instant: Date): string {
  const yy = String(instant.getFullYear()).slice(-2)
  const mm = String(instant.getMonth() + 1).padStart(2, "0")
  const dd = String(instant.getDate()).padStart(2, "0")
  const hh = String(instant.getHours()).padStart(2, "0")
  const min = String(instant.getMinutes()).padStart(2, "0")
  const ss = String(instant.getSeconds()).padStart(2, "0")
  return `${yy}${mm}${dd}${hh}${min}${ss}`
}

/** `<tlid>.<ext>` — the take filename for an instant. `ext` without the dot. */
export function takeFilename(instant: Date, ext: string): string {
  return `${tlidOf(instant)}.${ext.replace(/^\./, "")}`
}

/**
 * The TLID a filename carries, or null. Matches a 12-digit prefix on the
 * basename — the same scrape the Forest conductor performs on remote
 * filenames, so both sides of a correlation read the same key.
 */
export function tlidFromFilename(filename: string): string | null {
  const base = filename.split("/").pop() ?? filename
  const match = /^(\d{12})/.exec(base)
  return match ? match[1] : null
}

/**
 * The local instant a TLID names, or null when the digits do not form a real
 * date. Century 2000 — the corpus began in 2025.
 */
export function dateOfTlid(tlid: string): Date | null {
  const match = TLID_RE.exec(tlid)
  if (!match) return null
  const [, yy, mm, dd, hh, min, ss] = match
  const date = new Date(
    2000 + Number(yy),
    Number(mm) - 1,
    Number(dd),
    Number(hh),
    Number(min),
    Number(ss),
  )
  // new Date() normalizes out-of-range parts (month 13 → next year); a TLID
  // that does not survive the round trip never named a real instant.
  return tlidOf(date) === tlid ? date : null
}
