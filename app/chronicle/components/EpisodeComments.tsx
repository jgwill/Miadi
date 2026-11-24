"use client"

/**
 * The comments people published on this episode through the connector (`comment_on_episode`, and what
 * a Space published with `append_observation`): who said it, when, the words, and the moment of a
 * media file they point at. Comments on the whole episode come first, then each media file with its
 * comments in order of position. A moment plays here from its position, in a player that opens inside
 * its row. A comment its author also said in the episode's Root Circle links to that ceremony.
 *
 * Read from `GET …/episodes/<ref>/comments`, which answers comments to a signed-in reader who may
 * open the episode. Nothing is shown to a visitor, or for an episode that has no comment.
 * jgwill/Miadi#1093.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, AudioLines, ChevronDown, ChevronUp, CircleSlash, Clapperboard, Clock, MessagesSquare, Play, X } from "lucide-react"
import { formatWhen } from "@/lib/ceremony-view"
import { PALETTE, FONT_MONO, FONT_SANS } from "../lib/theme"
import { Card } from "./Card"
import { ROW, ROW_CLASS } from "./Reference"

interface Comment {
  id: string
  at: string
  text: string
  author: { person_id: string; name: string }
  client: string | null
  anchor: { media: string | null; at_seconds: number | null; until_seconds: number | null } | null
  /** The episode's media file the anchor names, when exactly one answers to it. */
  media: { path: string; name: string; kind: "audio" | "video"; url: string } | null
  /** How many of the episode's media files answer to the anchor's name. */
  media_matches?: number
  circle_turn: { ceremony_id: string; beat_id: string; circle_name?: string } | null
}

interface Answer {
  reader: { id: string; name: string } | null
  comments: Comment[]
}

/** How many comments the card shows before it folds the rest. */
const FOLD = 5

/** 105 → "1:45", 3725 → "1:02:05". */
function position(seconds: number): string {
  const whole = Math.floor(seconds)
  const h = Math.floor(whole / 3600)
  const m = Math.floor((whole % 3600) / 60)
  const s = String(whole % 60).padStart(2, "0")
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`
}

/** The media file a comment is filed under: the listed path, else the name its author stated. */
const fileOf = (comment: Comment): string | null => comment.media?.path ?? comment.anchor?.media ?? null

const ACTION = { display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto", width: 34, height: 34, borderRadius: 8, border: "none", color: PALETTE.accent } as const
const CUT_AT_START = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" } as const

/** The line that opens a media file's comments: what it is, its name, and its state when the episode does not hold it. */
function FileLine({ comment }: { comment: Comment }) {
  const file = fileOf(comment)
  if (!file) return null
  const held = comment.media !== null
  const Kind = !held ? CircleSlash : comment.media?.kind === "video" ? Clapperboard : AudioLines
  // Why the page cannot play it: the episode holds no file by this name, or more than one.
  const shared = (comment.media_matches ?? 0) > 1
  const state = shared ? `${comment.media_matches} files carry this name` : "not in this episode"
  return (
    <div data-comment-file={file} title={held ? file : shared ? `${file}: ${comment.media_matches} media files of this episode carry this name, so the page cannot tell which one` : `${file}: the episode holds no media file by this name`} style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0, fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>
      <Kind size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      <span className="miadi-facts" style={{ display: "flex", alignItems: "baseline", minWidth: 0 }}>
        {/* Cut at its start, so the file's own name shows; the whole path is in the title. */}
        <span style={{ ...CUT_AT_START, flex: "0 1 auto", color: PALETTE.textDim }}>{`\u200e${file}\u200e`}</span>
        {!held && <span style={{ flex: "0 0 auto" }}>{state}</span>}
      </span>
    </div>
  )
}

/** One comment's moment in its media file: the position, and the player that opens inside the row. */
function Moment({ comment, open, onToggle }: { comment: Comment; open: boolean; onToggle: () => void }) {
  const anchor = comment.anchor
  const file = fileOf(comment)
  if (!anchor || !file) return null
  const media = comment.media
  const at = anchor.at_seconds
  const span = at === null ? "the whole file" : anchor.until_seconds === null ? position(at) : `${position(at)}–${position(anchor.until_seconds)}`
  const where = at === null ? file : `${file} at ${span}`
  // The browser seeks to a Media Fragment (#t=start,end) by itself; onLoadedMetadata covers one that does not.
  const src = media ? `${media.url}${at === null ? "" : `#t=${at}${anchor.until_seconds === null ? "" : `,${anchor.until_seconds}`}`}` : null
  const seek = (element: HTMLMediaElement) => {
    if (at !== null && Math.abs(element.currentTime - at) > 1) element.currentTime = at
  }
  return (
    // One border holds the row and what it opens, and is gold while the player is open.
    <div
      className={ROW_CLASS}
      data-comment-moment={comment.id}
      title={where}
      style={{ display: "flex", flexDirection: "column", minWidth: 0, border: `1px solid ${open ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: ROW.borderRadius }}
    >
      <div style={{ ...ROW, border: "none" }}>
        <Clock size={15} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
        <span style={{ flex: "1 1 auto", minWidth: 0, fontFamily: FONT_MONO, fontSize: 12.5, fontWeight: 700, color: PALETTE.text }}>{span}</span>
        {media && (
          <button
            type="button"
            className="miadi-press"
            aria-expanded={open}
            aria-label={open ? "Close the player" : `Play ${where}`}
            title={open ? "Close the player" : `Play ${where}`}
            onClick={onToggle}
            style={ACTION}
          >
            {open ? <X size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} /> : <Play size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />}
          </button>
        )}
      </div>
      {open && src && (
        <div style={{ padding: "0 8px 8px" }}>
          {media?.kind === "video" ? (
            <video controls autoPlay playsInline preload="metadata" src={src} onLoadedMetadata={(e) => seek(e.currentTarget)} style={{ display: "block", width: "100%", maxHeight: 360, borderRadius: 8, background: "#000", colorScheme: "dark" }} />
          ) : (
            <audio controls autoPlay preload="metadata" src={src} onLoadedMetadata={(e) => seek(e.currentTarget)} style={{ display: "block", width: "100%", height: 36, colorScheme: "dark" }} />
          )}
        </div>
      )}
    </div>
  )
}

/** One comment: who, when, the words, its moment, and the ceremony it was also said in. */
function CommentBlock({ comment, open, onToggle }: { comment: Comment; open: boolean; onToggle: () => void }) {
  const when = formatWhen(comment.at)
  const circle = comment.circle_turn?.circle_name ?? "the Root Circle"
  return (
    <article data-comment={comment.id} style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, minWidth: 0 }}>
        <span title={comment.author.name} style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: FONT_SANS, fontSize: 13.5, fontWeight: 700, color: PALETTE.text }}>
          {comment.author.name}
        </span>
        <time dateTime={comment.at} title={when.full} style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>
          {when.label}
        </time>
      </div>
      {comment.client && (
        <div title={`Published through ${comment.client}`} style={{ marginTop: -4, fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          through {comment.client}
        </div>
      )}
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: PALETTE.textDim, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{comment.text}</p>
      <Moment comment={comment} open={open} onToggle={onToggle} />
      {comment.circle_turn && (
        <Link
          href={`/ceremony/${encodeURIComponent(comment.circle_turn.ceremony_id)}`}
          className={`${ROW_CLASS} miadi-press`}
          title={`Open the ceremony of ${circle}, where this comment was also said as a turn`}
          style={{ ...ROW, textDecoration: "none" }}
        >
          <MessagesSquare size={15} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
          <span style={{ flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>said in</span>
          {/* The circle's name is the link: it wraps on a narrow screen and is never cut. */}
          <span style={{ flex: "1 1 auto", minWidth: 0, padding: "4px 0", overflowWrap: "anywhere", fontSize: 12.5, fontWeight: 700, lineHeight: 1.3, color: PALETTE.accent }}>{circle}</span>
          <span style={ACTION}>
            <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          </span>
        </Link>
      )}
    </article>
  )
}

export function EpisodeComments({ episode }: { episode: string }) {
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [all, setAll] = useState(false)
  // One player at a time: opening a moment closes the one that was open.
  const [playing, setPlaying] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    fetch(`/api/chronicle/episodes/${encodeURIComponent(episode)}/comments`, { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Answer>) : null))
      .then((read) => {
        if (live && read) setAnswer(read)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [episode])

  // One recording at a time on the page. A moment that starts pauses the page's other players,
  // and a player that starts elsewhere closes the open moment.
  useEffect(() => {
    const onPlay = (event: Event) => {
      const started = event.target
      if (!(started instanceof HTMLMediaElement)) return
      if (!document.getElementById("comments")?.contains(started)) return setPlaying(null)
      document.querySelectorAll<HTMLMediaElement>("audio, video").forEach((other) => {
        if (other !== started && !other.paused) other.pause()
      })
    }
    document.addEventListener("play", onPlay, true)
    return () => document.removeEventListener("play", onPlay, true)
  }, [])

  if (!answer?.reader || answer.comments.length === 0) return null
  const folded = answer.comments.length - FOLD
  const shown = all || folded <= 0 ? answer.comments : answer.comments.slice(0, FOLD)
  // The door answers comments on the whole episode first, then by media file and position.
  // Each comment on the whole episode is a block, and so is each file with its comments.
  const blocks: { file: string | null; comments: Comment[] }[] = []
  for (const comment of shown) {
    const file = fileOf(comment)
    const last = blocks[blocks.length - 1]
    if (file !== null && last?.file === file) last.comments.push(comment)
    else blocks.push({ file, comments: [comment] })
  }
  const block = (comment: Comment) => <CommentBlock key={comment.id} comment={comment} open={playing === comment.id} onToggle={() => setPlaying((was) => (was === comment.id ? null : comment.id))} />

  return (
    <Card title="Comments" id="comments">
      <div data-comments={answer.comments.length} style={{ display: "flex", flexDirection: "column" }}>
        {blocks.map(({ file, comments }, index) => (
          <div key={comments[0].id} style={{ display: "flex", flexDirection: "column", gap: 10, ...(index > 0 ? { marginTop: 14, paddingTop: 14, borderTop: `1px solid ${PALETTE.border}` } : {}) }}>
            {file === null ? (
              block(comments[0])
            ) : (
              <>
                <FileLine comment={comments[0]} />
                {/* The rail keeps every comment of a file tied to the file's line, however far below it sits. */}
                <div data-comment-file-group={file} style={{ display: "flex", flexDirection: "column", gap: 18, marginLeft: 7, paddingLeft: 11, borderLeft: `2px solid ${PALETTE.border}` }}>
                  {comments.map(block)}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
      {folded > 0 && (
        <button
          type="button"
          className="miadi-press"
          aria-expanded={all}
          aria-label={all ? `Fold the comments to the first ${FOLD}` : `Show ${folded} more comment${folded === 1 ? "" : "s"}`}
          title={all ? `Fold the comments to the first ${FOLD}` : `Show ${folded} more comment${folded === 1 ? "" : "s"}`}
          onClick={() => {
            // Folding closes the open moment, so unfolding never starts a recording by itself.
            if (all) setPlaying(null)
            setAll((was) => !was)
          }}
          style={{ display: "inline-flex", alignItems: "center", gap: 7, marginTop: 14, minHeight: 34, padding: "5px 12px 5px 10px", borderRadius: 10, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", fontSize: 12, fontWeight: 700, color: PALETTE.textDim }}
        >
          {all ? <ChevronUp size={15} strokeWidth={1.9} color={PALETTE.accent} aria-hidden style={{ flex: "0 0 auto" }} /> : <ChevronDown size={15} strokeWidth={1.9} color={PALETTE.accent} aria-hidden style={{ flex: "0 0 auto" }} />}
          {all ? `Fold to the first ${FOLD}` : `${folded} more comment${folded === 1 ? "" : "s"}`}
        </button>
      )}
      <div style={{ marginTop: 14, fontSize: 11, lineHeight: 1.45, color: PALETTE.faint }}>
        Published through the Miadi connector, with <span style={{ fontFamily: FONT_MONO }}>comment_on_episode</span>. Read by the people signed in to Miadi who may open this episode.
      </div>
    </Card>
  )
}
