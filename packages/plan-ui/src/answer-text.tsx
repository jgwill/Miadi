"use client"

import { Check, CircleDashed, CircleMinus } from "lucide-react"
import type { ChangeAnswer } from "@miadi/plan-insight/reading"
import { glyph } from "./pieces.js"
import { FONT_MONO, PALETTE } from "./tokens.js"

/** The line that is typed, letter for letter: the file by its name in mono, cut at its start with its folder in `title` and for a screen reader, and the person's own words in the brightest text. */
export function AnswerText({ text, path, words }: { text: string; path?: string; words?: string }) {
  const own = words?.replace(/\s+/g, " ").trim()
  const marks = [path, own].filter((m): m is string => Boolean(m) && text.includes(m as string))
  const parts = marks.reduce<string[]>((all, m) => all.flatMap((p) => { const at = marks.includes(p) ? -1 : p.indexOf(m); return at < 0 ? [p] : [p.slice(0, at), m, p.slice(at + m.length)] }), [text])
  return (
    <span data-answer-text style={{ color: PALETTE.textDim, overflowWrap: "anywhere" }}>
      {parts.map((p, i) => p === path ? <FileName key={i} path={p} /> : p === own ? <span key={i} style={{ color: PALETTE.text }}>{p}</span> : p)}
    </span>
  )
}

function FileName({ path }: { path: string }) {
  const cut = path.lastIndexOf("/") + 1
  return <span title={path} className="plan-ui-whole" style={{ fontFamily: FONT_MONO, fontSize: 12.5 }}><span className="plan-ui-unseen">{path.slice(0, cut)}</span><span aria-hidden>…/</span>{path.slice(cut)}</span>
}

/** What each code of a sent line named when it was sent. The next reading may use the code for something else. */
export function Decided({ changes, text }: { changes: ChangeAnswer[]; text: string }) {
  const named = changes.filter((c) => c.title && new RegExp(`\\b${c.code}\\b`).test(text))
  if (!named.length) return null
  return (
    <span style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 5 }}>
      {named.map((c) => (
        <span key={c.code} style={{ display: "flex", gap: 7, minWidth: 0 }}>
          <span role="img" aria-label={c.choice === "take" ? "Taken" : c.choice === "leave" ? "Left out" : "Not decided"} style={{ marginTop: 3 }}>{glyph(c.choice === "take" ? Check : c.choice === "leave" ? CircleMinus : CircleDashed, PALETTE.textDim, 14)}</span>
          <span style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12.5, lineHeight: "20px" }}>{c.code}</span>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{c.title}</span>
        </span>
      ))}
    </span>
  )
}

/** The file named in a line that was sent. */
export const readingIn = (text: string) => text.match(/\/\S+\/insight-[\w-]+\.md/)?.[0]
