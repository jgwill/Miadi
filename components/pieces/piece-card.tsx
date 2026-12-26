"use client"

/**
 * One finished piece, a film or a piece of music, that plays where it stands (jgwill/Miadi#1430). The FILM and
 * MUSIC pages of the Chronicle and the top of an episode's page show it.
 *
 * It says what the record says and leaves out the rest: no maker is named when none is written, and a piece
 * with no stored file says so in place of a player. The order of a music card (who made it, the player, the
 * instruments, then the length and the key) follows what a musician asked for first.
 */

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react"
import Link from "next/link"
import { ArrowUpRight, ChevronDown, ChevronUp, CircleDashed, CircleDot, CircleX, Hand, Pause, Play, RefreshCw } from "lucide-react"
import type { PieceVersionView, PieceView } from "@/app/chronicle/lib/pieces"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { clock, languageName, makerLine } from "./words"

const ICON = { strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const GOLD_ROUND = { display: "flex", alignItems: "center", justifyContent: "center", width: 48, height: 48, flex: "0 0 auto", borderRadius: 999, border: "none", background: PALETTE.accent, color: PALETTE.bg, cursor: "pointer" } as const
/** The second a film shows before it is played. The first frame is often black. */
const STILL_AT = 2

/** One piece plays at a time on a page. */
function pauseTheOthers(playing: HTMLMediaElement) {
  document.querySelectorAll<HTMLMediaElement>("[data-piece-player]").forEach((media) => media !== playing && media.pause())
}

/**
 * The address a stored file plays from lasts a few minutes. When it ends during a pause, the player asks for a
 * new one once and goes on from the same second. A failure right after that is shown.
 */
function useRecovery(media: RefObject<HTMLMediaElement | null>, started: boolean) {
  const [failed, setFailed] = useState(false)
  const triedAt = useRef(0)
  const load = (from: number, thenPlay: boolean) => {
    const player = media.current
    if (!player) return
    player.addEventListener("loadedmetadata", () => {
      player.currentTime = from
      if (thenPlay) player.play().catch(() => {})
    }, { once: true })
    player.load()
  }
  return {
    failed,
    onError: () => {
      const now = Date.now()
      if (!started || now - triedAt.current < 30_000) return setFailed(true)
      triedAt.current = now
      load(media.current?.currentTime ?? 0, true)
    },
    again: () => {
      setFailed(false)
      triedAt.current = Date.now()
      load(0, started)
    },
  }
}

function DoesNotPlay({ onAgain }: { onAgain: () => void }) {
  return (
    <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 14, color: PALETTE.textDim }}>
      <CircleX size={16} {...ICON} style={{ flex: "0 0 auto", color: "var(--mw-south-ink, #ff7b72)" }} />
      It does not play now.
      <button type="button" className="miadi-press" onClick={onAgain} style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 34, padding: "4px 8px", border: "none", borderRadius: 8, color: PALETTE.accent, font: "inherit", fontWeight: 700 }}>
        <RefreshCw size={16} {...ICON} />
        Try again
      </button>
    </div>
  )
}

function FilmPlayer({ src, title, playNow }: { src: string; title: string; playNow: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const { failed, onError, again } = useRecovery(video, started)
  const start = () => {
    const player = video.current
    if (!player) return
    const fromTheStart = () => { player.currentTime = 0 }
    if (player.readyState > 0) fromTheStart()
    else player.addEventListener("loadedmetadata", fromTheStart, { once: true })
    setStarted(true)
    player.play().catch(() => {})
    player.focus({ preventScroll: true })
  }
  // A version chosen from the list is played by that press.
  useEffect(() => {
    if (playNow) start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div style={{ position: "relative", aspectRatio: "16 / 9", background: "#000" }}>
      <video
        ref={video}
        src={`${src}#t=${STILL_AT}`}
        data-piece-player
        aria-label={title}
        controls={started && !failed}
        playsInline
        preload="metadata"
        onPlay={(event) => pauseTheOthers(event.currentTarget)}
        onError={onError}
        style={{ display: "block", width: "100%", height: "100%", objectFit: "contain" }}
      />
      {!started && !failed && (
        <button type="button" className="miadi-press miadi-filled" onClick={start} title="Play" aria-label={`Play ${title}`} style={{ ...GOLD_ROUND, position: "absolute", left: 12, bottom: 12 }}>
          <Play size={20} {...ICON} fill="currentColor" />
        </button>
      )}
      {failed && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: PALETTE.canvas }}>
          <DoesNotPlay onAgain={again} />
        </div>
      )}
    </div>
  )
}

function MusicPlayer({ src, title, seconds, playNow }: { src: string; title: string; seconds?: number; playNow: boolean }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const [length, setLength] = useState(seconds ?? 0)
  const { failed, onError, again } = useRecovery(audio, started)
  const press = () => {
    const player = audio.current
    if (!player) return
    setStarted(true)
    if (player.paused) player.play().catch(() => {})
    else player.pause()
  }
  useEffect(() => {
    if (playNow) press()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
      <audio
        ref={audio}
        src={src}
        data-piece-player
        preload={seconds ? "none" : "metadata"}
        onPlay={(event) => { setPlaying(true); pauseTheOthers(event.currentTarget) }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => setAt(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => { if (Number.isFinite(event.currentTarget.duration)) setLength(event.currentTarget.duration) }}
        onError={onError}
      />
      {failed ? (
        <DoesNotPlay onAgain={again} />
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button type="button" className="miadi-press miadi-filled" onClick={press} title={playing ? "Pause" : "Play"} aria-label={`${playing ? "Pause" : "Play"} ${title}`} style={GOLD_ROUND}>
            {playing ? <Pause size={20} {...ICON} fill="currentColor" /> : <Play size={20} {...ICON} fill="currentColor" />}
          </button>
          <div style={{ flex: "1 1 auto", minWidth: 0 }}>
            <input
              type="range"
              min={0}
              max={length || 1}
              step={1}
              value={Math.min(at, length || 1)}
              disabled={!length}
              aria-label={`Where ${title} plays`}
              aria-valuetext={`${clock(at)} of ${clock(length)}`}
              onChange={(event) => {
                const to = Number(event.currentTarget.value)
                setAt(to)
                if (audio.current) audio.current.currentTime = to
              }}
              style={{ display: "block", width: "100%", height: 34, margin: 0, accentColor: PALETTE.accent, colorScheme: "dark", cursor: "pointer" }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.textDim }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {playing && <CircleDot size={15} {...ICON} style={{ flex: "0 0 auto", color: "#6cc28a" }} />}
                {started ? clock(at) : ""}
                {playing && <span className="sr-only">playing</span>}
              </span>
              <span>{length ? clock(length) : ""}</span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

const FACTS = { display: "flex", flexWrap: "wrap", alignItems: "center", fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.faint } as const

/** One name and what it holds, in the opened part. */
function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div style={{ marginTop: 10 }}>
      <dt style={{ fontSize: 12.5, color: PALETTE.faint }}>{name}</dt>
      <dd style={{ margin: "2px 0 0", fontSize: 14, lineHeight: 1.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{children}</dd>
    </div>
  )
}

function VersionLine({ version, playing, onPlay }: { version: PieceVersionView; playing: boolean; onPlay: () => void }) {
  const name = version.version ?? (version.inForce ? "This one" : "An earlier one")
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 34 }}>
      <span className="miadi-facts" style={{ ...FACTS, flex: "1 1 auto", minWidth: 0, color: PALETTE.textDim }}>
        <span>{name}</span>
        {version.inForce && <span>in force</span>}
        {version.seconds && <span>{clock(version.seconds)}</span>}
        {version.watchedBy && <span>watched by {version.watchedBy}</span>}
        {!version.src && <span>not stored</span>}
      </span>
      {version.src && !playing && (
        <button type="button" className="miadi-press" onClick={onPlay} title={`Play ${name}`} aria-label={`Play ${name}`} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, flex: "0 0 auto", border: "none", borderRadius: 8, color: PALETTE.accent }}>
          <Play size={16} {...ICON} />
        </button>
      )}
    </li>
  )
}

export function PieceCard({ piece }: { piece: PieceView }) {
  const [open, setOpen] = useState(false)
  // The version in the player: the one in force, until another is chosen from the list.
  const [chosen, setChosen] = useState<number | null>(null)
  const details = useId()
  const current = piece.versions[chosen ?? 0]!
  const music = piece.kind === "music"
  const maker = makerLine(piece)
  const player = current.src
    ? music
      ? <MusicPlayer key={current.address} src={current.src} title={piece.title} seconds={current.seconds} playNow={chosen !== null} />
      : <FilmPlayer key={current.address} src={current.src} title={piece.title} playNow={chosen !== null} />
    : null
  // One version with no name and no watcher has nothing to say for itself.
  const tellsVersions = piece.versions.length > 1 || Boolean(current.watchedBy)
  const hasMore = tellsVersions || Boolean(piece.href || piece.tempo)

  return (
    <article style={{ minWidth: 0, overflow: "hidden", border: `1px solid ${PALETTE.border}`, borderRadius: 10, background: PALETTE.card }}>
      {!music && player}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, lineHeight: 1.3, color: PALETTE.text, overflowWrap: "anywhere" }}>{piece.title}</h3>
        {maker && <div style={{ fontSize: 14, lineHeight: 1.45, color: PALETTE.textDim }}>{maker}</div>}
        {music && player}
        {piece.instruments.length > 0 && <div style={{ fontSize: 15, color: PALETTE.text }}>{piece.instruments.join(", ")}</div>}
        <div className="miadi-facts" style={FACTS}>
          {piece.episode && (
            <Link href={`/chronicle/${encodeURIComponent(piece.episode.name)}#${piece.kind}`} title={piece.episode.title} style={{ display: "inline-flex", alignItems: "center", minHeight: 34, color: PALETTE.accent }}>
              episode {piece.episode.number ?? piece.episode.name}
            </Link>
          )}
          {!piece.episode && current.version && <span>{current.version}</span>}
          {current.seconds && !(music && current.src) && <span>{clock(current.seconds)}</span>}
          {piece.key && <span>{piece.key}</span>}
          {piece.language && <span>{languageName(piece.language)}</span>}
        </div>
        {!current.src && (
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 14, color: PALETTE.textDim }}>
            <CircleDashed size={16} {...ICON} style={{ flex: "0 0 auto", color: PALETTE.faint }} />
            not stored yet
          </div>
        )}
        {piece.boundary && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 7, fontSize: 14, lineHeight: 1.45, color: PALETTE.textDim }}>
            <Hand size={16} {...ICON} style={{ flex: "0 0 auto", marginTop: 2, color: PALETTE.faint }} />
            {piece.boundary}
          </div>
        )}
      </div>
      {hasMore && (
        <div style={{ borderTop: `1px solid ${PALETTE.border}` }}>
          <button type="button" className="miadi-press" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={details} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 44, padding: "0 14px", border: "none", color: PALETTE.textDim, font: "inherit", fontSize: 14, textAlign: "left" }}>
            {open ? <ChevronUp size={16} {...ICON} /> : <ChevronDown size={16} {...ICON} />}
            {open ? "Less" : "More"}
            <span className="sr-only"> about {piece.title}</span>
          </button>
          <dl id={details} hidden={!open} style={{ margin: 0, padding: "0 14px 14px" }}>
            {tellsVersions && (
              <Fact name={piece.versions.length > 1 ? "Versions" : "Version"}>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {piece.versions.map((version, i) => (
                    <VersionLine key={version.address ?? version.version ?? i} version={version} playing={i === (chosen ?? 0)} onPlay={() => setChosen(i)} />
                  ))}
                </ul>
              </Fact>
            )}
            {piece.tempo && <Fact name="Tempo">{piece.tempo}</Fact>}
            {piece.href && (
              <Fact name="Address">
                <a href={piece.href} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.accent }}>
                  {piece.href.replace(/^https?:\/\//, "")}
                  <ArrowUpRight size={15} {...ICON} />
                </a>
              </Fact>
            )}
          </dl>
        </div>
      )}
    </article>
  )
}

/** The cards of one kind, one column on a phone. */
export function PieceGrid({ pieces }: { pieces: PieceView[] }) {
  return (
    <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", alignItems: "start" }}>
      {pieces.map((piece) => <PieceCard key={`${piece.episode?.name ?? ""}/${piece.name ?? ""}/${piece.versions[0]?.address ?? piece.title}`} piece={piece} />)}
    </div>
  )
}
