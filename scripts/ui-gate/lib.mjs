// The UI gate's judgement, without I/O, so it is tested directly (ui-gate.test.mjs).
// Ref: jgwill/Miadi#868. The signature it holds is skills/miadi-ui-signature/SKILL.md.

import { createHash } from "node:crypto"

/** A file the gate judges: a component or a stylesheet, never a test, a build or a dependency. */
export function isUiPath(path) {
  if (!/\.(tsx|jsx|css)$/.test(path)) return false
  return !/(^|\/)(node_modules|\.next[^/]*|dist|build|tests?|__tests__)\//.test(path) && !/\.(test|spec)\.[jt]sx?$/.test(path)
}

/** The colours the signature names (skills/miadi-ui-signature/SKILL.md, "Ground and colour"). */
export const SIGNATURE_COLORS = new Set(
  ["#151515", "#1c1c1c", "#242424", "#171717", "#141414", "#202020", "#404040", "#383838", "#2a2a2a", "#232323",
    "#f9f9f9", "#e4e4e4", "#d0d0d0", "#c8c8c8", "#c4c4c4", "#8a8a8a", "#6f6f6f", "#959595", "#5f5f5f",
    "#d4a843", "#e8c471", "#f0e2c0", "#ffd700", "#dc2626", "#6b7a99", "#f7f5f0", "#ff7b72", "#9faec9",
    "#6cc28a", "#0891b2", "#fff", "#ffffff", "#000", "#000000"].map((c) => c.toLowerCase())
)

/** Added lines of a unified diff, with their line number in the new file. */
export function addedLines(diff) {
  const out = []
  let line = 0
  for (const raw of diff.split("\n")) {
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw)
    if (hunk) { line = Number(hunk[1]); continue }
    if (raw.startsWith("+++") || raw.startsWith("---")) continue
    if (raw.startsWith("+")) { out.push({ line, text: raw.slice(1) }); line += 1 }
    else if (raw.startsWith(" ")) line += 1
  }
  return out
}

const EMOJI = /\p{Extended_Pictographic}/u
const lineOf = (text, index) => text.slice(0, index).split("\n").length

/** The controls in a file: every <button>…</button> and every element with role="button". */
export function controlsOf(text) {
  const controls = []
  const open = /<(button)\b|<([a-zA-Z][\w.]*)\b(?=[^>]*\brole=["']button["'])/g
  let m
  while ((m = open.exec(text))) {
    const tag = m[1] || m[2]
    const tagEnd = findTagEnd(text, m.index)
    if (tagEnd < 0) continue
    const attrs = text.slice(m.index, tagEnd + 1)
    const selfClosing = /\/\s*>$/.test(attrs)
    const close = selfClosing ? tagEnd : text.indexOf(`</${tag}>`, tagEnd)
    const inner = selfClosing || close < 0 ? "" : text.slice(tagEnd + 1, close)
    controls.push({ tag, line: lineOf(text, m.index), attrs, inner })
  }
  return controls
}

/** The index of the `>` that ends the tag opening at `start`, skipping `{…}` and quoted values. */
function findTagEnd(text, start) {
  let depth = 0
  let quote = null
  for (let i = start + 1; i < text.length; i += 1) {
    const c = text[i]
    if (quote) { if (c === quote) quote = null; continue }
    if (depth === 0 && (c === '"' || c === "'")) { quote = c; continue }
    if (c === "{") depth += 1
    else if (c === "}") depth -= 1
    else if (c === ">" && depth === 0) return i
  }
  return -1
}

/**
 * Visible words of a control's content: bare text, string literals, and an expression that renders
 * no JSX (`{label}`, `{count(s)}`), which shows as `{expression}`. Tags are removed first.
 */
export function wordsOf(inner) {
  const exprs = [...inner.matchAll(/\{([^{}]*)\}/g)].map((x) => x[1]).filter((e) => !/</.test(e) && /[A-Za-z_]/.test(e) && !/^\s*\/\*/.test(e))
  const noTags = inner.replace(/<[^>]*>/g, " ")
  const literals = [...noTags.matchAll(/["'`]([^"'`]*)["'`]/g)].map((x) => x[1]).join(" ")
  const bare = noTags.replace(/\{[^{}]*\}/g, " ")
  const shown = exprs.filter((e) => !/["'`]/.test(e)).map((e) => `{${e.trim()}}`).join(" ")
  return `${bare} ${literals} ${shown}`.replace(/\s+/g, " ").trim()
}

/**
 * The static findings on the lines a change added. `fail` breaks the gate; `warn` is reported.
 * A control counts when its opening line is an added line.
 */
export function staticFindings(path, text, added) {
  const lines = new Set(added.map((a) => a.line))
  const findings = []
  if (/\.(tsx|jsx)$/.test(path)) {
    for (const c of controlsOf(text)) {
      if (!lines.has(c.line)) continue
      const hasIcon = /<[A-Z][\w.]*\b/.test(c.inner) || /\bicon=\{/.test(c.attrs)
      const words = wordsOf(c.inner)
      const labelled = /\baria-label=/.test(c.attrs)
      if (!hasIcon && /[A-Za-z]{2,}/.test(words)) findings.push({ level: "fail", code: "text_only_control", path, line: c.line, detail: `a ${c.tag} whose content is words with no icon: "${words.slice(0, 60)}"` })
      if (hasIcon && !/[A-Za-z]{2,}/.test(words) && !labelled) findings.push({ level: "fail", code: "unlabelled_icon_control", path, line: c.line, detail: `an icon-only ${c.tag} with no aria-label` })
      if (EMOJI.test(c.inner)) findings.push({ level: "fail", code: "emoji_control", path, line: c.line, detail: `an emoji inside a ${c.tag}` })
    }
  }
  for (const a of added) {
    for (const hex of a.text.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) {
      const base = hex.length === 9 ? hex.slice(0, 7) : hex
      if (!SIGNATURE_COLORS.has(base.toLowerCase()) && /["'`(:\s]#/.test(a.text)) findings.push({ level: "warn", code: "off_signature_color", path, line: a.line, detail: `${hex} is not a colour of the signature` })
    }
  }
  return findings
}

/** The three literal questions Jev answers on a file's added JSX. */
export function gateQuestions() {
  const noul = (instructions, yes, no) => ({ type: "noul", instructions, criteria: { true: yes, false: no } })
  return {
    state_as_words: noul(
      "In `added_jsx`, is a state of something (running, not running, live, failed, draft, waiting, refused, completed) shown to the person as words alone, with no icon component and no coloured dot element next to those words?",
      "At least one state is shown as words alone.",
      "Every state shown has an icon or a dot beside it, or no state is shown."
    ),
    act_without_plan: noul(
      "In `added_jsx`, does a single press of a control start, send, resume, delete or publish something, without the person first being shown what will happen?",
      "One press starts, sends, resumes, deletes or publishes with nothing shown first.",
      "Each such act shows what will happen before it runs, or there is no such act."
    ),
    action_without_icon: noul(
      "In `added_jsx`, is there a control a person presses (a button, or an element with onClick) whose visible content is words with no icon component inside it?",
      "At least one pressed control shows words with no icon.",
      "Every pressed control carries an icon, or there is none."
    ),
  }
}

/** The state Jev reads for one file. */
export function gateState({ mission, path, added }) {
  const jsx = added.map((a) => `${a.line}: ${a.text}`).join("\n")
  return {
    mission: mission || "a change to a Miadi interface",
    path,
    signature: "Every action is an icon button with a label; every state is a glyph or a coloured dot; a consequential act unfolds its plan before it runs.",
    added_jsx: jsx.length > 24000 ? `${jsx.slice(0, 24000)}\n… (cut at 24000 characters)` : jsx,
  }
}

/**
 * Jev's answers as findings. Uncalibrated (Episode 564: `act_at` is null until rulings set it), so an
 * answer at 0.4 or more is a `look` the critic must answer, and fails only at or above `failAt` once
 * rulings have set one in policy.json.
 */
export function judgeAnswers(answers, { failAt = null } = {}) {
  const out = []
  for (const [id, a] of Object.entries(answers ?? {})) {
    const p = typeof a?.noul === "number" ? a.noul : null
    if (p === null) continue
    if (failAt !== null && p >= failAt) out.push({ level: "fail", code: `jev_${id}`, p })
    else if (p >= 0.4) out.push({ level: "look", code: `jev_${id}`, p })
  }
  return out
}

/** The critic's report (miadi-ui-critic) as the gate reads it: written after the last edit, no `breaks` left. */
export function criticFindings(report, newestEdit) {
  if (!report) return [{ level: "fail", code: "no_critic", detail: "no critic report (--critic <file>): send the shots and the signature to .claude/agents/miadi-ui-critic.md and save its answer" }]
  if (report.mtimeMs <= newestEdit) return [{ level: "fail", code: "stale_critic", detail: "the critic report is older than the last UI edit: run the critic again on new shots" }]
  const breaks = report.text.split("\n").filter((l) => /\*\*severity\*\*:\s*`?breaks`?/i.test(l) || /severity:\s*`?breaks`?/i.test(l))
  return breaks.length ? [{ level: "fail", code: "critic_breaks", detail: `${breaks.length} finding(s) the critic rated breaks: fix them and run it again` }] : []
}

/** The content the stamp vouches for: the paths and their bytes, in order. */
export function contentHash(files) {
  const h = createHash("sha256")
  for (const f of [...files].sort((a, b) => a.path.localeCompare(b.path))) h.update(`${f.path}\0${f.text ?? ""}\0`)
  return h.digest("hex").slice(0, 20)
}

/** Shots newer than the newest UI file: the change was looked at after it was made. */
export function freshShots(shots, newestEdit) {
  return shots.filter((s) => /\.png$/i.test(s.path) && s.mtimeMs > newestEdit)
}
