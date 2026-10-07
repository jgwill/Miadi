"use client"

/**
 * An episode's pictures and made media in its room (jgwill/Miadi#743): the cover
 * under the title with a discreet credit, the Images card grouped by what each
 * picture is for, and the Deep Diver notebooks the episode cites.
 *
 * Every picture opens in the room's files viewer (`?file=`), where its record is
 * read and, for a writer, described or made the cover.
 */

import Link from "next/link"
import type { EpisodeMediaRole } from "@miadi/episodic-memory-schema"
import type { EpisodeMediaView, RoomImageView, RoomNotebookView } from "../lib/episodeMedia"
import { PALETTE, FONT_MONO } from "../lib/theme"

function fileHref(episode: string, path: string): string {
  return `/chronicle/${encodeURIComponent(episode)}?file=${encodeURIComponent(path)}`
}

function nameOf(image: RoomImageView): string {
  return image.record?.caption ?? image.path.split("/").pop() ?? image.path
}

function altOf(image: RoomImageView): string {
  return image.record?.alt ?? image.record?.caption ?? image.path
}

/** The episode's face, under its title. The credit sits at the bottom, small. */
export function CoverBanner({ episode, cover }: { episode: string; cover: RoomImageView }) {
  return (
    <figure data-cover={cover.path} style={{ margin: "16px 0 0", display: "flex", flexDirection: "column", gap: 6 }}>
      <Link href={fileHref(episode, cover.path)} style={{ display: "block", borderRadius: 10, overflow: "hidden", border: `1px solid ${PALETTE.border}`, background: PALETTE.cardAlt }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cover.url} alt={altOf(cover)} style={{ display: "block", width: "100%", maxHeight: 420, objectFit: "cover" }} />
      </Link>
      {(cover.record?.caption || cover.credit) && (
        <figcaption style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "2px 12px", fontSize: 12.5 }}>
          {cover.record?.caption && <span style={{ color: PALETTE.textDim }}>{cover.record.caption}</span>}
          {cover.credit && <span data-credit style={{ fontSize: 11.5, color: PALETTE.muted }}>{cover.credit}</span>}
        </figcaption>
      )}
    </figure>
  )
}

const ROLE_ORDER: EpisodeMediaRole[] = ["cover", "map", "still", "illustration", "photo", "screenshot", "other"]
const ROLE_LABEL: Record<EpisodeMediaRole, string> = {
  cover: "Cover",
  map: "Maps",
  still: "Stills",
  illustration: "Illustrations",
  photo: "Photos",
  screenshot: "Screenshots",
  other: "Other images",
}

/** Every picture in the room, grouped by what it is for. */
export function ImagesCard({ episode, images, coverPath }: { episode: string; images: RoomImageView[]; coverPath?: string }) {
  if (images.length === 0) return null
  const groups = ROLE_ORDER.map((role) => ({ role, items: images.filter((image) => image.role === role) })).filter((g) => g.items.length)
  return (
    <div data-images={images.length} style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 15, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.muted }}>Images</div>
      {groups.map(({ role, items }) => (
        <div key={role} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {groups.length > 1 && <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.textDim }}>{ROLE_LABEL[role]}</div>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
            {items.map((image) => (
              <Link key={image.path} href={fileHref(episode, image.path)} title={image.credit ?? undefined} style={{ display: "flex", flexDirection: "column", gap: 4, color: PALETTE.textDim, textDecoration: "none" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={altOf(image)}
                  loading="lazy"
                  decoding="async"
                  style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 6, border: `1px solid ${image.path === coverPath ? PALETTE.accent : PALETTE.border}` }}
                />
                <span style={{ fontSize: 11, lineHeight: 1.35, overflowWrap: "anywhere" }}>
                  {image.path === coverPath ? "Cover · " : ""}
                  {nameOf(image)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function minutes(seconds?: number): string | null {
  if (!seconds || !Number.isFinite(seconds)) return null
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}:${String(s).padStart(2, "0")}`
}

/** The notebooks the episode cites, with the media each one made. */
export function NotebooksCard({ episode, notebooks }: { episode: string; notebooks: RoomNotebookView[] }) {
  if (notebooks.length === 0) return null
  return (
    <div data-notebooks={notebooks.length} style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 15, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.muted }}>Notebooks</div>
      {notebooks.map((notebook) => (
        <div key={notebook.id} data-notebook={notebook.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 700, color: PALETTE.text }}>notebook {notebook.id.slice(0, 8)}</span>
            {notebook.url && (
              <a href={notebook.url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: PALETTE.accent }}>
                open in Gemini Notebook
              </a>
            )}
          </div>
          {notebook.items.map((item) =>
            item.kind === "infographic" ? (
              <Link key={item.path} href={fileHref(episode, item.path)} style={{ display: "flex", flexDirection: "column", gap: 4, color: PALETTE.textDim, textDecoration: "none" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.url} alt={`Infographic: ${item.title}`} loading="lazy" decoding="async" style={{ width: "100%", borderRadius: 6, border: `1px solid ${PALETTE.border}` }} />
                <span style={{ fontSize: 11.5 }}>Infographic · {item.title}</span>
              </Link>
            ) : item.kind === "video" ? (
              <div key={item.path} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <video controls preload="metadata" playsInline src={item.url} style={{ width: "100%", maxHeight: 420, borderRadius: 6, background: "#000" }} />
                <span style={{ fontSize: 11.5, color: PALETTE.textDim }}>
                  Video overview · {item.title}
                  {minutes(item.durationSeconds) ? ` · ${minutes(item.durationSeconds)}` : ""}
                </span>
              </div>
            ) : item.kind === "audio" ? (
              <div key={item.path} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <audio controls preload="metadata" src={item.url} style={{ width: "100%" }} />
                <span style={{ fontSize: 11.5, color: PALETTE.textDim }}>Audio overview · {item.title}</span>
              </div>
            ) : (
              <Link key={item.path} href={fileHref(episode, item.path)} style={{ fontSize: 12, color: PALETTE.textDim, fontFamily: FONT_MONO, overflowWrap: "anywhere" }}>
                {item.kind === "report" ? "Report · " : ""}
                {item.title}
              </Link>
            ),
          )}
          {(notebook.sources.length > 0 || notebook.madeBy) && (
            <div style={{ fontSize: 11, color: PALETTE.textDim, lineHeight: 1.45 }}>
              {notebook.sources.length > 0 && `Made from ${notebook.sources.length} source${notebook.sources.length === 1 ? "" : "s"}`}
              {notebook.sources.length > 0 && notebook.madeBy && " · "}
              {notebook.madeBy && `by ${notebook.madeBy}`}
            </div>
          )}
          {notebook.readme && (
            <Link href={fileHref(episode, notebook.readme)} style={{ fontSize: 11, color: PALETTE.textDim, fontFamily: FONT_MONO, overflowWrap: "anywhere" }}>
              {notebook.readme}
            </Link>
          )}
        </div>
      ))}
    </div>
  )
}

export type { EpisodeMediaView }
