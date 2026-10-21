/**
 * The React host of the squares core. Data and callbacks in, intent out: no
 * component holds a URL, a token, a chronicle root or a provider. Styling is
 * the stylesheet (`@miadi/squares-ui/styles.css`), themed by CSS custom
 * properties so a ceremony room and a writing desk can each wear their own.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import {
  LIGHT_ALL,
  beatIsLit,
  beatsOf,
  groupViews,
  isLit,
  lightsFor,
  litCount,
  moveBeat,
  recordReading,
  sameLight,
  squaresBySession,
  squaresByThread,
  step,
  type Beat,
  type Light,
  type LightChoice,
  type Placement,
  type Proposal,
  type Reading,
  type Record,
  type Session,
  type Square,
} from "./core.js"

const cx = (...names: Array<string | false | undefined>) => names.filter(Boolean).join(" ")

// ── The strip ───────────────────────────────────────────────────────────────

export interface SquareStripProps {
  squares: readonly Square[]
  light?: Light
  openId?: string
  onOpen: (square: Square) => void
  /** Names the strip for assistive technology. */
  label?: string
}

/**
 * The squares side by side. One tab stop: arrow keys, Home and End move between
 * squares, Enter or Space opens. A dimmed square stays focusable and openable.
 */
export function SquareStrip({ squares, light = LIGHT_ALL, openId, onOpen, label = "Squares" }: SquareStripProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const openIndex = Math.max(0, squares.findIndex((s) => s.id === openId))
  const [focus, setFocus] = useState(openIndex)
  const tabIndexAt = Math.min(focus, squares.length - 1)

  // When the open square changes from outside the strip (previous, next, a light, a
  // host), it becomes the tab stop and scrolls into the strip's view. Not on the
  // first render: opening the page must not move it.
  const shown = useRef(openId)
  useEffect(() => {
    if (shown.current === openId) return
    shown.current = openId
    setFocus(openIndex)
    refs.current[openIndex]?.scrollIntoView?.({ block: "nearest", inline: "nearest" })
  }, [openId, openIndex])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = squares.length - 1
    const move: { [key: string]: number } = { ArrowRight: focus + 1, ArrowDown: focus + 1, ArrowLeft: focus - 1, ArrowUp: focus - 1, Home: 0, End: last }
    const to = move[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = Math.max(0, Math.min(last, to))
    setFocus(next)
    refs.current[next]?.focus()
  }

  return (
    <div className="msq-strip" role="toolbar" aria-label={label} aria-orientation="horizontal" onKeyDown={onKeyDown}>
      {squares.map((square, index) => {
        const lit = isLit(square, light)
        const open = square.id === openId
        return (
          <button
            key={square.id}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            className={cx("msq-square", lit ? "msq-lit" : "msq-dim", open && "msq-open")}
            data-square={square.id}
            data-kind={square.kind}
            tabIndex={index === tabIndexAt ? 0 : -1}
            aria-pressed={open}
            aria-label={squareLabel(square, lit)}
            onFocus={() => setFocus(index)}
            onClick={() => onOpen(square)}
          >
            <span className="msq-square-head">
              <span className="msq-square-label">{square.label}</span>
              {square.cited && <span className="msq-tag">cited</span>}
            </span>
            <span className="msq-square-title">{square.title}</span>
            <span className="msq-square-meta">
              {square.beats.length} {square.beats.length === 1 ? "beat" : "beats"}
              {square.state ? ` · ${square.state}` : ""}
              {square.kind === "session" && square.threads.length ? ` · ${square.threads.join(" ")}` : ""}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function squareLabel(square: Square, lit: boolean): string {
  const parts = [square.kind === "thread" ? `${square.label}, ${square.title}` : `${square.title}, ${square.label}`]
  parts.push(`${square.beats.length} beats`)
  if (square.state) parts.push(square.state)
  if (square.cited) parts.push("cited at the desk")
  if (!lit) parts.push("not lit by the current light")
  return parts.join(", ")
}

// ── Lights ──────────────────────────────────────────────────────────────────

export interface LightChipsProps {
  choices: readonly LightChoice[]
  light: Light
  onLight: (light: Light) => void
  lit?: number
  total?: number
}

export function LightChips({ choices, light, onLight, lit, total }: LightChipsProps) {
  return (
    <div className="msq-lights" role="group" aria-label="Light the squares">
      {choices.map((choice) => {
        const on = sameLight(choice.light, light)
        return (
          <button key={choice.label} type="button" className={cx("msq-chip", on && "msq-chip-on")} aria-pressed={on} onClick={() => onLight(choice.light)}>
            {choice.label}
          </button>
        )
      })}
      {lit !== undefined && total !== undefined && (
        <span className="msq-count" aria-live="polite">
          {lit} of {total} lit
        </span>
      )}
    </div>
  )
}

// ── An open square ──────────────────────────────────────────────────────────

export interface SquareOpenProps {
  square: Square
  beats: readonly Beat[]
  beatId?: string
  onBeat?: (beat: Beat) => void
  onStep?: (by: 1 | -1) => void
  light?: Light
  /** The host's own actions for this square, for example citing it on a card. */
  actions?: ReactNode
  children?: ReactNode
}

export function SquareOpen({ square, beats, beatId, onBeat, onStep, light = LIGHT_ALL, actions, children }: SquareOpenProps) {
  return (
    <section className="msq-panel msq-open-square" aria-label={`Open: ${square.title}`}>
      <header className="msq-open-head">
        <span className="msq-eyebrow">
          {square.address ?? square.kind}
          {square.state ? ` · ${square.state}` : ""}
          {square.role ? ` · ${square.role}` : ""}
        </span>
        <h3 className="msq-open-title">{square.kind === "thread" ? `${square.label} · ${square.title}` : square.title}</h3>
      </header>
      <ol className="msq-beats">
        {beats.map((beat) => {
          const dim = !beatIsLit(beat, light)
          const on = beat.id === beatId
          const body = (
            <>
              <span className="msq-beat-date">{beat.date ?? ""}</span>
              <span className="msq-beat-what">{beat.what}</span>
              <span className="msq-beat-ref">
                {beat.threads.join(" ")} · {beat.ref}
              </span>
            </>
          )
          return (
            <li key={beat.id} className={cx("msq-beat", dim && "msq-dim", on && "msq-beat-on")} data-beat={beat.id}>
              {onBeat ? (
                <button type="button" className="msq-beat-button" aria-pressed={on} onClick={() => onBeat(beat)}>
                  {body}
                </button>
              ) : (
                <div className="msq-beat-button">{body}</div>
              )}
            </li>
          )
        })}
      </ol>
      {(onStep || actions) && (
        <div className="msq-actions">
          {onStep && (
            <>
              <button type="button" className="msq-button" onClick={() => onStep(-1)}>
                Previous square
              </button>
              <button type="button" className="msq-button" onClick={() => onStep(1)}>
                Next square
              </button>
            </>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

// ── Perspectives ────────────────────────────────────────────────────────────

export function Perspectives({ beat, readings }: { beat: Beat; readings: readonly Reading[] }) {
  return (
    <section className="msq-panel msq-perspectives" aria-label="Perspectives on this beat">
      <h3 className="msq-open-title">{beat.what}</h3>
      {readings.map((reading) => (
        <article key={reading.who} className={cx("msq-reading", reading.text === null && "msq-reading-empty")}>
          <header>
            <span className="msq-reading-who">{reading.who}</span>
            <span className="msq-reading-register">{reading.text === null ? "not written yet" : reading.register}</span>
          </header>
          <p>{reading.text ?? `Written by the one who holds this perspective.`}</p>
        </article>
      ))}
    </section>
  )
}

// ── Proposal ────────────────────────────────────────────────────────────────

export interface ProposalBoardProps {
  proposal: Proposal
  record: Record
  /** Group ids the author has accepted. The host keeps them. */
  accepted?: Iterable<string>
  onAccept?: (groupId: string) => void
  onTakeBack?: (groupId: string) => void
  /** A beat moved: the new placement, and the groups whose acceptance the move takes back. */
  onMove?: (placement: Placement, unsettled: string[]) => void
  /** Text under the accept button, for example what accepting makes. */
  acceptNote?: (groupId: string) => ReactNode
}

/** Someone's grouping of the same beats. Nothing here is decided until the author accepts it. */
export function ProposalBoard({ proposal, record, accepted = [], onAccept, onTakeBack, onMove, acceptNote }: ProposalBoardProps) {
  const views = groupViews(proposal, record, accepted)
  return (
    <div className="msq-proposal" aria-label={`Proposed by ${proposal.by}`}>
      {views.map(({ group, beats, status }) => (
        <section key={group.id} className={cx("msq-panel", "msq-group", status === "accepted" && "msq-group-accepted")} data-group={group.id}>
          <header className="msq-group-head">
            <span className="msq-eyebrow">{status === "accepted" ? "Accepted by you" : `Proposed by ${proposal.by}`}</span>
            <span className="msq-count">
              {beats.length} {beats.length === 1 ? "beat" : "beats"}
            </span>
          </header>
          <h3 className="msq-open-title">{group.name}</h3>
          {group.why && <p className="msq-why">Why proposed: {group.why}</p>}
          <ul className="msq-group-beats">
            {beats.map((beat) => (
              <li key={beat.id}>
                <span className="msq-beat-what">{beat.what}</span>
                <span className="msq-beat-ref">
                  {beat.date ? `${beat.date} · ` : ""}
                  {beat.threads.join(" ")}
                  {beat.session ? ` · ${beat.session}` : ""}
                </span>
                {onMove && (
                  <label className="msq-move">
                    Move to
                    <select
                      value={group.id}
                      onChange={(event) => {
                        const { placement, unsettled } = moveBeat(proposal.placement, beat.id, event.target.value)
                        onMove(placement, unsettled)
                      }}
                    >
                      {proposal.groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </li>
            ))}
          </ul>
          {status === "accepted"
            ? onTakeBack && (
                <button type="button" className="msq-button" onClick={() => onTakeBack(group.id)}>
                  Take back
                </button>
              )
            : onAccept && (
                <button type="button" className="msq-button msq-button-primary" onClick={() => onAccept(group.id)}>
                  Accept this group
                </button>
              )}
          {acceptNote && <div className="msq-note">{acceptNote(group.id)}</div>}
        </section>
      ))}
    </div>
  )
}

// ── All of it, ready to mount ───────────────────────────────────────────────

export interface SquaresProps {
  record: Record
  /** Squares by thread or by session. A host may offer both with `by` left to the viewer. */
  by?: "thread" | "session" | "choose"
  sessions?: readonly Session[]
  /** Addresses a desk's cards cite. */
  cited?: Iterable<string>
  /** The readings of a beat beyond the record's own. Missing means only the record's reading. */
  perspectives?: (beat: Beat) => Reading[]
  /** The host's actions on an open square. */
  actions?: (square: Square) => ReactNode
  initialOpen?: string
  title?: ReactNode
  /** A theme class: `msq-theme-chronicle` for the ceremony room, none for the light desk. */
  theme?: string
}

/** The strip, its lights, an open square and the perspectives of a beat, wired together. */
export function Squares({ record, by = "thread", sessions, cited, perspectives, actions, initialOpen, title, theme }: SquaresProps) {
  const canChoose = by === "choose"
  const [kind, setKind] = useState<"thread" | "session">(by === "session" ? "session" : "thread")
  const citedList = useMemo(() => [...(cited ?? [])], [cited])
  const squares = useMemo(
    () => (kind === "thread" ? squaresByThread(record, { cited: citedList }) : squaresBySession(record, sessions ? { sessions } : {})),
    [kind, record, sessions, citedList],
  )
  const [light, setLight] = useState<Light>(LIGHT_ALL)
  const [openId, setOpenId] = useState<string | undefined>(initialOpen ?? squares[0]?.id)
  const open = squares.find((s) => s.id === openId) ?? squares[0]
  const beats = beatsOf(open, record)
  const [beatId, setBeatId] = useState<string | undefined>(undefined)
  const beat = beats.find((b) => b.id === beatId) ?? beats[0]
  const choices = lightsFor(squares, record.threads)

  return (
    <div className={cx("msq", theme)}>
      {(title || canChoose) && (
        <div className="msq-top">
          {title && <div className="msq-title">{title}</div>}
          {canChoose && (
            <div className="msq-lights" role="group" aria-label="One square per">
              {(["thread", "session"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={cx("msq-chip", kind === k && "msq-chip-on")}
                  aria-pressed={kind === k}
                  onClick={() => {
                    setKind(k)
                    setOpenId(undefined)
                    setLight(LIGHT_ALL)
                  }}
                >
                  By {k}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <LightChips choices={choices} light={light} onLight={setLight} lit={litCount(squares, light)} total={squares.length} />
      <SquareStrip squares={squares} light={light} openId={open?.id} onOpen={(s) => setOpenId(s.id)} />
      {squares.length === 0 && <p className="msq-empty">No beats are recorded here yet.</p>}
      {open && (
        <div className="msq-columns">
          <SquareOpen
            square={open}
            beats={beats}
            beatId={beat?.id}
            onBeat={(b) => setBeatId(b.id)}
            onStep={(dir) => setOpenId(step(squares, open.id, dir)?.id)}
            light={light}
            actions={actions?.(open)}
          />
          {beat && <Perspectives beat={beat} readings={[recordReading(beat, record), ...(perspectives?.(beat) ?? [])]} />}
        </div>
      )}
    </div>
  )
}
