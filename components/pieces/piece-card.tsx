"use client"

/**
 * One finished piece, a film, a piece of music or a narration, that plays where it stands (jgwill/Miadi#1430). The
 * FILM and MUSIC pages of the Chronicle, the top of an episode's page, a turn and a diary page show it.
 *
 * It says what the record says and leaves out the rest: no maker is named when none is written, and a piece
 * with no stored file says so in place of a player. The order of a music card (who made it, the player, the
 * instruments, then the length and the key) follows what a musician asked for first.
 */

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react"
import Link from "next/link"
import { Archive, ArrowUpRight, BookText, ChevronDown, ChevronUp, ArrowRight, CircleCheck, CircleDashed, CircleDot, CircleX, Hand, LoaderCircle, LogIn, Pause, Play, RefreshCw, SquarePlay, type LucideIcon } from "lucide-react"
import type { PieceVersionView, PieceView } from "@/app/chronicle/lib/pieces"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { recovering, type Trouble } from "./recovery"
import { clock, languageName, makerLine } from "./words"

const ICON = { strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const GOLD_ROUND = { display: "flex", alignItems: "center", justifyContent: "center", width: 48, height: 48, flex: "0 0 auto", borderRadius: 999, border: "none", background: PALETTE.accent, color: PALETTE.bg, cursor: "pointer" } as const
/** The second a film shows before it is played. The first frame is often black. */
const STILL_AT = 2

/** One piece plays at a time on a page. */
function pauseTheOthers(playing: HTMLMediaElement) {
  document.querySelectorAll<HTMLMediaElement>("[data-piece-player]").forEach((media) => media !== playing && media.pause())
}

/** What is wrong with a player, or null, and the person's own press to try again (`recovery.ts`). */
function useRecovery(media: RefObject<HTMLMediaElement | null>) {
  const [trouble, setTrouble] = useState<Trouble | null>(null)
  const watch = useRef<ReturnType<typeof recovering> | null>(null)
  useEffect(() => {
    if (!media.current) return
    watch.current = recovering(media.current, setTrouble)
    return watch.current.end
  }, [media])
  return { trouble, again: () => watch.current?.again() }
}

const PRESS = { display: "flex", alignItems: "center", gap: 6, minHeight: 34, padding: "4px 8px", borderRadius: 8, color: PALETTE.accent, fontWeight: 700 } as const

function DoesNotPlay({ trouble, onAgain }: { trouble: Trouble; onAgain: () => void }) {
  return (
    <div role="status" style={{ fontSize: 14, color: PALETTE.textDim }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        <CircleX size={16} {...ICON} style={{ flex: "0 0 auto", marginTop: 2, color: "var(--mw-south-ink, #ff7b72)" }} />
        {trouble.say}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", marginLeft: -8 }}>
        {/* A tab of its own, so this page keeps the second the piece stopped at. */}
        {trouble.signIn && (
          <Link href="/me" target="_blank" className="miadi-press" style={PRESS}>
            <LogIn size={16} {...ICON} />
            Sign in
            <ArrowUpRight size={14} {...ICON} />
            <span className="sr-only">, in a new tab</span>
          </Link>
        )}
        {trouble.open && (
          <button type="button" className="miadi-press" onClick={onAgain} style={{ border: "none", font: "inherit", ...PRESS, ...(trouble.signIn ? { color: PALETTE.textDim, fontWeight: 400 } : {}) }}>
            <RefreshCw size={16} {...ICON} />
            {trouble.open}
          </button>
        )}
      </div>
    </div>
  )
}

function FilmPlayer({ src, title, playNow }: { src: string; title: string; playNow: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  // Until its picture is here. A browser that stops reading before a press (a phone that saves data) may never
  // bring it, so the mark then goes away by itself.
  const [reading, setReading] = useState(true)
  const seen = () => setReading(false)
  const stopped = () => window.setTimeout(seen, 3000)
  useEffect(() => {
    const player = video.current
    if (!player) return
    if (player.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) seen()
    else if (player.networkState === HTMLMediaElement.NETWORK_IDLE) stopped()
  }, [])
  const { trouble, again } = useRecovery(video)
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
        controls={started && !trouble}
        playsInline
        preload="metadata"
        onPlay={(event) => pauseTheOthers(event.currentTarget)}
        onLoadedData={seen}
        onSuspend={stopped}
        style={{ display: "block", width: "100%", height: "100%", objectFit: "contain" }}
      />
      {reading && !started && !trouble && (
        <div role="status" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: PALETTE.textDim, pointerEvents: "none" }}>
          <LoaderCircle size={24} {...ICON} className="motion-safe:animate-spin" />
          <span className="sr-only">The picture is loading.</span>
        </div>
      )}
      {!started && !trouble && (
        <button type="button" className="miadi-press miadi-filled" onClick={start} title="Play" aria-label={`Play ${title}`} style={{ ...GOLD_ROUND, position: "absolute", left: 12, bottom: 12 }}>
          <Play size={20} {...ICON} fill="currentColor" />
        </button>
      )}
      {trouble && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 14, background: PALETTE.canvas }}>
          <DoesNotPlay trouble={trouble} onAgain={again} />
        </div>
      )}
    </div>
  )
}

function MusicPlayer({ src, title, seconds, playNow }: { src: string; title: string; seconds?: number; playNow: boolean }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  // True once it is heard: a press on a slow line plays nothing for a moment.
  const [heard, setHeard] = useState(false)
  const [at, setAt] = useState(0)
  const [length, setLength] = useState(seconds ?? 0)
  const { trouble, again } = useRecovery(audio)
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
        onPlaying={() => setHeard(true)}
        onWaiting={() => setHeard(false)}
        onPause={() => { setPlaying(false); setHeard(false) }}
        onEnded={() => { setPlaying(false); setHeard(false) }}
        onTimeUpdate={(event) => setAt(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => { if (Number.isFinite(event.currentTarget.duration)) setLength(event.currentTarget.duration) }}
      />
      {trouble ? (
        <DoesNotPlay trouble={trouble} onAgain={again} />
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
                {playing && (heard ? <CircleDot size={15} {...ICON} style={{ flex: "0 0 auto", color: "#6cc28a" }} /> : <LoaderCircle size={15} {...ICON} className="motion-safe:animate-spin" />)}
                {started ? clock(at) : ""}
                {playing && <span className="sr-only">{heard ? "playing" : "loading"}</span>}
              </span>
              <span>{length ? clock(length) : ""}</span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/** A film with no stored file keeps the place its picture will take, so the cards of a row stand alike. */
function NotStored({ film }: { film: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 14, color: PALETTE.textDim, ...(film ? { justifyContent: "center", aspectRatio: "16 / 9", background: PALETTE.canvas } : {}) }}>
      <CircleDashed size={16} {...ICON} style={{ flex: "0 0 auto", color: PALETTE.faint }} />
      not stored yet
    </div>
  )
}

const FACTS = { display: "flex", flexWrap: "wrap", alignItems: "center", fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.faint } as const

/** A state among the facts: its sign and its words. It stands inside a fact of its own, which carries the dot. */
function Told({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return <span style={{ whiteSpace: "nowrap" }}><Icon size={14} strokeWidth={1.9} aria-hidden style={{ display: "inline-block", verticalAlign: "-2px", marginRight: 5 }} />{children}</span>
}

/** One name and what it holds, in the opened part. */
function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div style={{ marginTop: 10 }}>
      <dt style={{ fontSize: 12.5, color: PALETTE.faint }}>{name}</dt>
      <dd style={{ display: "flex", alignItems: "center", minHeight: 34, margin: 0, fontSize: 14, lineHeight: 1.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{children}</dd>
    </div>
  )
}

/** One version of the piece. Its button plays it from its start, also when it is the one in the player. */
function VersionLine({ version, only, shown, onPlay }: { version: PieceVersionView; only: boolean; shown: boolean; onPlay: () => void }) {
  const name = version.version ?? (version.inForce ? "This one" : "An earlier one")
  const does = `Play ${name}`
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 34 }}>
      <div style={{ flex: "1 1 auto", minWidth: 0 }}>
        <div className="miadi-facts" style={{ ...FACTS, color: PALETTE.textDim }}>
          <span>{name}</span>
          {version.inForce && <span><Told icon={CircleCheck}>in force</Told></span>}
          {shown && !only && version.src && <span><Told icon={SquarePlay}>in the player</Told></span>}
          {version.seconds !== undefined && !only && <span>{clock(version.seconds)}</span>}
          {!version.src && <span><Told icon={CircleDashed}>not stored</Told></span>}
        </div>
        {version.watchedBy && <div style={{ fontSize: 12.5, color: PALETTE.faint }}>watched by {version.watchedBy}</div>}
      </div>
      {version.src && !only && (
        <button type="button" className="miadi-press" onClick={onPlay} title={does} aria-label={does} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, flex: "0 0 auto", border: "none", borderRadius: 8, color: PALETTE.accent }}>
          <Play size={16} {...ICON} fill="currentColor" />
        </button>
      )}
    </li>
  )
}

export function PieceCard({ piece }: { piece: PieceView }) {
  const [open, setOpen] = useState(false)
  // The version in the player: the one in force, until another is chosen from the list.
  const [chosen, setChosen] = useState<number | null>(null)
  // Counts the choices: each one gives a new player, which starts by itself.
  const [take, setTake] = useState(0)
  const details = useId()
  const current = piece.versions[chosen ?? 0]!
  // The list starts with the version in force, except when words named one: then that one is first.
  const earlier = !current.inForce && piece.versions.some((version) => version.inForce)
  const audio = piece.kind !== "film"
  const maker = makerLine(piece)
  const player = current.src
    ? audio
      ? <MusicPlayer key={take} src={current.src} title={piece.title} seconds={current.seconds} playNow={chosen !== null} />
      : <FilmPlayer key={take} src={current.src} title={piece.title} playNow={chosen !== null} />
    : <NotStored film={!audio} />
  // One version with no name and no watcher has nothing to say for itself.
  const tellsVersions = piece.versions.length > 1 || Boolean(current.watchedBy)
  const hasMore = tellsVersions || Boolean(piece.href || piece.tempo)

  return (
    <article style={{ minWidth: 0, overflow: "hidden", border: `1px solid ${PALETTE.border}`, borderRadius: 10, background: PALETTE.card }}>
      {!audio && player}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, lineHeight: 1.3, color: PALETTE.text, overflowWrap: "anywhere" }}>{piece.title}</h3>
        {maker && <div style={{ fontSize: 14, lineHeight: 1.45, color: PALETTE.textDim }}>{maker}</div>}
        {audio && player}
        {piece.instruments.length > 0 && <div style={{ fontSize: 15, color: PALETTE.textStrong }}>{piece.instruments.join(", ")}</div>}
        <div className="miadi-facts" style={FACTS}>
          {/* The link is 34 px tall to press and takes the height of the line it stands in. */}
          {piece.episode && (
            <Link href={`/chronicle/${encodeURIComponent(piece.episode.name)}${piece.kind === "film" || piece.kind === "music" ? `#${piece.kind}` : ""}`} title={piece.episode.title} className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 5, minHeight: 34, margin: "-8px 0", borderRadius: 6, color: PALETTE.accent }}>
              episode {piece.episode.number ?? piece.episode.name}
              <ArrowRight size={14} {...ICON} />
            </Link>
          )}
          {/* Named when it is not the one in force: a turn may speak about an earlier version. */}
          {earlier ? (
            <span style={{ color: PALETTE.textDim }}><Told icon={Archive}>{current.version ? `${current.version}, an earlier version` : "an earlier version"}</Told></span>
          ) : (!piece.episode || chosen !== null) && current.version && <span>{current.version}</span>}
          {current.seconds && !(audio && current.src) && <span>{clock(current.seconds)}</span>}
          {piece.key && <span>{piece.key}</span>}
          {piece.language && <span>{languageName(piece.language)}</span>}
        </div>
        {piece.boundary && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 7, fontSize: 14, lineHeight: 1.45, color: PALETTE.text }}>
            <Hand size={16} {...ICON} style={{ flex: "0 0 auto", marginTop: 2, color: PALETTE.textDim }} />
            {piece.boundary}
          </div>
        )}
        {/* The book of the version in the player. A tab of its own, so the film keeps its place. */}
        {current.book && (
          <a href={current.book} target="_blank" rel="noopener" className="miadi-press miadi-row" style={{ display: "flex", alignItems: "center", gap: 9, minHeight: 44, marginTop: 4, padding: "3px 3px 3px 10px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, fontSize: 15, fontWeight: 700, color: PALETTE.accent }}>
            <BookText size={17} {...ICON} />
            <span style={{ flex: "1 1 auto", minWidth: 0 }}>
              Read its book
              <span className="sr-only">, {piece.title}, in a new tab</span>
            </span>
            <span style={{ display: "flex", justifyContent: "center", width: 34, flex: "0 0 auto" }}><ArrowUpRight size={16} {...ICON} /></span>
          </a>
        )}
      </div>
      {hasMore && (
        <div style={{ borderTop: `1px solid ${PALETTE.border}` }}>
          <button type="button" className="miadi-press" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={details} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 44, padding: "0 14px", border: "none", color: PALETTE.textDim, font: "inherit", fontSize: 14, textAlign: "left", outlineOffset: -3 }}>
            {open ? <ChevronUp size={16} {...ICON} /> : <ChevronDown size={16} {...ICON} />}
            {open ? "Less" : piece.versions.length > 1 ? `More, and ${piece.versions.length} versions` : "More"}
            <span className="sr-only"> about {piece.title}</span>
          </button>
          <dl id={details} hidden={!open} style={{ margin: 0, padding: "0 14px 14px" }}>
            {tellsVersions && (
              <Fact name={piece.versions.length > 1 ? "Versions" : "Version"}>
                <ul style={{ flex: "1 1 auto", minWidth: 0, listStyle: "none", margin: 0, padding: 0 }}>
                  {piece.versions.map((version, i) => (
                    <VersionLine key={version.address ?? version.version ?? i} version={version} only={piece.versions.length === 1} shown={i === (chosen ?? 0)} onPlay={() => { setChosen(i); setTake(take + 1) }} />
                  ))}
                </ul>
              </Fact>
            )}
            {piece.tempo && <Fact name="Tempo">{piece.tempo}</Fact>}
            {piece.href && (
              <Fact name="Address">
                {/* One line, cut at its start: the end is what tells two addresses apart. A tab of its own, because a
                    person may be writing on this page. */}
                <a href={piece.href} target="_blank" rel="noreferrer" title={piece.href} className="miadi-press" style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", minWidth: 0, minHeight: 34, borderRadius: 6, fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.accent }}>
                  <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }}><bdi>{piece.href.replace(/^https?:\/\//, "")}</bdi></span>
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

/** The cards of one kind, one column on a phone. A card alone is wider. `under` is what a page adds below each card, by its place in the list. */
export function PieceGrid({ pieces, under }: { pieces: PieceView[]; under?: (index: number) => ReactNode }) {
  return (
    <div style={{ display: "grid", gap: 14, gridTemplateColumns: pieces.length === 1 ? "minmax(0, 640px)" : "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", alignItems: "start" }}>
      {pieces.map((piece, i) => (
        <div key={`${piece.episode?.name ?? ""}/${piece.name ?? ""}/${piece.versions[0]?.address ?? piece.title}`} style={{ minWidth: 0 }}>
          <PieceCard piece={piece} />
          {under?.(i)}
        </div>
      ))}
    </div>
  )
}
