"use client"

/**
 * The episode's conversation with its companion seat: the card in the room's rail and
 * the conversation page (`/chronicle/<episode>/companion`), both from `@miadi/companion-ui`.
 *
 * The person's takes, their audio and the opener reach only a reader who may write; the
 * server leaves the takes out of the thread for anyone else (lib/episodeCompanion.ts).
 * The marks on the episode's drawings are in the thread for every reader of the room, each
 * with "See it on the drawing" when the room's board draws that drawing: in the room the
 * board opens it on the mark's thread (`MARK_EVENT`), from the conversation page the room
 * opens with `?mark=`.
 * Opening a seat goes through `/api/tide/companion`, plan first, as on `/tide`
 * (jgwill/Miadi#714, jgwill/Miadi#737). It takes its place in the episode's root ceremony unless
 * another of the episode's open ceremonies is chosen (jgwill/Miadi#1197).
 */

import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import {
  CompanionCard,
  CompanionDialogue,
  CompanionOpener,
  sayMarks,
  seatLabel,
  type CompanionLink,
  type CompanionMarkTurn,
  type CompanionPlan,
  type CompanionPlaces,
  type CompanionReplyTurn,
  type CompanionTakeTurn,
  type CompanionThread,
} from "@miadi/companion-ui"
import type { CompanionFork } from "@miadi/companion-ui/node"
import { episodeFileUrl } from "../lib/episodeImage"
import { CHRONICLE_THEME } from "@miadi/episode-ui/chronicle-theme"
import { useSessionModels } from "@/components/tide/use-session-models"
import { companionTransport } from "@/components/companion/companion-transport"
import { RunningCompanionList, useRunningCompanions } from "@/components/companion/running-companions"
import { useCompanionPlaces, useMayOpenCompanion } from "@/components/companion/use-companion-door"
import { companionPaneHref } from "@/lib/companion-places"
import { TAKE_SPEAKER } from "../lib/takeSpeaker"
import { COMPANION_THEME, FONT_MONO, PALETTE } from "../lib/theme"
import { ArrowRight, ArrowUpRight, ArrowUpToLine, Mic } from "lucide-react"
import { MARK_EVENT, TALK_EVENT, WALK_EVENT, type MarkDetail, type WalkDetail } from "./EpisodeDiagrams"
import { ROW, ROW_CLASS } from "./Reference"
import { mountedPath } from "@/lib/public-mount"

export interface EpisodeCompanionProps {
  episode: string
  thread: CompanionThread
  /** The person may write: they hear takes and may open a seat. */
  mayWrite: boolean
  /** The companions this reader may start here: every one for a writer, those given to a person in an episode their seat opens. */
  startable: readonly string[]
  links: CompanionLink[]
  /** The factory's companions. The conversation shown is the first one's, the episode's own. */
  seats: readonly string[]
  /** False when the voice ledger could not be read for this page. */
  voicesRead?: boolean
  /** The room draws the episode's diagrams: a reply with steps can walk them there. */
  walkable?: boolean
  /** The drawings the room's board draws (file names in `diagrams/`): a mark on one of them can be opened there. */
  drawingFiles?: readonly string[]
}

/** Ask the room's board to open a mark's drawing on its thread (EpisodeDiagrams listens). */
function openMarkHere(episode: string) {
  return (turn: CompanionMarkTurn) => {
    const detail: MarkDetail = { episode, doc: turn.doc, id: turn.id }
    window.dispatchEvent(new CustomEvent(MARK_EVENT, { detail }))
  }
}

/** From the conversation page, the mark opens in the room, where the board is. */
function openMarkInRoom(episode: string) {
  return (turn: CompanionMarkTurn) => {
    window.location.href = mountedPath(`/chronicle/${encodeURIComponent(episode)}?mark=${encodeURIComponent(turn.id)}#diagrams`)
  }
}

/** A mark can be opened when the room's board draws its drawing. */
function onBoard(drawingFiles: readonly string[] | undefined) {
  const files = new Set(drawingFiles ?? [])
  return (turn: CompanionMarkTurn) => files.has(turn.drawing)
}

/** Ask the room's board to walk a reply's steps (EpisodeDiagrams listens). */
function walkHere(episode: string) {
  return (turn: CompanionReplyTurn) => {
    if (!turn.steps?.length) return
    const detail: WalkDetail = { episode, reply: { id: turn.id, at: turn.at, steps: turn.steps } }
    window.dispatchEvent(new CustomEvent(WALK_EVENT, { detail }))
  }
}

/** From the conversation page, the walk happens in the room, where the board is. */
function walkInRoom(episode: string) {
  return (turn: CompanionReplyTurn) => {
    window.location.href = mountedPath(`/chronicle/${encodeURIComponent(episode)}?walk=${encodeURIComponent(turn.id)}#diagrams`)
  }
}

function takeAudio(episode: string, mayWrite: boolean) {
  return (take: CompanionTakeTurn) => (mayWrite && take.audioPath ? episodeFileUrl(episode, take.audioPath) : null)
}

/** The same opener the card holds, for another place in the room (the diagrams, when no seat listens). */
export function EpisodeCompanionOpener({ episode, seats, onOpened, inRoom = true }: { episode: string; seats: readonly string[]; onOpened?: (plan: CompanionPlan) => void; inRoom?: boolean }) {
  // The models a session starts on, and with them Code Mode, as from the cockpit (jgwill/Miadi#1082).
  const models = useSessionModels()
  const found = useCompanionPlaces(episode)
  // In the room, the card that opens the Root Circle is down this same page.
  const places: CompanionPlaces | undefined = found && inRoom ? { ...found, roomHref: "#medicine-wheel" } : found
  return (
    <CompanionOpener
      transport={companionTransport}
      episode={episode}
      places={places}
      seats={seats}
      paneHref={companionPaneHref}
      onOpened={onOpened}
      models={models}
      theme={COMPANION_THEME}
      style={{ fontSize: 12.5 }}
    />
  )
}

/**
 * The companions that run in the episode, its own first and then those of its ceremonies, each with its phone
 * page and QR code, and at the end the opener. Both are for a person who may open a companion. The place's
 * other links stand between them: the first way a person meets leads to the companion that listens.
 */
function SeatWithRunning({ episode, seats, inRoom, children }: { episode: string; seats: readonly string[]; inRoom?: boolean; children?: ReactNode }) {
  const running = useRunningCompanions(useMayOpenCompanion() ? { episode } : null)
  return (
    <>
      <RunningCompanionList running={running} named dark className="mb-3" />
      {children}
      <EpisodeCompanionOpener episode={episode} seats={seats} inRoom={inRoom} />
    </>
  )
}

/** The room's card: the latest exchange, the way to the whole conversation, and for a writer the seat. */
export function EpisodeCompanionCard({ episode, thread, mayWrite, startable, links, seats, voicesRead = true, walkable = false, drawingFiles }: EpisodeCompanionProps) {
  // A person who may write talks with the companion in the board's dock, "Talk with Mia": this card
  // does not repeat the replies for them and points there. A reader, who has no dock, keeps the card
  // as the page's record (jgwill/Miadi#1225, H1 answered 2026-12-08).
  // Nor does a writer read "No conversation with a companion yet" over the companions that run in the
  // episode's ceremonies: with nothing said in the room itself, the card is the ways to them (jgwill/Miadi#1197).
  if (mayWrite && (walkable || thread.turns.length === 0)) {
    const name = seatLabel(seats[0] ?? "mia")
    return (
      <div id="companion" style={box}>
        <div style={heading}>{`Companion · ${name}`}</div>
        {walkable && <button
          type="button"
          className={`${ROW_CLASS} miadi-press`}
          onClick={() => window.dispatchEvent(new CustomEvent(TALK_EVENT, { detail: { episode } }))}
          title={`Talk with ${name}, on the drawings: your takes, ${name}'s replies and walks`}
          aria-label={`Talk with ${name}, on the drawings: open the conversation`}
          style={{ ...ROW, width: "100%", cursor: "pointer", font: "inherit", textAlign: "left", color: PALETTE.textDim }}
        >
          <Mic size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          <span style={{ flex: "1 1 auto", minWidth: 0, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            <span style={{ color: PALETTE.accent, fontWeight: 600 }}>Talk with {name}</span>, on the drawings
          </span>
          <span style={actionCell}>
            <ArrowUpToLine size={16} strokeWidth={1.9} aria-hidden />
          </span>
        </button>}
        <div style={{ marginTop: walkable ? 12 : 0 }}>
          <SeatWithRunning episode={episode} seats={startable}>
            <div style={{ marginBottom: 12 }}>
              {/* Where else the conversation and the seat are: the same places the reader's card links. */}
              {[...links, { href: `/chronicle/${encodeURIComponent(episode)}/companion`, label: "The whole conversation and its forks", external: false }].map((link) => {
                const inner = (
                  <>
                    <span style={{ flex: "1 1 auto", minWidth: 0, fontSize: 13, color: PALETTE.accent, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{link.label}</span>
                    <span style={actionCell}>
                      <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden />
                    </span>
                  </>
                )
                const look = { ...ROW, marginTop: 6, textDecoration: "none" }
                return link.external ? (
                  <a key={link.href} href={link.href} target="_blank" rel="noreferrer" className={`${ROW_CLASS} miadi-press`} style={look}>
                    {inner}
                  </a>
                ) : (
                  <Link key={link.href} href={link.href} className={`${ROW_CLASS} miadi-press`} style={look}>
                    {inner}
                  </Link>
                )
              })}
            </div>
          </SeatWithRunning>
        </div>
      </div>
    )
  }
  return (
    <div id="companion">
      <CompanionCard
        thread={thread}
        conversationHref={`/chronicle/${encodeURIComponent(episode)}/companion`}
        links={links}
        takeSpeaker={TAKE_SPEAKER}
        takeAudioUrl={takeAudio(episode, mayWrite)}
        theme={CHRONICLE_THEME}
        voicesRead={voicesRead}
        onWalk={walkable ? walkHere(episode) : undefined}
        onOpenMark={drawingFiles?.length ? openMarkHere(episode) : undefined}
        canOpenMark={onBoard(drawingFiles)}
        readerMarks={mayWrite}
        companionName={seatLabel(seats[0] ?? "mia")}
        title={`Companion · ${seatLabel(seats[0] ?? "mia")}`}
      >
        {startable.length > 0 ? <SeatWithRunning episode={episode} seats={startable} /> : null}
      </CompanionCard>
    </div>
  )
}

/** The action column of a row (skills/miadi-ui-signature, "Shapes"): 34 px at the right edge. */
const actionCell: CSSProperties = { flex: "0 0 auto", width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", color: PALETTE.accent }
const box: CSSProperties = { background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 15 }
const heading: CSSProperties = { fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.muted, marginBottom: 10 }

/** The conversation page: every turn with its playback, the seat, the forks it drove. */
export function EpisodeConversation({
  episode,
  thread,
  mayWrite,
  startable,
  links,
  seats,
  forks,
  takesWithheld,
  title,
  voicesRead = true,
  drawingFiles,
}: EpisodeCompanionProps & { forks: CompanionFork[]; takesWithheld: boolean; title: string }) {
  const fileHref = (path: string) => `/chronicle/${encodeURIComponent(episode)}?file=${encodeURIComponent(path)}`
  const who = seatLabel(seats[0] ?? "mia")
  const seatLinks = links.map((link) => (
      <a
        key={link.href}
        href={link.href}
        {...(link.external ? { target: "_blank", rel: "noreferrer" } : {})}
        style={{ display: "inline-flex", alignItems: "center", gap: 5, minHeight: 34, color: PALETTE.accent, fontSize: 13, textDecoration: "none" }}
      >
        {link.label}{link.external ? <ArrowUpRight aria-hidden size={14} strokeWidth={1.9} /> : <ArrowRight aria-hidden size={14} strokeWidth={1.9} />}
      </a>
  ))
  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "22px 16px 60px", display: "flex", flexDirection: "column", gap: 16 }}>
      <Link href={`/chronicle/${encodeURIComponent(episode)}`} style={{ fontSize: 12, color: PALETTE.muted }}>
        ‹ {title}
      </Link>
      <h1 style={{ margin: 0, fontSize: 24, color: PALETTE.text }}>Conversation with {who}</h1>
      <div style={{ fontSize: 13, color: PALETTE.textDim2 }}>
        {thread.takes > 0 && `${thread.takes} take${thread.takes === 1 ? "" : "s"} · `}
        {thread.replies} repl{thread.replies === 1 ? "y" : "ies"}
        {thread.marks > 0 && ` · ${sayMarks(thread, seatLabel(seats[0] ?? "mia"))}`}
        {thread.sessions.length > 0 && (
          <> · seat <span style={{ fontFamily: FONT_MONO }}>{thread.sessions.join(", ")}</span></>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
        <div style={{ flex: "3 1 520px", minWidth: 0 }}>
          {/* A writer reads beside this which companions run in the episode's ceremonies: the empty page speaks of its own only. */}
          {mayWrite && voicesRead && thread.turns.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: PALETTE.textDim2 }}>Nothing was said here yet. What is said with a companion in a ceremony is kept on that ceremony&apos;s page.</p>
          ) : (
            <CompanionDialogue
              thread={thread}
              initialTurns={16}
              takeSpeaker={TAKE_SPEAKER}
              takeAudioUrl={takeAudio(episode, mayWrite)}
              theme={CHRONICLE_THEME}
              voicesRead={voicesRead}
              onWalk={walkInRoom(episode)}
              onOpenMark={openMarkInRoom(episode)}
              canOpenMark={onBoard(drawingFiles)}
              readerMarks={mayWrite}
              companionName={seatLabel(seats[0] ?? "mia")}
              note={[
                takesWithheld ? `${TAKE_SPEAKER}'s takes are recordings, and recordings stay outside the room for readers who do not write in it. The replies ${who} voiced are shown.` : "",
                voicesRead ? "" : "The voices could not be read just now, so the replies may be incomplete. Reload in a moment.",
              ].filter(Boolean).join(" ") || undefined}
            />
          )}
        </div>
        <aside style={{ flex: "1 1 280px", minWidth: 260, maxWidth: 420, display: "flex", flexDirection: "column", gap: 14 }}>
          {(startable.length > 0 || links.length > 0) && (
            <div style={box}>
              <div style={heading}>The seat</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {startable.length > 0 ? <SeatWithRunning episode={episode} seats={startable} inRoom={false}>{seatLinks}</SeatWithRunning> : seatLinks}
              </div>
            </div>
          )}
          {forks.length > 0 && (
            <div style={box}>
              <div style={heading}>Forks the seat drove</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {forks.map((fork) => (
                  <div key={fork.name} style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "2px 10px", fontSize: 13 }}>
                    <span style={{ fontFamily: FONT_MONO, color: PALETTE.text }}>{fork.name}</span>
                    <Link href={fileHref(fork.brief)} style={{ color: PALETTE.accent }}>brief</Link>
                    {fork.report && <Link href={fileHref(fork.report)} style={{ color: PALETTE.accent }}>latest report</Link>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
