"use client"

// The human side of the registry's entry door (Guillaume's brief of 2026-11-22 evening, D8): a person holding
// screenwalk_steward enters a registration through this form, and the form sends it to the same create operation an
// agent calls, POST /api/screenwalks/registrations, so the page and the API share one validation and one store. Check
// sends it with dry_run first and shows every refused field by its path, or the brief it would read back. Register
// unfolds what will be written before it runs. jgwill/Miadi#1016.
import { useState, type ReactNode } from "react"
import { ArrowUpRight, Check, FilePlus2, FlaskConical, ListChecks, LoaderCircle, ToggleLeft, ToggleRight, TriangleAlert, X } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
const field = {
  backgroundColor: "transparent",
  border: `1px solid ${PALETTE.muted2}`,
  borderRadius: 8,
  boxSizing: "border-box" as const,
  color: PALETTE.text,
  fontSize: 14,
  fontWeight: 400,
  letterSpacing: "normal",
  padding: "8px 10px",
  textTransform: "none" as const,
  width: "100%",
}
const button = (filled: boolean) => ({
  alignItems: "center",
  ...(filled ? { background: PALETTE.accent } : {}),
  border: `1px solid ${filled ? PALETTE.accent : PALETTE.border}`,
  borderRadius: 8,
  color: filled ? "#151515" : PALETTE.text,
  cursor: "pointer",
  display: "inline-flex",
  fontSize: 14,
  fontWeight: filled ? 650 : 500,
  gap: 6,
  minHeight: 40,
  outlineColor: PALETTE.accent,
  padding: "6px 12px",
})
const off = { ...button(false), borderColor: PALETTE.muted2, color: PALETTE.faint, cursor: "default" }
const LABEL = { color: PALETTE.faint, display: "grid", fontSize: 12, fontWeight: 700, gap: 4, letterSpacing: "0.04em", minWidth: 0, textTransform: "uppercase" as const }
const UNFOLD = { border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, marginTop: 10, padding: "12px 14px" } as const
const GRID = { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))" } as const

type Problem = { path: string; problem: string }
type Answer = { status: number; body: Record<string, unknown> }

function Warning({ children }: { children: ReactNode }) {
  return (
    <p role="alert" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
      <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 1 }} />
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{children}</span>
    </p>
  )
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label style={{ ...LABEL, ...(wide ? { gridColumn: "1 / -1" } : {}) }}>
      {label}
      {children}
    </label>
  )
}

const SKELETON = `{
  "knowledge": { "segments": [], "sources": [], "questions": [], "observations": [], "prompts": [] },
  "purposes": [],
  "notices": [],
  "topics": []
}`

async function send(entry: Record<string, unknown>, dryRun: boolean): Promise<Answer> {
  const res = await fetch("/api/screenwalks/registrations", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...entry, ...(dryRun ? { dry_run: true } : {}) }),
  }).catch(() => null)
  if (!res) return { status: 0, body: { message: "The registry did not answer. Try again." } }
  return { status: res.status, body: ((await res.json().catch(() => ({}))) as Record<string, unknown>) ?? {} }
}

/** Enter one registration: the core fields, the rest as JSON, or the whole entry as JSON. */
export function EntryForm({ episode }: { episode: string }) {
  const [whole, setWhole] = useState(false)
  const [v, setV] = useState({ screenwalk: "", episode, url: "", uploaded_title: "", duration: "", published_at: "", captions: "none", safe_title: "", title: "", description: "", basis: "" })
  const [rest, setRest] = useState(SKELETON)
  const [json, setJson] = useState("")
  const [test, setTest] = useState(false)
  const [busy, setBusy] = useState<"check" | "register" | null>(null)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })

  /** The entry the form holds, or null with the JSON problem said. */
  function entry(): Record<string, unknown> | null {
    setJsonError(null)
    if (whole) {
      try {
        const parsed = JSON.parse(json)
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("it is not one JSON object")
        return { ...parsed, ...(test ? { test: true } : {}) }
      } catch (e) {
        setJsonError(`The entry does not read as JSON: ${(e as Error).message}`)
        return null
      }
    }
    let more: Record<string, unknown> = {}
    if (rest.trim()) {
      try {
        more = JSON.parse(rest)
        if (!more || typeof more !== "object" || Array.isArray(more)) throw new Error("it is not one JSON object")
      } catch (e) {
        setJsonError(`The rest of the record does not read as JSON: ${(e as Error).message}`)
        return null
      }
    }
    const opt = (s: string) => (s.trim() ? s.trim() : undefined)
    const video = Object.fromEntries(Object.entries({ url: opt(v.url), uploaded_title: opt(v.uploaded_title), duration: opt(v.duration), published_at: opt(v.published_at), captions: v.captions }).filter(([, x]) => x !== undefined))
    const proposal = Object.fromEntries(Object.entries({ safe_title: opt(v.safe_title), title: opt(v.title), description: opt(v.description) }).filter(([, x]) => x !== undefined))
    return { ...more, screenwalk: v.screenwalk.trim(), episode: v.episode.trim(), video, proposal, ...(opt(v.basis) ? { basis: opt(v.basis) } : {}), ...(test ? { test: true } : {}) }
  }

  async function run(kind: "check" | "register") {
    const e = entry()
    if (!e) return
    setBusy(kind)
    const a = await send(e, kind === "check")
    setBusy(null)
    setAnswer(a)
    if (kind === "register") setConfirming(false)
  }

  const problems = (answer?.body.problems as Problem[] | undefined) ?? []
  const created = answer?.status === 201
  const previewed = answer?.status === 200 && answer.body.dry_run === true
  const existing = answer?.status === 409 ? (answer.body.existing as Record<string, string> | undefined) : undefined
  const id = (answer?.body.id as string | undefined) ?? v.screenwalk

  return (
    <div style={{ display: "grid", gap: 14, minWidth: 0 }}>
      <button
        type="button"
        role="switch"
        aria-checked={whole}
        className="miadi-press"
        onClick={() => setWhole(!whole)}
        style={{ ...button(false), justifySelf: "start" }}
      >
        {whole ? <ToggleRight aria-hidden size={18} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} /> : <ToggleLeft aria-hidden size={18} strokeWidth={1.9} style={ICON} />}
        Paste the whole entry as JSON
      </button>
      {whole ? (
        <Field label="The whole entry, as an agent sends it" wide>
          <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={18} spellCheck={false} placeholder='{ "screenwalk": "2611221227", "episode": "miadi-chronicle://257", "video": { "url": "…" }, "proposal": { … }, … }' style={{ ...field, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5 }} />
        </Field>
      ) : (
        <>
          <div style={GRID}>
            <Field label="Screenwalk id">
              <input value={v.screenwalk} onChange={set("screenwalk")} placeholder="2611221227" style={{ ...field, fontFamily: FONT_MONO }} />
            </Field>
            <Field label="Kept by episode">
              <input value={v.episode} onChange={set("episode")} style={{ ...field, fontFamily: FONT_MONO }} />
            </Field>
            <Field label="Video's watch page" wide>
              <input value={v.url} onChange={set("url")} placeholder="https://www.youtube.com/watch?v=…" style={{ ...field, fontFamily: FONT_MONO }} />
            </Field>
            <Field label="Title it was uploaded with">
              <input value={v.uploaded_title} onChange={set("uploaded_title")} placeholder="screenwalk-2611221227" style={{ ...field, fontFamily: FONT_MONO }} />
            </Field>
            <Field label="Length">
              <input value={v.duration} onChange={set("duration")} placeholder="17:12" style={{ ...field, fontFamily: FONT_MONO }} />
            </Field>
            <Field label="Published">
              <input value={v.published_at} onChange={set("published_at")} placeholder="2026-11-22" style={{ ...field, fontFamily: FONT_MONO }} />
            </Field>
            <Field label="Captions on YouTube">
              <select value={v.captions} onChange={set("captions")} style={field}>
                {["none", "automatic", "provided"].map((c) => (
                  <option key={c} value={c} style={{ background: PALETTE.panel }}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Safe title" wide>
              <input value={v.safe_title} onChange={set("safe_title")} placeholder="screenwalk-2611221227-WordsOfTheWalk" style={{ ...field, fontFamily: FONT_MONO }} />
            </Field>
            <Field label="Title" wide>
              <input value={v.title} onChange={set("title")} style={field} />
            </Field>
            <Field label="Description" wide>
              <textarea value={v.description} onChange={set("description")} rows={6} style={{ ...field, lineHeight: 1.5 }} />
            </Field>
            <Field label="Why this registration: where its data comes from" wide>
              <textarea value={v.basis} onChange={set("basis")} rows={3} style={{ ...field, lineHeight: 1.5 }} />
            </Field>
          </div>
          <Field label="The rest of the record, as JSON: knowledge, purposes, notices, relations, names, topics, coverage, resupply, stages, editing" wide>
            <textarea value={rest} onChange={(e) => setRest(e.target.value)} rows={10} spellCheck={false} style={{ ...field, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5 }} />
          </Field>
        </>
      )}
      <label style={{ alignItems: "center", color: PALETTE.text, cursor: "pointer", display: "flex", fontSize: 14, gap: 8, minHeight: 34 }}>
        <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} style={{ accentColor: PALETTE.accent, height: 18, width: 18 }} />
        <FlaskConical aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        A test record: shown as one, and the only kind the door removes
      </label>
      {jsonError && <Warning>{jsonError}</Warning>}
      <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" className="miadi-press" disabled={!!busy} onClick={() => run("check")} style={busy ? off : button(false)}>
          {busy === "check" ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <ListChecks aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          Check, writing nothing
        </button>
        <button type="button" className="miadi-press" aria-expanded={confirming} disabled={!!busy || created} onClick={() => setConfirming(!confirming)} style={busy || created ? off : button(false)}>
          {confirming ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <FilePlus2 aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          {confirming ? "Close the plan" : "Register…"}
        </button>
      </span>
      {confirming && !created && (
        <div style={UNFOLD}>
          <span style={{ color: PALETTE.text, fontSize: 14, lineHeight: 1.55 }}>
            Registering writes <span style={{ fontFamily: FONT_MONO, fontSize: 13 }}>captures/screenwalk-{(whole ? "<its id>" : v.screenwalk.trim()) || "<id>"}/registration.json</span> in{" "}
            <span style={{ fontFamily: FONT_MONO, fontSize: 13 }}>{whole ? "the episode it names" : v.episode.trim() || "<episode>"}</span>, under your name, and commits and pushes it to the chronicle. Its names then wait for a person&apos;s review on its page. An entry with any refused field writes nothing.
          </span>
          {test && <span style={{ color: PALETTE.textDim, fontSize: 13 }}>It is marked as a test record.</span>}
          <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className="miadi-press" disabled={!!busy} onClick={() => run("register")} style={busy ? off : button(true)}>
              {busy === "register" ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <FilePlus2 aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Register
            </button>
          </span>
        </div>
      )}
      {answer && (
        <div aria-live="polite" style={{ border: `1px solid ${problems.length || existing || answer.status >= 400 ? SOUTH_INK : PALETTE.border}`, borderRadius: 10, display: "grid", gap: 8, padding: "12px 14px" }}>
          {created && (
            <>
              <p style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
                <Check aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
                Registered: {String(answer.body.reference)}, revision {String(answer.body.revision)}, landing {String((answer.body.landing as { state?: string } | undefined)?.state ?? "unknown")}.
              </p>
              <span style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                <a href={`/screenwalks/${encodeURIComponent(id)}`} className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
                  <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                  Its page
                </a>
                <a href={`/api/screenwalks/registrations/${encodeURIComponent(id)}?format=brief`} target="_blank" rel="noreferrer" className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
                  <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                  Its brief, to read it back
                </a>
              </span>
            </>
          )}
          {previewed && (
            <>
              <p style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
                <Check aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
                The entry passes: {String(answer.body.reference)} would be written in {String(answer.body.episode)}. Nothing was written.
              </p>
              <details>
                <summary className="miadi-press" style={{ color: PALETTE.accent, cursor: "pointer", fontSize: 14, minHeight: 34 }}>
                  The brief it would read back
                </summary>
                <pre style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5, margin: "6px 0 0", maxHeight: 360, overflow: "auto", whiteSpace: "pre-wrap" }}>{String(answer.body.brief ?? "")}</pre>
              </details>
            </>
          )}
          {existing && (
            <Warning>
              {String(answer.body.message)}{" "}
              <a href={existing.page_url} className="miadi-press" style={{ color: PALETTE.accent, textDecoration: "none" }}>
                Open {existing.reference}
              </a>
            </Warning>
          )}
          {!created && !previewed && !existing && <Warning>{String(answer.body.message ?? `Refused (HTTP ${answer.status}).`)}</Warning>}
          {problems.length > 0 && (
            <ul style={{ display: "grid", gap: 4, listStyle: "none", margin: 0, padding: 0 }}>
              {problems.map((p, i) => (
                <li key={i} style={{ color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                  <span style={{ color: PALETTE.text, fontFamily: FONT_MONO, fontSize: 12 }}>{p.path}</span> {p.problem}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
