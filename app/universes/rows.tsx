"use client"

/**
 * The rows of the universes' pages (jgwill/Miadi#1264). The row's shape and the
 * address row live in a client file, so a page rendered on the server names what
 * a row is about with a word, and its icon is chosen here.
 */

import Link from "next/link"
import { ArrowUpRight, BookOpen, Globe, Library, Orbit, ScrollText, Users, type LucideIcon } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { ROW, ROW_CLASS, Reference } from "@/app/chronicle/components/Reference"

export type About = "universe" | "series" | "episode" | "chronicle"
const ICONS: Record<About, LucideIcon> = { universe: Orbit, series: Library, episode: BookOpen, chronicle: ScrollText }

/** Who reads an episode, with the glyphs `/research` uses for the same two. */
const READERS = {
  public: { Icon: Globe, word: "public", said: "Public" },
  community: { Icon: Users, word: "readers", said: "For the readers of this universe" },
} as const

/**
 * One thing one can open, the whole row the link: its kind at the left, its name
 * in gold, the arrow. `kind` is left out where every row is one. `audience` says
 * who reads it, with its glyph. `note` is a line under the name, for what would
 * otherwise take the name's room on a phone. The label says all of it aloud.
 */
export function OpenRow({ href, about, kind, name, audience, note, label }: { href: string; about: About; kind?: string; name: string; audience?: "public" | "community"; note?: string; label: string }) {
  const Icon = ICONS[about]
  const readers = audience && READERS[audience]
  const said = [label, readers?.said, note].filter(Boolean).join(". ")
  return (
    <Link href={href} className={`${ROW_CLASS} miadi-press`} title={said} aria-label={said} style={{ ...ROW, textDecoration: "none" }}>
      <Icon size={15} strokeWidth={1.9} aria-hidden color={PALETTE.textDim} style={{ flex: "0 0 auto" }} />
      {kind && <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.textDim, flex: "0 0 auto" }}>{kind}</span>}
      <span style={{ flex: "1 1 auto", minWidth: 0, padding: note ? "5px 0" : 0, lineHeight: 1.4 }}>
        <span style={{ display: "block", fontSize: 13, color: PALETTE.accent, overflowWrap: "anywhere" }}>{name}</span>
        {note && <span style={{ display: "block", fontSize: 12, color: PALETTE.faint }}>{note}</span>}
      </span>
      {readers && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: PALETTE.faint, flex: "0 0 auto" }}>
          <readers.Icon size={14} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          {readers.word}
        </span>
      )}
      <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>
        <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} />
      </span>
    </Link>
  )
}

/** The address of what the page shows, to copy into a message or a text. */
export function UniverseAddress({ address, about }: { address: string; about: About }) {
  return <Reference address={address} kind={about} icon={ICONS[about]} copies="address" />
}
