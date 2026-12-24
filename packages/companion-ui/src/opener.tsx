"use client"

/**
 * "Open Mia for this episode": the door to `tide companion open`, for any page.
 *
 * Pressing Enter (or "show plan") asks for the plan and says it in plain words. The gold
 * button carries out that plan, and only that plan: changing the episode, the seat or the
 * archive choice asks again. Opening takes minutes and a proxy may drop the request before
 * tide answers, so while it runs the opener also asks for the plan every few seconds. tide
 * answering "already listening" is the seat being there, whichever answer arrives first.
 *
 * A host that knows its episode passes `episode`, and the number field is not shown. A host
 * that stands in a ceremony passes `ceremony`, and the seat takes its place there; without one
 * tide opens it in the episode's root ceremony, and says so when there is none. `places` lists
 * the other ceremonies and the host's own pages that open a new circle or a new ceremony
 * (jgwill/Miadi#1197). Moved from Miadi `components/tide/companion-opener.tsx` (jgwill/Miadi#714, jgwill/Miadi#737).
 */

import { useEffect, useRef, useState, type CSSProperties } from "react"
import {
  COMPANION_SEATS,
  LISTENING,
  NO_ROOT_CEREMONY,
  NOTHING_TO_RUN,
  STARTS_AGENT,
  sayFault,
  sayLaunch,
  sayParticipation,
  sayPlace,
  sayPlan,
  seatLabel,
  type CompanionAnswer,
  type CompanionModel,
  type CompanionPlaces,
  type CompanionPlan,
  type CompanionTransport,
} from "./seat.js"

const POLL_MS = 5000
const RUN_LIMIT_MS = 8 * 60_000

export interface CompanionOpenerTheme {
  accent: string
  background: string
  field: string
  text: string
  textDim: string
  danger: string
  success: string
  warning: string
  mono: string
}

export const OPENER_THEME: CompanionOpenerTheme = {
  accent: "#d4a843",
  background: "#16140e",
  field: "#0e0d09",
  text: "#e8e0c8",
  textDim: "#a89f88",
  danger: "#f87171",
  success: "#4ade80",
  warning: "#ff7b72",
  mono: "monospace",
}

export interface CompanionOpenerProps {
  transport: CompanionTransport
  /** The episode (number or vessel folder) when the host knows it; otherwise a number field asks. */
  episode?: string
  /** The ceremony the door stands in, chosen first. Absent: the episode's root ceremony. */
  ceremony?: string
  /** What the page holding the door is, after the seat's name, when it is not that ceremony or the episode: "in this circle". */
  scope?: string
  /**
   * The ceremonies a seat can be opened in and the pages that open a new circle or ceremony. A host whose
   * episode is typed here passes a function, asked with the episode when its plan is.
   */
  places?: CompanionPlaces | ((episode: string) => Promise<CompanionPlaces | null>)
  /** The seats to offer, the first chosen. Default: the seats tide opens today. */
  seats?: readonly string[]
  /** Where the seat's pane is shown, for the "go to" link. No link when absent or null. */
  paneHref?: (plan: CompanionPlan) => string | null
  /** Told once the seat listens. */
  onOpened?: (plan: CompanionPlan) => void
  /**
   * The models the host offers the seat to start on (jgwill/Miadi#1082). With them the opener asks
   * for a model and offers Code Mode; without them it opens the seat as the launcher starts it.
   */
  models?: readonly CompanionModel[]
  theme?: Partial<CompanionOpenerTheme>
  style?: CSSProperties
}

/** The icons the opener draws, in the stroke of the host's own (lucide's weight). */
function Icon({ d, size = 15, fill }: { d: string; size?: number; fill?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flex: "0 0 auto" }}>
      <path d={d} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
/** The live dot, in the 15 px box the icons beside it have. */
function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" style={{ width: 15, height: 15, display: "inline-grid", placeItems: "center" }}><span style={{ width: 9, height: 9, borderRadius: 9, background: color }} /></span>
}
const LIVE = "#6cc28a"

const PLAY = "M7 5v14l11-7z"
const RETURN = "M20 5v6a4 4 0 0 1-4 4H5M9 11l-4 4 4 4"
const OUT = "M7 17 17 7M8 7h9v9"
const DOWN = "M12 4v11M7 10.5l5 5 5-5M5 20h14"
const TERMINAL = "M4 5h16v14H4zM8 10l2.5 2L8 14M13 14h3.5"
const WARN = "M12 4 2.8 19.5h18.4zM12 10v4.2M12 17v.2"
const INFO = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.8v.2"
/** A participant's seat: the armchair the ceremony page marks them with. */
const SEATED = "M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0zM5 18v2M19 18v2"
const PLACE = "M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z"

/** The word for the way into the episode's root ceremony, when no ceremony is chosen. */
const ROOT = "the episode's root ceremony"

export function CompanionOpener({ transport, episode: fixedEpisode, ceremony: fixedCeremony, scope, places, seats = COMPANION_SEATS, paneHref, onOpened, models, theme, style }: CompanionOpenerProps) {
  const t = { ...OPENER_THEME, ...theme }
  const [typed, setTyped] = useState("")
  const [seat, setSeat] = useState(seats[0] ?? "mia")
  const [archive, setArchive] = useState(false)
  // "" is the episode's root ceremony, which tide finds.
  const [ceremony, setCeremony] = useState(fixedCeremony ?? "")
  const [found, setFound] = useState<{ episode: string; places: CompanionPlaces | null } | null>(null)
  // "" is the launcher's own model. Both apply when the seat's agent is started, not to a seat that listens.
  const [model, setModel] = useState("")
  const [codeMode, setCodeMode] = useState(false)
  const askOf = (m: string, c: boolean) => (models?.length ? { ...(m ? { model: m } : {}), ...(c ? { codeMode: true } : {}) } : {})
  const launchAsk = askOf(model, codeMode)
  const [busy, setBusy] = useState<"plan" | "run" | null>(null)
  const [planned, setPlanned] = useState<{ key: string; answer: CompanionAnswer } | null>(null)
  const [ran, setRan] = useState<{ answer: CompanionAnswer; listening: boolean } | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const runId = useRef(0)

  const placed = typeof places === "object" ? places.ceremonies.find((c) => c.id === ceremony)?.episode : undefined
  const ep = (placed ?? fixedEpisode ?? typed).trim()
  const who = seatLabel(seat)
  // The host's places, or the ones it found for the episode typed here.
  const here = typeof places === "function" ? (found?.episode === ep ? found.places : null) : (places ?? null)
  const key = `${ep}|${seat}|${ceremony}|${archive}|${model}|${codeMode}`
  const current = planned && planned.key === key ? planned.answer : null
  const plan = current?.plan ?? null
  const canRun = !!plan?.state && !NOTHING_TO_RUN.includes(plan.state) && busy === null && !ran
  const stale = planned !== null && planned.key !== key && ep !== ""

  useEffect(() => {
    if (busy !== "run") return
    const t0 = Date.now()
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000)
    return () => clearInterval(id)
  }, [busy])

  async function askPlan(next: { seat?: string; ceremony?: string; archive?: boolean; model?: string; codeMode?: boolean } = {}) {
    const forSeat = next.seat ?? seat
    const forCeremony = next.ceremony ?? ceremony
    const forArchive = next.archive ?? archive
    const forModel = next.model ?? model
    const forCode = next.codeMode ?? codeMode
    const forEpisode = (next.ceremony && typeof places === "object" ? places.ceremonies.find((c) => c.id === next.ceremony)?.episode : undefined) ?? ep
    if (!forEpisode || busy) return
    setBusy("plan")
    setRan(null)
    if (typeof places === "function" && found?.episode !== ep) {
      void places(ep).then((p) => setFound({ episode: ep, places: p }), () => setFound({ episode: ep, places: null }))
    }
    const answer = await transport.open({ episode: forEpisode, seat: forSeat, ...(forCeremony ? { ceremony: forCeremony } : {}), archive: forArchive, ...askOf(forModel, forCode) })
    setPlanned({ key: `${forEpisode}|${forSeat}|${forCeremony}|${forArchive}|${forModel}|${forCode}`, answer })
    setBusy(null)
  }

  async function run() {
    if (!canRun) return
    const id = ++runId.current
    const place = ceremony ? { ceremony } : {}
    const body = { episode: ep, seat, ...place, archive, ...launchAsk }
    setBusy("run")
    setElapsed(0)
    const started = Date.now()
    let done = false
    const finish = (answer: CompanionAnswer, listening: boolean) => {
      if (done || runId.current !== id) return
      done = true
      setRan({ answer, listening })
      setBusy(null)
      if (listening || answer.plan?.executed) {
        const p = answer.plan ?? plan
        if (p) onOpened?.(p)
      }
    }
    void transport.open({ ...body, run: true }).then((answer) => {
      // The poll can see the seat listening before tide finishes typing the starter prompt.
      // When tide's own answer arrives after that, it replaces the poll's so the steps show.
      if (done && runId.current === id && answer.plan?.executed) { setRan({ answer, listening: true }); return }
      // tide answered (done, refused, failed) or the route refused: that is the outcome.
      // A dropped connection or a proxy timeout is not: the poll below still watches for the seat.
      if (answer.exitCode !== undefined || (answer.status !== undefined && answer.status < 500)) finish(answer, false)
    })
    while (!done && runId.current === id && Date.now() - started < RUN_LIMIT_MS) {
      await new Promise((r) => setTimeout(r, POLL_MS))
      if (done) return
      const look = await transport.open({ episode: ep, seat, ...place })
      if (look.plan?.state === LISTENING) finish(look, true)
    }
    finish({ error: `No answer after ${RUN_LIMIT_MS / 60_000} minutes. Look for ${plan?.session} in the panes.` }, false)
  }

  const shown: CompanionAnswer | null = ran?.answer ?? current
  const shownPlan = shown?.plan ?? null
  const faulted = shown && (shown.error || (shown.status && shown.status >= 400 && shown.status !== 409))
  const openNow = ran && !faulted && (ran.listening || ran.answer.plan?.executed)
  const pane = shownPlan && (openNow || shownPlan.state === LISTENING) ? (paneHref?.(shownPlan) ?? null) : null

  const box: CSSProperties = {
    padding: "12px 14px", border: `1px solid ${t.accent}55`, borderRadius: 8,
    // The browser paints its own parts of a select or a checkbox: dark ones, as the panel is, on a light page too.
    background: t.background, fontFamily: t.mono, fontSize: 13, color: t.textDim, colorScheme: "dark", ...style,
  }
  const primary: CSSProperties = {
    background: t.accent, color: t.background, border: `1px solid ${t.accent}`, borderRadius: 6,
    padding: "0 16px", minHeight: 40, fontFamily: t.mono, fontSize: 13, fontWeight: 700, cursor: "pointer",
  }
  const secondary: CSSProperties = {
    background: "transparent", color: t.accent, border: `1px solid ${t.accent}`, borderRadius: 6,
    padding: "0 14px", minHeight: 40, fontFamily: t.mono, fontSize: 13, cursor: "pointer",
  }
  const field: CSSProperties = { minHeight: 40, maxWidth: "100%", padding: "0 2px 0 8px", background: t.field, color: t.text, border: `1px solid ${t.accent}88`, borderRadius: 6, fontFamily: t.mono }
  const icon: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8 }
  // A link among the options: the press's wash is a shape around the words, not against them.
  const link: CSSProperties = { ...icon, gap: 5, minHeight: 34, padding: "0 8px", margin: "0 -8px", borderRadius: 6, color: t.accent }
  const fieldId = `companion-episode-${seat}`
  // The seat's own name in the title, or the choice of it when there are several.
  const named = seats.length > 1 ? (
    <select
      aria-label="companion seat"
      value={seat}
      disabled={busy !== null}
      onChange={(e) => { setSeat(e.target.value); setRan(null); if (fixedEpisode && planned) void askPlan({ seat: e.target.value }) }}
      style={{ ...field, color: t.accent, fontWeight: 700 }}
    >
      {seats.map((s) => <option key={s} value={s}>{seatLabel(s)}</option>)}
    </select>
  ) : who
  // The ceremonies to choose from: the one the door stands in and the root are always there.
  const listed = here?.ceremonies ?? []
  const root = listed.find((c) => c.root)
  const choices = [
    ...(root ? [] : [{ id: "", name: ROOT }]),
    ...(fixedCeremony && !listed.some((c) => c.id === fixedCeremony) ? [{ id: fixedCeremony, name: "this ceremony" }] : []),
    ...listed,
  ].filter((c) => c.id || !fixedCeremony)
  const chosen = ceremony || root?.id || ""
  // The title says "in this ceremony" while it is the one chosen; its own option says so once another is.
  const standsHere = !!fixedCeremony && !scope
  const sayChoice = (c: { id: string; name: string; root?: boolean }) =>
    [c.name, standsHere && c.id === fixedCeremony && c.id !== chosen ? "this ceremony" : "", c.root ? "root" : ""].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ")
  const where = scope ?? (!fixedCeremony ? "for this episode" : chosen === fixedCeremony ? "in this ceremony" : "in another ceremony")
  const picksPlace = choices.length > 1 || !!here?.newCircleHref || !!here?.newCeremonyHref
  const refusedForRoot = shownPlan?.state === NO_ROOT_CEREMONY
  // The host's list says it before tide does.
  const noRoot = refusedForRoot || (!!here && !root)
  // The model and Code Mode are a new session's: on one that runs they change nothing, and the plan says so.
  const idle = !!shownPlan?.state && !refusedForRoot && !openNow && !STARTS_AGENT.includes(shownPlan.state) && !!(model || codeMode)
  // One verb on the button; the plan's own line under it names the session.
  const verb = plan?.state?.startsWith("create") || plan?.state === "archive-then-create" ? "open" : "re-arm"
  // Once the plan says there is nothing to open, asking again answers the same, so the button stops being the one bright thing.
  const asksPlan = !!ep && !(shownPlan?.state && NOTHING_TO_RUN.includes(shownPlan.state) && !stale)
  const placeSaid = shownPlan && !refusedForRoot
    ? sayPlace(shownPlan, here ?? undefined, standsHere ? fixedCeremony : undefined)
    : ""
  const takesPart = shownPlan && sayParticipation(shownPlan)
  const line: CSSProperties = { display: "flex", alignItems: "flex-start", gap: 8, marginTop: 2 }
  const mark: CSSProperties = { display: "inline-flex", flex: "0 0 auto", marginTop: 2 }
  // A seat that listens carries the live dot; the terminal icon is left to the way into its pane.
  const live = openNow || shownPlan?.state === LISTENING

  return (
    <div style={box} data-companion-opener={fixedEpisode ? "episode" : "any"}>
      <form
        onSubmit={(e) => { e.preventDefault(); if (canRun && !stale) void run(); else void askPlan() }}
        style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}
      >
        {fixedEpisode ? (
          <span style={{ ...icon, color: t.accent, fontWeight: 700 }}>Open {named} {where}</span>
        ) : (
          <>
            {/* "for episode" went: a companion seat is always an episode's (review a425d070). */}
            {seats.length > 1
              ? <span style={{ ...icon, color: t.accent, fontWeight: 700 }}>Open {named}</span>
              : <label htmlFor={fieldId} style={{ color: t.accent, fontWeight: 700 }}>Open {who}</label>}
            <input
              id={fieldId}
              value={typed}
              onChange={(e) => { setTyped(e.target.value); setCeremony(fixedCeremony ?? ""); setRan(null) }}
              placeholder="episode"
              inputMode="numeric"
              enterKeyHint="go"
              autoComplete="off"
              aria-label="episode number"
              style={{ width: 90, minHeight: 40, background: t.field, color: t.text, border: `1px solid ${t.accent}88`,
                borderRadius: 6, padding: "0 10px", fontFamily: t.mono, fontSize: 15 }}
            />
          </>
        )}
        {canRun && !stale ? (
          <button type="submit" className="miadi-press miadi-filled" style={{ ...primary, ...icon }} title={plan?.session} aria-label={`${verb} ${plan?.session ?? who}`}>
            <Icon d={PLAY} size={15} fill />
            {verb}
          </button>
        ) : (
          <button type="submit" className={asksPlan ? "miadi-press miadi-filled" : "miadi-press"} disabled={!ep || busy !== null} style={{ ...(asksPlan ? primary : secondary), ...icon, opacity: ep ? 1 : 0.75 }}>
            {busy === "plan" ? "asking tide…" : busy === "run" ? `opening… ${elapsed}s` : "show plan"}
            {busy === null && <Icon d={RETURN} size={15} />}
          </button>
        )}
        {picksPlace && (
          <div role="group" aria-label="where the companion takes its place" data-companion-places={listed.length}
            style={{ flex: "1 1 100%", minWidth: 0,
              // Places found with the plan come after what is already there, so nothing moves under the hand.
              order: typeof places === "function" ? 1 : 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px" }}>
            {choices.length > 1 ? (
              <select
                aria-label="the ceremony the companion takes its place in"
                value={chosen}
                disabled={busy !== null}
                onChange={(e) => { setCeremony(e.target.value); setRan(null); if (planned) void askPlan({ ceremony: e.target.value }) }}
                style={{ ...field, minWidth: 0, flex: "0 1 auto" }}
              >
                {choices.map((c) => <option key={c.id || "root"} value={c.id}>{!c.id && noRoot ? "no root ceremony yet" : `in ${sayChoice(c)}`}</option>)}
              </select>
            ) : choices[0] ? (
              <span style={{ color: t.text }}>{!choices[0].id && noRoot ? "no root ceremony yet" : `in ${sayChoice(choices[0])}`}</span>
            ) : null}
            {(here?.newCircleHref || here?.newCeremonyHref) && (
              <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "0 22px" }}>
                {here.newCircleHref && (
                  <a href={here.newCircleHref} className="miadi-press" style={link}>a new talking circle<Icon d={OUT} size={15} /></a>
                )}
                {here.newCeremonyHref && (
                  <a href={here.newCeremonyHref} className="miadi-press" style={link}>a new ceremony<Icon d={OUT} size={15} /></a>
                )}
              </span>
            )}
          </div>
        )}
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, color: t.textDim, fontSize: 12 }}
          title="Only on your word: rename the existing session -arch-<yyMMddHHmm> and open a new one">
          <input type="checkbox" checked={archive} disabled={busy !== null} style={{ accentColor: t.accent, width: 18, height: 18 }}
            onChange={(e) => { setArchive(e.target.checked); void askPlan({ archive: e.target.checked }) }} />
          archive the existing session
        </label>
        {models?.length ? (
          <>
            <select
              aria-label="the model the seat starts on"
              value={model}
              disabled={busy !== null}
              onChange={(e) => { setModel(e.target.value); setRan(null); if (planned) void askPlan({ model: e.target.value }) }}
              style={field}
            >
              <option value="">the launcher's own model</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.id})</option>)}
            </select>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, color: codeMode ? t.accent : t.textDim, fontSize: 12 }}
              title="Code Mode: the agent works with its tools through code (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1, for this seat alone)">
              <input type="checkbox" checked={codeMode} disabled={busy !== null} style={{ accentColor: t.accent, width: 18, height: 18 }}
                onChange={(e) => { setCodeMode(e.target.checked); setRan(null); if (planned) void askPlan({ codeMode: e.target.checked }) }} />
              Code Mode
            </label>
          </>
        ) : null}
      </form>

      {busy === "run" && (
        <div style={{ marginTop: 10, color: t.accent }}>
          Opening {plan?.session}: starting {who}, arming the listener, sending the starter prompt. This takes a minute or two ({elapsed}s).
        </div>
      )}

      {stale && busy === null && (
        <div style={{ marginTop: 10, color: t.textDim }}>
          Press Enter to see what opening {fixedEpisode ? "this episode" : `episode ${ep}`} will do.
        </div>
      )}

      {shown && !stale && busy !== "run" && (
        <div role="status" style={{ marginTop: 10, whiteSpace: "pre-wrap", wordBreak: "break-word", lineHeight: 1.5 }}>
          {faulted ? <div style={{ color: t.danger }}>{sayFault(shown)}</div> : null}
          {shown.status === 409 && shown.message && !shownPlan?.refusal ? <div style={{ color: t.danger }}>{shown.message}</div> : null}
          {shownPlan && !faulted && (
            <>
              {shownPlan.episode?.title && !fixedEpisode && (
                <div style={{ color: t.text }}>
                  episode {shownPlan.episode.number} · {shownPlan.episode.title}
                </div>
              )}
              <div role={refusedForRoot ? "alert" : undefined} data-companion-refusal={refusedForRoot ? "" : undefined} style={{ ...line, color: openNow ? t.success : refusedForRoot ? t.warning : t.text }}>
                <span style={mark}>{live ? <Dot color={LIVE} /> : <Icon d={refusedForRoot ? WARN : INFO} />}</span>
                <span>{openNow ? `${who} is listening in ${shownPlan.session}.` : sayPlan(shownPlan, seat)}</span>
              </div>
              {refusedForRoot && here?.roomHref && (
                <a href={here.roomHref} className="miadi-press" style={{ ...link, marginTop: 6 }}>open its Root Circle<Icon d={here.roomHref.startsWith("#") ? DOWN : OUT} size={15} /></a>
              )}
              {refusedForRoot && listed.length > 0 && (
                <div style={{ color: t.text, marginTop: 2 }}>Or choose {listed.length === 1 ? "the ceremony" : `one of the ${listed.length} ceremonies`} open for it, above.</div>
              )}
              {placeSaid && (
                <div data-companion-place={shownPlan.ceremony?.id} style={{ ...line, color: t.text }}><span style={mark}><Icon d={PLACE} /></span><span>{placeSaid}</span></div>
              )}
              {takesPart && (
                <div data-companion-participation={takesPart.held ? "held" : "none"} style={{ ...line, color: takesPart.held ? t.text : t.warning }}><span style={mark}><Icon d={takesPart.held ? SEATED : WARN} /></span><span>{takesPart.said}</span></div>
              )}
              {idle && (
                <div data-companion-launch="unchanged" style={{ ...line, color: t.text }}><span style={mark}><Icon d={INFO} /></span><span>The {model && codeMode ? "model and Code Mode apply" : model ? "model applies" : "Code Mode applies"} when a session starts. This one keeps what it runs on.</span></div>
              )}
              {!openNow && sayLaunch(shownPlan, models) && (
                <div style={{ color: t.accent, marginTop: 2 }}>{who} starts {sayLaunch(shownPlan, models)}.</div>
              )}
              {pane && (
                <a href={pane} className="miadi-press" style={{ ...link, marginTop: 6 }}>
                  <Icon d={TERMINAL} />go to {shownPlan.session}
                </a>
              )}
              {shownPlan.run?.warnings?.map((w) => <div key={w} style={{ color: t.warning }}>warning: {w}</div>)}
              {(shownPlan.commands?.length || shownPlan.run?.steps?.length) ? (
                <details style={{ marginTop: 6, color: t.textDim }}>
                  <summary style={{ cursor: "pointer" }}>{shownPlan.run ? "steps taken" : "steps tide will take"}</summary>
                  {shownPlan.run?.steps?.length
                    ? shownPlan.run.steps.map((s) => <div key={`${s.at}-${s.step}`}>{s.at.slice(11, 19)} {s.step}</div>)
                    : (
                      <ol style={{ margin: "4px 0 0 18px", padding: 0 }}>
                        {shownPlan.commands?.map((c) => <li key={c}>{c}</li>)}
                      </ol>
                    )}
                  {!ran && shownPlan.starter_prompt && canRun && (
                    <div style={{ marginTop: 4 }}>starter prompt: {shownPlan.starter_prompt}</div>
                  )}
                </details>
              ) : null}
            </>
          )}
        </div>
      )}
    </div>
  )
}
