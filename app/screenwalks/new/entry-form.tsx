"use client"

// The human side of the registry's entry door (Guillaume's brief of 2026-11-22 evening, D8): a person holding
// screenwalk_steward enters a registration through this form, and the form sends it to the same create operation an
// agent calls, POST /api/screenwalks/registrations, so the page and the API share one validation and one store. Check
// sends it with dry_run and shows every refused field by its path, or the brief it would read back. Register opens
// only for the entry that passed its check as it stands (the confirm sends what was checked), unfolds what will be
// written, and says afterwards whether it reached the chronicle. jgwill/Miadi#1016.
//
// The same form corrects a walk already registered (Guillaume's brief of 2026-11-26): the check answers "amend" for a
// registered id, with the parts that differ and the revision it would write; the person says why; the confirm sends
// the revision checked, and the answer shows the new revision and its commit, as a registration does. jgwill/Miadi#1102.
import { useState, type ReactNode } from "react"
import { ArrowUpRight, ChevronRight, CircleCheck, ClipboardList, FileDiff, FilePen, FilePlus2, FlaskConical, FolderOpen, GitCommitHorizontal, Info, ListChecks, LoaderCircle, RotateCcw, ToggleLeft, ToggleRight, TriangleAlert, UserRound, X } from "lucide-react"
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
  minHeight: 38,
  padding: "8px 10px",
  textTransform: "none" as const,
  width: "100%",
}
const bad = { ...field, borderColor: SOUTH_INK }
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
const UNFOLD = { border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 8, marginTop: 4, padding: "12px 14px" } as const
const GRID = { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))" } as const
const MONO = { fontFamily: FONT_MONO, fontSize: 13, overflowWrap: "anywhere" as const }
const LINK = { alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" } as const

type Problem = { path: string; problem: string }
type Change = { part: string; added: string[]; removed: string[]; changed: string[]; labels?: Record<string, string> }

/** What a correction does inside one part, in the words the record page uses: "removes continues the shoot of …". */
const changeWords = (c: Change) => {
  const say = (ids: string[]) => ids.map((id) => (c.labels?.[id] ? `“${c.labels[id]}” (${id})` : id)).join(", ")
  return [c.removed.length ? `removes ${say(c.removed)}` : "", c.added.length ? `adds ${say(c.added)}` : "", c.changed.length ? `changes ${say(c.changed)}` : ""].filter(Boolean).join("; ") || "replaced as given"
}

/** An episode folder named by its address when it has a number: miadi-chronicle://257. */
const episodeAddress = (folder: string) => {
  const n = /-episode-0*(\d+)-/.exec(folder)?.[1]
  return n ? `miadi-chronicle://${n}` : folder
}
type Answer = { status: number; body: Record<string, unknown> }
type Landing = { state?: string; sha?: string; observed?: string }

/** The form's own fields, by the entry path the door names them with. */
const LABELS: Record<string, string> = {
  screenwalk: "Screenwalk id",
  episode: "Kept by episode",
  "video.url": "Video's watch page",
  "video.uploaded_title": "Title it was uploaded with",
  "video.duration": "Length",
  "video.published_at": "Published",
  "video.captions": "Captions on YouTube",
  proposal: "Safe title, title or description",
  "proposal.safe_title": "Safe title",
  "proposal.title": "Proposed title for YouTube (100 characters at most)",
  "proposal.creative_title": "Creative title, kept as written",
  "proposal.description": "Description",
  basis: "Why this registration",
  note: "Why this amendment",
}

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

/** One fact of the plan: an icon, then the fact. */
function PlanLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5, minWidth: 0 }}>
      <span style={{ display: "inline-flex", flex: "0 0 auto", marginTop: 2 }}>{icon}</span>
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{children}</span>
    </span>
  )
}

const SKELETON = `{
  "knowledge": { "segments": [], "sources": [], "questions": [], "observations": [], "prompts": [] },
  "purposes": [],
  "notices": [],
  "topics": []
}`

async function send(entry: Record<string, unknown>, dryRun: boolean, extra: Record<string, unknown> = {}): Promise<Answer> {
  const res = await fetch("/api/screenwalks/registrations", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...entry, ...extra, ...(dryRun ? { dry_run: true } : {}) }),
  }).catch(() => null)
  if (!res) return { status: 0, body: { message: "The registry did not answer. Try again." } }
  return { status: res.status, body: ((await res.json().catch(() => ({}))) as Record<string, unknown>) ?? {} }
}

const EMPTY = { screenwalk: "", episode: "", url: "", uploaded_title: "", duration: "", published_at: "", captions: "none", safe_title: "", title: "", creative_title: "", description: "", basis: "" }

/** A walk opened for correction: its record as an entry, at the revision it was read. */
export type AmendTarget = { id: string; reference: string; revision: number; entry: string }

/** Enter one registration, or correct one: the core fields, the rest as JSON, or the whole entry as JSON. */
export function EntryForm({ episode, landing, amend = null }: { episode: string; landing: "push" | "commit" | "off"; amend?: AmendTarget | null }) {
  const [whole, setWhole] = useState(!!amend)
  const [v, setV] = useState({ ...EMPTY, episode })
  const [rest, setRest] = useState(SKELETON)
  const [json, setJson] = useState(amend?.entry ?? "")
  const [note, setNote] = useState("")
  // The walk the door answered "amend" for, in the whole-entry form: the form is in amendment mode only while the
  // entry names that walk, so switching forms or changing the id leaves it.
  const [amendFor, setAmendFor] = useState<string | null>(amend?.id ?? null)
  const [test, setTest] = useState(false)
  const [busy, setBusy] = useState<"check" | "register" | null>(null)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [passed, setPassed] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  // What the check said this entry is: a new registration, or an amendment from a revision.
  const [checked, setChecked] = useState<{ mode: "create" | "amend"; revision?: number } | null>(null)
  // Any edit clears the last answer: a check speaks for the entry as it stood when checked, no longer.
  const edited = () => {
    setAnswer(null)
    setPassed(null)
    setChecked(null)
    setConfirming(false)
  }
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => {
    setV({ ...v, [k]: e.target.value })
    edited()
  }

  /** The entry the form holds, or the reason it cannot be read. */
  function build(): { entry: Record<string, unknown> } | { error: string } {
    if (whole) {
      try {
        const parsed = JSON.parse(json)
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { error: "The entry does not read as JSON: it is not one JSON object." }
        return { entry: parsed }
      } catch (e) {
        return { error: `The entry does not read as JSON: ${(e as Error).message}` }
      }
    }
    let more: Record<string, unknown> = {}
    if (rest.trim()) {
      try {
        more = JSON.parse(rest)
        if (!more || typeof more !== "object" || Array.isArray(more)) return { error: "The rest of the record does not read as JSON: it is not one JSON object." }
      } catch (e) {
        return { error: `The rest of the record does not read as JSON: ${(e as Error).message}` }
      }
    }
    const opt = (s: string) => (s.trim() ? s.trim() : undefined)
    const video = Object.fromEntries(Object.entries({ url: opt(v.url), uploaded_title: opt(v.uploaded_title), duration: opt(v.duration), published_at: opt(v.published_at), captions: v.captions }).filter(([, x]) => x !== undefined))
    const proposal = Object.fromEntries(Object.entries({ safe_title: opt(v.safe_title), title: opt(v.title), creative_title: opt(v.creative_title), description: opt(v.description) }).filter(([, x]) => x !== undefined))
    return { entry: { ...more, screenwalk: v.screenwalk.trim(), episode: v.episode.trim(), video, proposal, ...(opt(v.basis) ? { basis: opt(v.basis) } : {}), ...(test ? { test: true } : {}) } }
  }
  const built = build()
  const builtId = "entry" in built && typeof built.entry.screenwalk === "string" ? built.entry.screenwalk.trim().toLowerCase().replace(/^miadi-screenwalk:(\/\/)?/, "").replace(/^screenwalk-/, "") : ""
  const amendMode = whole && builtId !== "" && builtId === amendFor
  const why = amendMode && note.trim() ? { note: note.trim() } : {}
  const current = "entry" in built ? JSON.stringify({ ...built.entry, ...why }) : null
  const checkedAsItStands = passed !== null && passed === current

  async function run(kind: "check" | "register") {
    if (!("entry" in built)) return
    setBusy(kind)
    const amendWrite = kind === "register" && checked?.mode === "amend"
    const a = await send(built.entry, kind === "check", { ...why, ...(amendWrite ? { expected_revision: checked.revision } : {}) })
    setBusy(null)
    setAnswer(a)
    if (a.body.mode === "amend" && whole && typeof a.body.id === "string") setAmendFor(a.body.id)
    // An amendment replaces parts whole, so it is written from the record's whole entry, never from the field form,
    // whose empty skeleton would replace the record's parts with nothing.
    const ok = kind === "check" && a.status === 200 && a.body.dry_run === true && (whole || a.body.mode !== "amend")
    setPassed(ok ? current : null)
    // The write keeps what the check said, so the answer and the buttons still name a correction as one.
    if (kind === "check") setChecked(ok ? (a.body.mode === "amend" ? { mode: "amend", revision: Number(a.body.revision_from) } : { mode: "create" }) : null)
    if (kind === "register") setConfirming(false)
  }
  function again() {
    // A correction opened from a record's page names that record in the page's heading: another entry starts afresh.
    if (amend) {
      window.location.assign("/screenwalks/new")
      return
    }
    setV({ ...EMPTY, episode })
    setRest(SKELETON)
    setJson("")
    setNote("")
    setAmendFor(null)
    setTest(false)
    setAnswer(null)
    setPassed(null)
    setChecked(null)
    setConfirming(false)
  }

  const problems = (answer?.body.problems as Problem[] | undefined) ?? []
  const refused = new Set(problems.map((p) => p.path))
  const amended = answer?.status === 200 && answer.body.amended === true
  const done = answer?.status === 201 || amended
  const created = done
  const asAmend = checked?.mode === "amend"
  const parts = (answer?.body.parts as string[] | undefined) ?? []
  const unchanged = (answer?.body.unchanged as string[] | undefined) ?? []
  const ignored = (answer?.body.ignored as string[] | undefined) ?? []
  const notes = (answer?.body.notes as string[] | undefined) ?? []
  const changes = (answer?.body.changes as Change[] | undefined) ?? []
  const landingLine = (
    <PlanLine icon={landing === "push" ? <GitCommitHorizontal aria-hidden size={16} strokeWidth={1.9} style={{ color: PALETTE.textDim }} /> : <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ color: SOUTH_INK }} />}>
      {landing === "push" ? "It is committed and pushed to the chronicle." : landing === "commit" ? "It is committed to the chronicle, not pushed: this server commits only, so the chronicle elsewhere does not see it yet." : "It is written here and not committed: this server does not land registry writes, so the chronicle does not hold it."}
    </PlanLine>
  )
  const previewed = answer?.status === 200 && answer.body.dry_run === true && (whole || answer.body.mode !== "amend")
  const existing = answer?.status === 409 && answer.body.error === "duplicate" ? (answer.body.existing as Record<string, string> | undefined) : undefined
  const landed = answer?.body.landing as Landing | undefined
  const planned = "entry" in built ? built.entry : null
  // The id as the door reads it: lower case, without a miadi-screenwalk: or screenwalk- prefix.
  const planId = typeof planned?.screenwalk === "string" && planned.screenwalk.trim() ? planned.screenwalk.trim().toLowerCase().replace(/^miadi-screenwalk:(\/\/)?/, "").replace(/^screenwalk-/, "") : null
  const planTest = planned?.test === true
  const planEpisode = typeof planned?.episode === "string" && planned.episode.trim() ? planned.episode.trim() : null
  const id = (answer?.body.id as string | undefined) ?? planId ?? ""
  const invalid = (path: string) => refused.has(path) || [...refused].some((p) => p.startsWith(`${path}.`))
  const fieldFor = (path: string) => (invalid(path) ? bad : field)

  return (
    <div className="screenwalk-entry" style={{ display: "grid", gap: 14, minWidth: 0 }}>
      <style>{`.screenwalk-entry ::placeholder { color: ${PALETTE.faint}; font-style: italic; opacity: 1; } details[open] > summary.entry-summary > svg:first-child { transform: rotate(90deg); } summary.entry-summary::-webkit-details-marker { display: none; }`}</style>
      {amend ? null : (
      <button
        type="button"
        role="switch"
        aria-checked={whole}
        className="miadi-press"
        onClick={() => {
          setWhole(!whole)
          edited()
        }}
        style={{ ...button(false), justifySelf: "start" }}
      >
        {whole ? <ToggleRight aria-hidden size={18} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.accent }} /> : <ToggleLeft aria-hidden size={18} strokeWidth={1.9} style={ICON} />}
        Paste the whole entry as JSON
      </button>
      )}
      {whole ? (
        <Field label="The whole entry, as an agent sends it" wide>
          <textarea
            value={json}
            onChange={(e) => {
              setJson(e.target.value)
              edited()
            }}
            rows={18}
            spellCheck={false}
            aria-invalid={problems.length > 0}
            placeholder='e.g. { "screenwalk": "2611221227", "episode": "miadi-chronicle://257", "video": { "url": "…" }, "proposal": { … }, … }'
            style={{ ...(problems.length ? bad : field), fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5 }}
          />
        </Field>
      ) : (
        <>
          <div style={GRID}>
            <Field label={LABELS.screenwalk}>
              <input value={v.screenwalk} onChange={set("screenwalk")} aria-invalid={invalid("screenwalk") || !!existing} placeholder="e.g. 2611221227" style={{ ...(existing ? bad : fieldFor("screenwalk")), fontFamily: FONT_MONO }} />
            </Field>
            <Field label={LABELS.episode}>
              <input value={v.episode} onChange={set("episode")} aria-invalid={invalid("episode")} style={{ ...fieldFor("episode"), fontFamily: FONT_MONO }} />
            </Field>
            <Field label={LABELS["video.url"]} wide>
              <input value={v.url} onChange={set("url")} aria-invalid={invalid("video.url")} placeholder="e.g. https://www.youtube.com/watch?v=…" style={{ ...fieldFor("video.url"), fontFamily: FONT_MONO }} />
            </Field>
            <Field label={LABELS["video.uploaded_title"]}>
              <input value={v.uploaded_title} onChange={set("uploaded_title")} aria-invalid={invalid("video.uploaded_title")} placeholder="e.g. screenwalk-2611221227" style={{ ...fieldFor("video.uploaded_title"), fontFamily: FONT_MONO }} />
            </Field>
            <Field label={LABELS["video.duration"]}>
              <input value={v.duration} onChange={set("duration")} aria-invalid={invalid("video.duration")} placeholder="e.g. 17:12" style={{ ...fieldFor("video.duration"), fontFamily: FONT_MONO }} />
            </Field>
            <Field label={LABELS["video.published_at"]}>
              <input value={v.published_at} onChange={set("published_at")} aria-invalid={invalid("video.published_at")} placeholder="e.g. 2026-11-22" style={{ ...fieldFor("video.published_at"), fontFamily: FONT_MONO }} />
            </Field>
            <Field label={LABELS["video.captions"]}>
              <select value={v.captions} onChange={set("captions")} style={fieldFor("video.captions")}>
                {["none", "automatic", "provided"].map((c) => (
                  <option key={c} value={c} style={{ background: PALETTE.panel }}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={LABELS["proposal.safe_title"]} wide>
              <input value={v.safe_title} onChange={set("safe_title")} aria-invalid={invalid("proposal")} placeholder="e.g. screenwalk-2611221227-WordsOfTheWalk" style={{ ...fieldFor("proposal"), fontFamily: FONT_MONO }} />
            </Field>
            <Field label={LABELS["proposal.title"]} wide>
              <input value={v.title} onChange={set("title")} aria-invalid={invalid("proposal")} placeholder="e.g. screenwalk-2611221227 | Words of the Walk" style={fieldFor("proposal")} />
            </Field>
            <Field label={`${LABELS["proposal.creative_title"]}, any length, when it is not the YouTube title`} wide>
              <input value={v.creative_title} onChange={set("creative_title")} style={field} />
            </Field>
            <Field label={LABELS["proposal.description"]} wide>
              <textarea value={v.description} onChange={set("description")} aria-invalid={invalid("proposal")} rows={6} style={{ ...fieldFor("proposal"), lineHeight: 1.5 }} />
            </Field>
            <Field label={`${LABELS.basis}: where its data comes from`} wide>
              <textarea value={v.basis} onChange={set("basis")} rows={3} style={{ ...fieldFor("basis"), lineHeight: 1.5 }} />
            </Field>
          </div>
          <Field label="The rest of the record, as JSON: knowledge, purposes, notices, relations, names, topics, coverage, resupply, stages, editing" wide>
            <textarea
              value={rest}
              onChange={(e) => {
                setRest(e.target.value)
                edited()
              }}
              rows={10}
              spellCheck={false}
              aria-invalid={[...refused].some((p) => !(p in LABELS) && !p.startsWith("video") && !p.startsWith("proposal"))}
              style={{ ...field, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5 }}
            />
          </Field>
        </>
      )}
      {amendMode ? null : whole ? (
        <p style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 8, margin: 0, minHeight: 34 }}>
          <FlaskConical aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {planTest ? "The entry says it is a test record (\"test\": true)." : "To make it a test record, give it \"test\": true."}
        </p>
      ) : (
      <label style={{ alignItems: "center", color: PALETTE.text, cursor: "pointer", display: "flex", fontSize: 14, gap: 8, minHeight: 34 }}>
        <input
          type="checkbox"
          checked={test}
          onChange={(e) => {
            setTest(e.target.checked)
            edited()
          }}
          style={{ accentColor: PALETTE.accent, height: 18, width: 18 }}
        />
        <FlaskConical aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
        A test record: shown as one, and the only kind the door removes
      </label>
      )}
      {amendMode && (
        <Field label={`${LABELS.note}: kept with the revision it writes`} wide>
          <textarea
            value={note}
            onChange={(e) => {
              setNote(e.target.value)
              edited()
            }}
            rows={3}
            aria-invalid={invalid("note")}
            placeholder="What the record said that was wrong, and where the right statement lives now"
            style={{ ...fieldFor("note"), lineHeight: 1.5 }}
          />
        </Field>
      )}
      {"error" in built && (!whole || json.trim()) ? <Warning>{built.error}</Warning> : null}
      <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" className="miadi-press" disabled={!!busy || !current || created} onClick={() => run("check")} style={busy || !current || created ? off : button(false)}>
          {busy === "check" ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <ListChecks aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          Check, writing nothing
        </button>
        <button type="button" className="miadi-press" aria-expanded={confirming} disabled={!!busy || created || !checkedAsItStands} onClick={() => setConfirming(!confirming)} style={busy || created || !checkedAsItStands ? off : button(false)}>
          {confirming ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ClipboardList aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          {confirming ? "Close the plan" : (checked ? checked.mode === "amend" : !!amend) ? "Amend…" : "Register…"}
        </button>
        {!checkedAsItStands && !created && <span style={{ alignItems: "center", color: PALETTE.faint, display: "inline-flex", fontSize: 13, minHeight: 40 }}>Writing opens once the entry, as it stands, passes its check.</span>}
      </span>
      {confirming && !created && checkedAsItStands && asAmend && (
        <div style={UNFOLD}>
          {changes.map((c) => (
            <PlanLine key={c.part} icon={<FileDiff aria-hidden size={16} strokeWidth={1.9} style={{ color: PALETTE.textDim }} />}>
              <span style={{ ...MONO, color: PALETTE.text }}>{c.part}</span>: {changeWords(c)}.
            </PlanLine>
          ))}
          <PlanLine icon={<FolderOpen aria-hidden size={16} strokeWidth={1.9} style={{ color: PALETTE.textDim }} />}>
            It writes revision {String(answer?.body.revision ?? (checked?.revision ?? 0) + 1)} of <span style={MONO}>{String(answer?.body.reference ?? planId)}</span>, kept by <span style={MONO}>{episodeAddress(String(answer?.body.episode ?? planEpisode))}</span>, replacing {parts.length === 1 ? "that part" : "those parts"} whole. {unchanged.length ? "The parts that read the same, and every part not given, stay as they stand." : "Every part not given stays as it stands."}
          </PlanLine>
          {landingLine}
          <PlanLine icon={<UserRound aria-hidden size={16} strokeWidth={1.9} style={{ color: PALETTE.textDim }} />}>The amendment is logged on the record under your name, with your note. What a person did on the record is kept as it stands.</PlanLine>
          <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className="miadi-press" disabled={!!busy} onClick={() => run("register")} style={busy ? off : button(true)}>
              {busy === "register" ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <FilePen aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Amend
            </button>
          </span>
        </div>
      )}
      {confirming && !created && checkedAsItStands && !asAmend && (
        <div style={UNFOLD}>
          <PlanLine icon={<FolderOpen aria-hidden size={16} strokeWidth={1.9} style={{ color: PALETTE.textDim }} />}>
            It writes <span style={MONO}>captures/screenwalk-{planId}/registration.json</span> in the episode <span style={MONO}>{planEpisode}</span>.
          </PlanLine>
          {landingLine}
          <PlanLine icon={<UserRound aria-hidden size={16} strokeWidth={1.9} style={{ color: PALETTE.textDim }} />}>It is registered under your name, and its names wait for a person&apos;s review on its page.</PlanLine>
          {planTest && <PlanLine icon={<FlaskConical aria-hidden size={16} strokeWidth={1.9} style={{ color: PALETTE.textDim }} />}>It is a test record, which the door removes when the test is done.</PlanLine>}
          <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className="miadi-press" disabled={!!busy} onClick={() => run("register")} style={busy ? off : button(true)}>
              {busy === "register" ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <FilePlus2 aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Register
            </button>
          </span>
        </div>
      )}
      {answer && (
        <div aria-live="polite" style={{ border: `1px solid ${problems.length || existing || answer.status >= 400 || (created && landed?.state !== "landed") ? SOUTH_INK : PALETTE.border}`, borderRadius: 10, display: "grid", gap: 8, padding: "12px 14px" }}>
          {created && (
            <>
              <p style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
                <CircleCheck aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 2 }} />
                <span style={{ minWidth: 0 }}>
                  {amended ? (
                    <>
                      Amended <span style={MONO}>{String(answer.body.reference)}</span>: revision {String(answer.body.revision)}, replacing <span style={MONO}>{parts.join(", ")}</span>.
                    </>
                  ) : (
                    <>
                      Registered <span style={MONO}>{String(answer.body.reference)}</span>, revision {String(answer.body.revision)}.
                    </>
                  )}
                </span>
              </p>
              {landed?.state === "landed" ? (
                <p style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
                  <GitCommitHorizontal aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                  <span>
                    Committed and pushed to the chronicle{landed.sha ? <>, commit <span style={MONO}>{landed.sha}</span></> : ""}.
                  </span>
                </p>
              ) : (
                <Warning>
                  {landed?.state === "committed"
                    ? `Committed${landed.sha ? ` (${landed.sha})` : ""}, not pushed.`
                    : /MIADI_SCREENWALK_LANDING=off/.test(landed?.observed ?? "")
                      ? "Written, not in the chronicle: this server does not land registry writes."
                      : "Written, not yet in the chronicle: the commit or the push did not go through. The record is kept; its landing is owed."}
                  {landed?.observed && !/MIADI_SCREENWALK_LANDING=off/.test(landed.observed) ? <span style={{ ...MONO, color: PALETTE.faint, display: "block", fontSize: 12 }}>{landed.observed}</span> : null}
                </Warning>
              )}
              <span style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                <a href={`/screenwalks/${encodeURIComponent(id)}`} className="miadi-press" style={LINK}>
                  Its page
                  <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                </a>
                <a href={`/api/screenwalks/registrations/${encodeURIComponent(id)}?format=brief`} target="_blank" rel="noreferrer" className="miadi-press" style={LINK}>
                  Its brief, to read it back, in a new tab
                  <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                </a>
                <button type="button" className="miadi-press" onClick={again} style={button(false)}>
                  <RotateCcw aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                  Enter another
                </button>
              </span>
            </>
          )}
          {previewed && (
            <>
              <p style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
                {answer.body.mode === "amend" ? <FileDiff aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 2 }} /> : <FilePlus2 aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 2 }} />}
                <span style={{ minWidth: 0 }}>
                  {answer.body.mode === "amend" ? (
                    <>
                      This is an amendment. <span style={MONO}>{String(answer.body.reference)}</span> is registered, at revision {String(answer.body.revision_from)}; it would become revision {String(answer.body.revision)}: {changes.map((c) => `${c.part} ${changeWords(c)}`).join("; ")}. Nothing was written.
                    </>
                  ) : (
                    <>
                      This is a new registration: <span style={MONO}>{String(answer.body.reference)}</span> would be written in <span style={MONO}>{planEpisode}</span>. Nothing was written.
                    </>
                  )}
                </span>
              </p>
              {ignored.length > 0 && (
                <p style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
                  <Info aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                  <span style={{ minWidth: 0 }}>
                    <span style={MONO}>{ignored.join(", ")}</span> belong{ignored.length === 1 ? "s" : ""} to a new registration; a correction leaves {ignored.length === 1 ? "it" : "them"} as registered.
                  </span>
                </p>
              )}
              <details>
                <summary className="miadi-press entry-summary" style={{ alignItems: "center", color: PALETTE.accent, cursor: "pointer", display: "flex", fontSize: 14, gap: 6, listStyle: "none", minHeight: 34 }}>
                  <ChevronRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                  The brief it would read back
                </summary>
                <pre style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.5, margin: "6px 0 0", maxHeight: 360, overflow: "auto", whiteSpace: "pre-wrap" }}>{String(answer.body.brief ?? "")}</pre>
              </details>
            </>
          )}
          {existing && (
            <>
              <Warning>
                Screenwalk <span style={MONO}>{planId}</span> is already registered, at revision {String(existing.revision)}, in <span style={MONO}>{existing.episode}</span>. Nothing was written.
              </Warning>
              <a href={existing.page_url} className="miadi-press" style={LINK}>
                Open <span style={MONO}>{existing.reference}</span>
                <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              </a>
            </>
          )}
          {(previewed || created) &&
            notes.map((n) => (
              <p key={n} style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
                <Info aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{n}</span>
              </p>
            ))}
          {!whole && answer.body.mode === "amend" && (
            <>
              <Warning>
                Screenwalk <span style={MONO}>{planId}</span> is registered, at revision {String((answer.body.existing as Record<string, unknown> | undefined)?.revision ?? answer.body.revision_from ?? "")}. An amendment replaces parts whole, so it starts from the record&apos;s whole entry, not from these fields. Nothing was written.
              </Warning>
              <a href={`/screenwalks/new?amend=${encodeURIComponent(planId ?? "")}`} className="miadi-press" style={LINK}>
                Amend <span style={MONO}>miadi-screenwalk:{planId}</span> from its record
                <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              </a>
            </>
          )}
          {!created && !previewed && !existing && (whole || answer.body.mode !== "amend") && <Warning>{String(answer.body.message ?? `Refused (HTTP ${answer.status}).`)}</Warning>}
          {problems.length > 0 && (whole || answer.body.mode !== "amend") && (
            <ul style={{ display: "grid", gap: 4, listStyle: "none", margin: 0, padding: 0 }}>
              {problems.map((p, i) => (
                <li key={i} style={{ color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                  {LABELS[p.path] && !whole ? <span style={{ color: PALETTE.text }}>{LABELS[p.path]} </span> : null}
                  <span style={{ color: PALETTE.text, fontFamily: FONT_MONO, fontSize: 12 }}>{LABELS[p.path] && !whole ? `(${p.path})` : p.path}</span>
                  {!LABELS[p.path] && !whole && !p.path.startsWith("video") ? <span style={{ color: PALETTE.faint }}> in the rest of the record</span> : null} {p.problem}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
