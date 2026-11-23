"use client"

// What a person does with a screenwalk's proposed names, under the names themselves: approve them, approve them with
// changes, or reject them so they are proposed again; record themselves in audio or video about them; and, for a
// steward, propose them again. Each decision opens its plan first and runs on the confirm, as the signature asks of
// a consequential act. The doors: POST /api/screenwalks/registrations/<id> and …/<id>/testimony. jgwill/Miadi#1016.
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Check, CircleSlash, Copy, FileClock, Keyboard, LoaderCircle, Mic, PenLine, RotateCcw, Send, Square, Tag, Trash2, TriangleAlert, Upload, Video, X } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { useChronicleWords } from "./landing"

type Names = { safe_title?: string; title?: string; description?: string }
type Kept = { id: string; kind: "audio" | "video"; at: string }

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
const LIVE = "#6cc28a"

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
  padding: "6px 12px",
})

const UNFOLD = { border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, marginTop: 10, padding: "12px 14px" } as const
const LABEL = { color: PALETTE.faint, display: "grid", fontSize: 12, fontWeight: 700, gap: 4, letterSpacing: "0.04em", textTransform: "uppercase" as const }

function PlanLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5 }}>
      {icon}
      <span style={{ overflowWrap: "anywhere" }}>{children}</span>
    </li>
  )
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <p role="alert" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
      <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 1 }} />
      <span>{children}</span>
    </p>
  )
}

// The filled confirm carries #151515 text, and `.miadi-press:focus-visible` outlines in currentColor: the outline is set
// gold here, or a keyboard user cannot see the control that commits. Disabled, it is drawn in muted tokens, at full opacity.
function Confirm({ busy, disabled, icon, children, onClick }: { busy: boolean; disabled?: boolean; icon: ReactNode; children: ReactNode; onClick: () => void }) {
  const off = busy || !!disabled
  const look = off ? { ...button(false), borderColor: PALETTE.muted2, color: PALETTE.faint } : button(true)
  return (
    <button type="button" disabled={off} onClick={onClick} className="miadi-press" style={{ ...look, opacity: 1, outlineColor: PALETTE.accent }}>
      {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : icon}
      {children}
    </button>
  )
}

function CloseUnfold({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="miadi-press" aria-label={label} title={label} style={{ ...button(false), outlineColor: PALETTE.accent }}>
      <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
      Close
    </button>
  )
}

async function post(url: string, body: unknown): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch(url, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  const answer = (await res.json().catch(() => ({}))) as { message?: string; landing?: { state: string; observed?: string } }
  if (!res.ok) return { ok: false, message: answer.message ?? `Refused (HTTP ${res.status}).` }
  if (answer.landing?.state === "owed") return { ok: true, message: `Kept, but not yet landed in the chronicle: ${answer.landing.observed ?? "see the server log"}.` }
  return { ok: true }
}

type Act = "approve" | "changes" | "reject"

const ACTS: { act: Act; label: string; Icon: typeof Check }[] = [
  { act: "approve", label: "Approve", Icon: Check },
  { act: "changes", label: "Approve with changes", Icon: PenLine },
  { act: "reject", label: "Reject", Icon: CircleSlash },
]

/** Approve, approve with changes, or reject the open round. */
export function DecisionPanel({ id, revision, round, proposal, mine, unchecked = 0, transcript = false, test = false }: { id: string; revision: number; round: number; proposal: Names; mine: Kept[]; unchecked?: number; transcript?: boolean; test?: boolean }) {
  const chronicle = useChronicleWords()
  // Where approved names go: a walk's record in its episode; a test record of the entry door keeps them to itself.
  const written = test ? "A test record keeps them in this registration only: no screenwalk record is written to the episode." : "The safe title and title are written to its record in the episode."
  // What the names rest on, said in the plan of both approvals (critic U2): approving names checks nothing in the video.
  const evidence =
    unchecked > 0
      ? `${unchecked} ${unchecked === 1 ? "item" : "items"} the description draws on (timeframes, sources, questions) ${unchecked === 1 ? "is" : "are"} not checked by a person yet${transcript ? "" : ", and no transcript is stored"}. Approving the names checks none of them; "What the video holds" below is where they are checked.`
      : null
  const router = useRouter()
  const [open, setOpen] = useState<Act | null>(null)
  const [names, setNames] = useState<Names>(proposal)
  const [note, setNote] = useState("")
  const [attached, setAttached] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changed = (["safe_title", "title", "description"] as const).filter((f) => (names[f] ?? "").trim() !== (proposal[f] ?? "").trim() && (names[f] ?? "").trim() !== "")
  const emptied = (["safe_title", "title", "description"] as const).filter((f) => (proposal[f] ?? "").trim() !== "" && (names[f] ?? "").trim() === "")
  // A recording being made, or made and not yet kept or discarded, holds the confirm: deciding would throw it away.
  const [pending, setPending] = useState(false)
  // Approving is the act with no undo here: the person ticks that they read the names before the confirm opens.
  const [read, setRead] = useState(false)
  const ready = !pending && ((open === "approve" && read) || (open === "changes" && changed.length > 0 && read) || (open === "reject" && (note.trim() !== "" || attached.length > 0)))
  // What the confirm waits for, said beside it (Iggy's walk, finding 9).
  const waitsFor = pending
    ? null
    : open === "changes" && changed.length === 0
      ? "Change at least one field above to approve with changes."
      : (open === "approve" || open === "changes") && !read
        ? "Tick that you read the names to open the confirm."
        : open === "reject" && !ready
          ? "Write or record what to change to open the confirm."
          : null

  async function decide() {
    if (!open) return
    setBusy(true)
    setError(null)
    const changes = Object.fromEntries(changed.map((f) => [f, names[f]?.trim()]))
    const answer = await post(`/api/screenwalks/registrations/${encodeURIComponent(id)}`, {
      action: "decide",
      expected_revision: revision,
      decision: open === "approve" ? "approve" : open === "changes" ? "approve_with_changes" : "reject",
      ...(open === "changes" ? { changes } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(attached.length ? { testimonies: attached } : {}),
    }).catch((e: Error) => ({ ok: false, message: e.message }))
    setBusy(false)
    if (!answer.ok) return setError(answer.message ?? "Refused.")
    if (answer.message) setError(answer.message)
    setOpen(null)
    router.refresh()
  }

  const name = (f: keyof Names, label: string, rows?: number) => (
    <label style={LABEL}>
      {label}
      {rows ? (
        <textarea ref={(el) => { if (el && !el.dataset.opened) { el.scrollTop = 0; el.setSelectionRange(0, 0); el.dataset.opened = "1" } }} value={names[f] ?? ""} rows={rows} onChange={(e) => setNames({ ...names, [f]: e.target.value })} style={{ ...field, fontFamily: "inherit", resize: "vertical" }} />
      ) : (
        <input value={names[f] ?? ""} onChange={(e) => setNames({ ...names, [f]: e.target.value })} style={{ ...field, fontFamily: f === "safe_title" ? FONT_MONO : "inherit" }} />
      )}
    </label>
  )

  return (
    <div style={{ marginTop: 12 }}>
      <p style={{ color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, margin: "0 0 8px" }}>Each button first shows what it will do. Nothing is written until you confirm inside it.</p>
      <div role="group" aria-label="Decide on these names" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {ACTS.map(({ act, label, Icon }) => (
          <button
            key={act}
            type="button"
            className="miadi-press"
            aria-expanded={open === act}
            aria-label={open === act ? (pending ? `${label}: keep or discard your recording before closing` : `${label}: close`) : `${label}: see what it does first`}
            onClick={() => {
              // Closing would unmount the recorder and drop a take not kept: the warning below says what to do instead.
              if (open === act && pending) return
              setError(null)
              setRead(false)
              setOpen(open === act ? null : act)
            }}
            style={{ ...button(false), borderColor: open === act ? PALETTE.accent : PALETTE.border, justifyContent: "center", lineHeight: 1.25, textAlign: "center" }}
          >
            <Icon aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            {label}
          </button>
        ))}
      </div>

      {open && (
        <div style={UNFOLD}>
          <ul style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
            {open === "approve" && (
              <>
                <PlanLine icon={<Tag aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>Round {round}&apos;s names become this screenwalk&apos;s names, as proposed. {written}</PlanLine>
                <PlanLine icon={<FileClock aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>Your name and the time are kept with the decision, and the change is {chronicle.committed}.</PlanLine>
                <PlanLine icon={<TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />}>There is no undo on this page. To change approved names later, a steward proposes them again as a new round, which waits for a decision like this one.</PlanLine>
                {evidence && <PlanLine icon={<TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />}>{evidence}</PlanLine>}
              </>
            )}
            {open === "changes" && (
              <>
                <PlanLine icon={<Keyboard aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>
                  {changed.length ? `You change ${changed.map((f) => (f === "safe_title" ? "the safe title" : `the ${f}`)).join(" and ")}. Each change is recorded beside what was proposed.` : "Change at least one field below. Approve it as it is otherwise."}
                </PlanLine>
                {emptied.length > 0 && (
                  <PlanLine icon={<TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />}>
                    You emptied {emptied.map((f) => (f === "safe_title" ? "the safe title" : `the ${f}`)).join(" and ")}. An empty field keeps what was proposed; to drop a part, reject and say so.
                  </PlanLine>
                )}
                <PlanLine icon={<Tag aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>The names with your changes become this screenwalk&apos;s names. {written} The change is {chronicle.committed}.</PlanLine>
                {evidence && <PlanLine icon={<TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />}>{evidence}</PlanLine>}
              </>
            )}
            {open === "reject" && (
              <>
                <PlanLine icon={<CircleSlash aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 2 }} />}>Round {round} closes as rejected and stays in the history of this registration.</PlanLine>
                <PlanLine icon={<RotateCcw aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>The names go back to be proposed again, as round {round + 1} of the same registration. Your words or your recording tell the next proposal what to change.</PlanLine>
                <PlanLine icon={<FileClock aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>{test ? <>Round {round + 1} appears on this page. On the list this test record stays under &quot;Test records of the entry door, not walks&quot;, marked rejected.</> : <>Round {round + 1} appears on this page, and the list shows this registration under &quot;Rejected, waiting for a new proposal&quot; until it is proposed. Nobody is told automatically yet: the agent who proposes (Iggy) finds it in that list.</>}</PlanLine>
                {!ready && !pending && <PlanLine icon={<Keyboard aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>Write what to change below, or record it, and the confirm opens.</PlanLine>}
              </>
            )}
          </ul>

          {open === "changes" && (
            <div style={{ display: "grid", gap: 8 }}>
              {name("safe_title", "Safe title")}
              {name("title", "Title")}
              {name("description", "Description", 12)}
            </div>
          )}
          <label style={LABEL}>
            {open === "reject" ? "What to change" : "A note, if you want one"}
            <textarea value={note} rows={3} onChange={(e) => setNote(e.target.value)} style={{ ...field, fontFamily: "inherit", resize: "vertical" }} />
          </label>
          {mine.length > 0 && (
            <fieldset style={{ border: 0, display: "grid", gap: 4, margin: 0, padding: 0 }}>
              <legend style={{ ...LABEL, marginBottom: 4 }}>Your recordings for this round</legend>
              {mine.map((t) => (
                <label key={t.id} style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, minHeight: 34 }}>
                  <input type="checkbox" checked={attached.includes(t.id)} onChange={(e) => setAttached(e.target.checked ? [...attached, t.id] : attached.filter((x) => x !== t.id))} />
                  {t.kind === "video" ? <Video aria-hidden size={15} strokeWidth={1.9} style={ICON} /> : <Mic aria-hidden size={15} strokeWidth={1.9} style={ICON} />}
                  <span style={{ fontFamily: FONT_MONO, fontSize: 12 }}>{t.at.slice(0, 16).replace("T", " ")}</span>
                  <span style={{ color: PALETTE.faint, fontSize: 13 }}>with this decision</span>
                </label>
              ))}
            </fieldset>
          )}
          {(open === "approve" || open === "changes") && (
            <label style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5, minHeight: 34 }}>
              <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} style={{ marginTop: 4 }} />
              <span>
                I read the safe title, title and description{open === "changes" ? " with my changes" : " above"}, and I want them to become this screenwalk&apos;s names{unchecked > 0 ? ", knowing what they rest on is not checked yet" : ""}.
              </span>
            </label>
          )}
          <TestimonyRecorder id={id} revision={revision} round={round} inline disabled={busy} onPending={setPending} onKept={(kept) => setAttached((a) => (a.includes(kept) ? a : [...a, kept]))} />
          {pending && <Warning>Keep or discard your recording first. It lives only in this page until you keep it: deciding, or leaving the page in any way, the browser's Back included, loses it.</Warning>}
          {error && <Warning>{error}</Warning>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Confirm busy={busy} disabled={!ready} onClick={decide} icon={open === "reject" ? <CircleSlash aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <Check aria-hidden size={16} strokeWidth={1.9} style={ICON} />}>
              {open === "approve" ? "Approve" : open === "changes" ? "Approve with changes" : "Reject"}
            </Confirm>
            <CloseUnfold label={pending ? "Close without deciding, and discard the recording not yet kept" : attached.length ? "Close without deciding; kept recordings stay with the registration" : "Close without deciding"} onClick={() => { setPending(false); setOpen(null) }} />
            {waitsFor && <span style={{ color: PALETTE.textDim, fontSize: 13 }}>{waitsFor}</span>}
          </div>
        </div>
      )}
      {!open && error && <div style={{ marginTop: 8 }}><Warning>{error}</Warning></div>}
    </div>
  )
}

function pickType(kind: "audio" | "video"): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined
  const options = kind === "video" ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"] : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]
  return options.find((t) => MediaRecorder.isTypeSupported(t))
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

/** Record oneself in audio or video about the open round, hear or see it back, then keep it or discard it. */
export function TestimonyRecorder({ id, revision, round, inline = false, disabled = false, onKept, onPending }: { id: string; revision: number; round: number; inline?: boolean; disabled?: boolean; onKept?: (testimony: string) => void; onPending?: (pending: boolean) => void }) {
  const chronicle = useChronicleWords()
  const router = useRouter()
  const [state, setState] = useState<"idle" | "recording" | "recorded">("idle")
  const [kind, setKind] = useState<"audio" | "video">("audio")
  const [seconds, setSeconds] = useState(0)
  const [take, setTake] = useState<{ blob: Blob; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const session = useRef<{ recorder: MediaRecorder; stream: MediaStream; timer: ReturnType<typeof setInterval>; started: number } | null>(null)
  const live = useRef<HTMLVideoElement | null>(null)
  const stopButton = useRef<HTMLButtonElement | null>(null)
  const keepButton = useRef<HTMLButtonElement | null>(null)
  const startButton = useRef<HTMLButtonElement | null>(null)
  // What a screen reader hears: the start and the end of a recording, never the running clock.
  const [said, setSaid] = useState("")
  // True while the browser asks for the microphone or camera: a second press would open a second device nothing can stop.
  const [asking, setAsking] = useState(false)
  const mounted = useRef(true)
  // The same, read synchronously: two presses within one render both see `asking` false.
  const askingNow = useRef(false)

  // The parent holds its confirm while a take exists that is not kept; focus follows the control that replaces the pressed one.
  useEffect(() => {
    onPending?.(state !== "idle")
    if (state === "recording") stopButton.current?.focus()
    if (state === "recorded") keepButton.current?.focus()
  }, [state, onPending])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      session.current?.stream.getTracks().forEach((t) => t.stop())
      if (session.current) clearInterval(session.current.timer)
      session.current = null
    }
  }, [])

  // A take not kept lives only in this page: leaving it asks first. A reload or a closed tab comes through
  // beforeunload; a link inside the app is a client navigation that never fires it, so a click on any link that
  // would replace this page asks too, in the capture phase, before the app's router sees it (the story studio's
  // `guardLeave` does the same for its own links, app/ncp/components/studio-client.tsx).
  useEffect(() => {
    if (state === "idle") return
    const hold = (e: BeforeUnloadEvent) => e.preventDefault()
    const onClick = (e: globalThis.MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
      // A modified click opens another tab and leaves this page in place.
      if (!link || link.target === "_blank" || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const to = new URL(link.href, window.location.href)
      if (to.pathname === window.location.pathname && to.search === window.location.search) return
      if (!window.confirm("Leave this page? Your recording is not kept and will be lost.")) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener("beforeunload", hold)
    document.addEventListener("click", onClick, true)
    return () => {
      window.removeEventListener("beforeunload", hold)
      document.removeEventListener("click", onClick, true)
    }
  }, [state])
  useEffect(() => () => (take ? URL.revokeObjectURL(take.url) : undefined), [take])

  async function start(which: "audio" | "video") {
    if (askingNow.current || session.current || state !== "idle") return
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError("This browser cannot record here. Write your words in the decision instead.")
    let stream: MediaStream
    askingNow.current = true
    setAsking(true)
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: which === "video" })
    } catch (err) {
      askingNow.current = false
      if (!mounted.current) return
      setAsking(false)
      const name = err instanceof Error ? err.name : ""
      setError(
        name === "NotFoundError"
          ? `No ${which === "video" ? "camera or microphone" : "microphone"} was found on this device.`
          : name === "NotAllowedError"
            ? `This browser refused the ${which === "video" ? "camera and microphone" : "microphone"}${" "}without recording. If no prompt appeared, the site's permission is set to block, or the browser blocks media for every site: allow it in the site settings, or write your words in the decision instead.`
            : `The ${which === "video" ? "camera or microphone" : "microphone"} could not start (${name || "unknown error"}). Write your words in the decision instead.`,
      )
      return
    }
    askingNow.current = false
    // Closed while the browser asked: the device is released at once, never left live with no control.
    if (!mounted.current || session.current) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    setAsking(false)
    const type = pickType(which)
    const recorder = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream)
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      const blob = new Blob(chunks, { type: (recorder.mimeType || type || (which === "video" ? "video/webm" : "audio/webm")).split(";")[0] })
      setTake({ blob, url: URL.createObjectURL(blob) })
      setState("recorded")
      setSaid("Recording stopped. Play it back, then keep it or discard it.")
    }
    const started = Date.now()
    const timer = setInterval(() => setSeconds((Date.now() - started) / 1000), 250)
    session.current = { recorder, stream, timer, started }
    setKind(which)
    setSeconds(0)
    setState("recording")
    setSaid(`Recording ${which}. Press Stop when you are done.`)
    recorder.start(1000)
    if (which === "video" && live.current) {
      live.current.srcObject = stream
      void live.current.play().catch(() => undefined)
    }
  }

  function stop() {
    const s = session.current
    if (!s) return
    clearInterval(s.timer)
    setSeconds((Date.now() - s.started) / 1000)
    s.recorder.stop()
    session.current = null
  }

  function discard() {
    setTake(null)
    setState("idle")
    setError(null)
    setSaid("")
    requestAnimationFrame(() => startButton.current?.focus())
  }

  async function keep() {
    if (!take) return
    setBusy(true)
    setError(null)
    const form = new FormData()
    form.append("media", take.blob, `testimony.${take.blob.type.includes("mp4") ? (kind === "video" ? "mp4" : "m4a") : "webm"}`)
    form.append("expected_revision", String(revision))
    form.append("seconds", String(Math.round(seconds)))
    const res = await fetch(`/api/screenwalks/registrations/${encodeURIComponent(id)}/testimony`, { method: "POST", credentials: "include", body: form }).catch(() => null)
    const answer = (await res?.json().catch(() => ({}))) as { message?: string; testimony?: { id: string }; landing?: { state: string; observed?: string } } | undefined
    setBusy(false)
    if (!res?.ok) return setError(answer?.message ?? "The recording was not kept. Try again.")
    discard()
    if (answer?.testimony?.id) onKept?.(answer.testimony.id)
    if (answer?.landing?.state === "owed") setError(`Kept, but not yet landed in the chronicle: ${answer.landing.observed ?? "see the server log"}.`)
    router.refresh()
  }

  return (
    <div style={inline ? { borderTop: `1px solid ${PALETTE.borderSubtle}`, display: "grid", gap: 8, paddingTop: 10 } : { border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, display: "grid", gap: 8, marginTop: 12, padding: "10px 12px" }}>
      <p style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.5, margin: 0 }}>
        Say it in your own voice if you prefer. Keep stores the recording with this registration at once, for round {round}, and ticks it to go with your decision. It stays even if you then close without deciding.
      </p>
      <p aria-live="polite" className="sr-only">{said}</p>
      {state === "idle" && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button ref={startButton} type="button" disabled={asking || disabled} className="miadi-press" onClick={() => start("audio")} title="Record yourself, audio only" style={button(false)}>
            <Mic aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            Record audio
          </button>
          <button type="button" disabled={asking || disabled} className="miadi-press" onClick={() => start("video")} title="Record yourself on video" style={button(false)}>
            <Video aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            Record video
          </button>
        </div>
      )}
      <video ref={live} muted playsInline aria-label="What the camera sees" style={{ borderRadius: 8, display: state === "recording" && kind === "video" ? "block" : "none", maxHeight: 220, width: "100%" }} />
      {state === "recording" && (
        <div style={{ alignItems: "center", display: "flex", gap: 10 }}>
          <span aria-hidden className="motion-safe:animate-pulse" style={{ background: LIVE, borderRadius: 999, display: "inline-block", flex: "0 0 auto", height: 10, width: 10 }} />
          <span style={{ color: PALETTE.text, fontFamily: FONT_MONO, fontSize: 13 }}>
            recording {kind} {clock(seconds)}
          </span>
          <button ref={stopButton} type="button" className="miadi-press" onClick={stop} title="Stop recording" style={button(false)}>
            <Square aria-hidden size={15} strokeWidth={1.9} style={ICON} />
            Stop
          </button>
        </div>
      )}
      {state === "recorded" && take && (
        <div style={{ border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, display: "grid", gap: 10, padding: "10px 12px" }}>
          {kind === "video" ? <video controls src={take.url} style={{ borderRadius: 8, maxHeight: 240, width: "100%" }} /> : <audio controls src={take.url} style={{ width: "100%" }} />}
          <ul style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
            <PlanLine icon={<Upload aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>
              Keeping it stores this {kind} recording ({clock(seconds)}, {take.blob.size < 1024 * 1024 ? `${Math.max(1, Math.round(take.blob.size / 1024))} KB` : `${(take.blob.size / 1024 / 1024).toFixed(1)} MB`}) in the episode with this registration, under your name, and {chronicle.commits}. People who may see this registration can play it.
            </PlanLine>
          </ul>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button ref={keepButton} type="button" disabled={busy} onClick={keep} className="miadi-press" style={{ ...button(true), outlineColor: PALETTE.accent }}>
              {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <Upload aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Keep
            </button>
            <button type="button" className="miadi-press" onClick={discard} title="Discard this recording; nothing is kept" style={{ ...button(false), outlineColor: PALETTE.accent }}>
              <Trash2 aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              Discard
            </button>
          </div>
        </div>
      )}
      {error && <Warning>{error}</Warning>}
    </div>
  )
}

/** For a steward, when no round is open: propose the names again, as the next round. */
export function ProposeAgain({ id, revision, last, rejected }: { id: string; revision: number; last: Names; rejected: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [names, setNames] = useState<Names>(last)
  const [basis, setBasis] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function propose() {
    setBusy(true)
    setError(null)
    const proposal = Object.fromEntries((["safe_title", "title", "description"] as const).filter((f) => names[f]?.trim()).map((f) => [f, names[f]!.trim()]))
    const answer = await post(`/api/screenwalks/registrations/${encodeURIComponent(id)}`, { action: "propose", expected_revision: revision, proposal, ...(basis.trim() ? { basis: basis.trim() } : {}) }).catch(
      (e: Error) => ({ ok: false, message: e.message }),
    )
    setBusy(false)
    if (!answer.ok) return setError(answer.message ?? "Refused.")
    setOpen(false)
    router.refresh()
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button type="button" className="miadi-press" aria-expanded={open} aria-label={open ? "Propose again: close" : "Propose again: see what it does first"} onClick={() => setOpen(!open)} style={{ ...button(false), borderColor: open ? PALETTE.accent : PALETTE.border }}>
        <RotateCcw aria-hidden size={16} strokeWidth={1.9} style={ICON} />
        Propose again
      </button>
      {open && (
        <div style={UNFOLD}>
          <ul style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
            <PlanLine icon={<RotateCcw aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />}>
              {rejected ? "These names answer the rejection and open the next round of this registration." : "These names revise the approved ones and open the next round, which waits for a person's decision."}
            </PlanLine>
          </ul>
          {(["safe_title", "title", "description"] as const).map((f) => (
            <label key={f} style={LABEL}>
              {f === "safe_title" ? "Safe title" : f === "title" ? "Title" : "Description"}
              {f === "description" ? (
                <textarea value={names[f] ?? ""} rows={8} onChange={(e) => setNames({ ...names, [f]: e.target.value })} style={{ ...field, fontFamily: "inherit", resize: "vertical" }} />
              ) : (
                <input value={names[f] ?? ""} onChange={(e) => setNames({ ...names, [f]: e.target.value })} style={{ ...field, fontFamily: f === "safe_title" ? FONT_MONO : "inherit" }} />
              )}
            </label>
          ))}
          <label style={LABEL}>
            What this round answers
            <textarea value={basis} rows={2} onChange={(e) => setBasis(e.target.value)} style={{ ...field, fontFamily: "inherit", resize: "vertical" }} />
          </label>
          {error && <Warning>{error}</Warning>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Confirm busy={busy} onClick={propose} icon={<Send aria-hidden size={16} strokeWidth={1.9} style={ICON} />}>
              Propose
            </Confirm>
            <CloseUnfold label="Close without proposing" onClick={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  )
}

/** Copy an address, with its words in the button's label and a mark when it is copied. */
export function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="miadi-press"
      aria-label={copied ? "Copied" : `Copy ${address}`}
      title={copied ? "Copied" : "Copy the address"}
      onClick={() => {
        void navigator.clipboard?.writeText(address).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }}
      style={{ ...button(false), border: 0, flex: "0 0 auto", height: 34, justifyContent: "center", minHeight: 34, padding: 0, width: 34 }}
    >
      {copied ? <Check aria-hidden size={15} strokeWidth={1.9} style={ICON} /> : <Copy aria-hidden size={15} strokeWidth={1.9} style={ICON} />}
    </button>
  )
}
