/** The words and figures a piece's card shows (jgwill/Miadi#1430). Dependency-free, so tests/pieces.test.mjs compiles it alone. */

/** `114.75` → `1:54`, as a browser's own player shows it; `3700` → `1:01:40`. */
export function clock(seconds: number): string {
  const all = Math.max(0, Math.floor(seconds))
  const h = Math.floor(all / 3600)
  const m = Math.floor((all % 3600) / 60)
  const s = String(all % 60).padStart(2, "0")
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`
}

/** `fr` → `French`. What is not a language code is shown as it is written. */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code
  } catch {
    return code
  }
}

export function countWords(kind: "film" | "music", count: number): string {
  if (kind === "film") return `${count} ${count === 1 ? "film" : "films"}`
  return `${count} ${count === 1 ? "piece" : "pieces"} of music`
}

/** Who made it and what it starts from, in one line. Empty when the record says neither. */
export function makerLine(piece: { madeBy?: string; startsFrom: { title?: string; by?: string }[] }): string {
  const sources = piece.startsFrom
    .filter((source) => source.title || source.by)
    .map((source) => (source.title ? `${source.title}${source.by ? ` by ${source.by}` : ""}` : `a piece by ${source.by}`))
  const from = sources.length ? `from ${sources.join(" and ")}` : ""
  if (piece.madeBy) return `Made by ${piece.madeBy}${from ? `, ${from}` : ""}`
  return from ? `Made ${from}` : ""
}
