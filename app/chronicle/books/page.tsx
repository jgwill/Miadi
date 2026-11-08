/**
 * The story shelf — every published book, including the ones no episode claims
 * (jgwill/Miadi#592).
 *
 * `linkStoryForms` attaches a story to an episode by the number in its filename,
 * and skips every entry that carries none. That is correct for the episode seam
 * and insufficient as the only door: four entries on today's shelf — a finished
 * story among them — would be reachable from nowhere. This page is the shelf's
 * own index, read from the same `StoryLibraryManifest` the routes resolve against.
 */

import type { Metadata } from "next"
import Link from "next/link"
import { getVisibleManifest, hiddenEpisodeNumbers, readerIsSignedIn } from "@/lib/chronicle-audience"
import {
  episodeBookHref,
  getStoryLibrary,
  selectBookForms,
  shelfBookHref,
  storySlug,
} from "../lib/storyShelf"
import { PALETTE, FONT_SANS, FONT_MONO } from "../lib/theme"
import type { BookFormView } from "../lib/types"
import { pageTitle } from "@/lib/page-title"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: pageTitle("Book Shelf"),
  description:
    "Every published interactive book in the Miadi Chronicle, by episode and beyond it.",
}

interface ShelfRow extends BookFormView {
  episodeName?: string
  episodeTitle?: string
  isPrimary: boolean
}

interface ShelfGroup {
  key: string
  label: string
  sub?: string
  episodeName?: string
  rows: ShelfRow[]
}

export default async function StoryShelfPage() {
  const library = await getStoryLibrary()
  // A visitor's shelf leaves out books of community episodes (jgwill/Miadi#712).
  const manifest = await getVisibleManifest()
  const hiddenNumbers = hiddenEpisodeNumbers(await readerIsSignedIn())
  const stories = (library?.stories ?? []).filter(
    (story) => story.episodeNumber === undefined || !hiddenNumbers.has(story.episodeNumber),
  )

  // Episode lookup by number. Numbers collide across folders; the catalog's own
  // order decides, exactly as lineage resolution does.
  const episodeByNumber = new Map<number, { name: string; title?: string }>()
  for (const e of manifest.episodes) {
    if (e.number === undefined || episodeByNumber.has(e.number)) continue
    episodeByNumber.set(e.number, { name: e.name, title: e.title ?? e.slug })
  }

  // Which entry each episode opens by default — the same rule the room applies.
  const primaryByEpisode = new Map<number, string>()
  for (const e of manifest.episodes) {
    if (e.number === undefined || !e.stories) continue
    const books = selectBookForms(e.stories, e.name)
    if (books?.primary) primaryByEpisode.set(e.number, books.primary.name)
  }

  const groups = new Map<string, ShelfGroup>()
  for (const story of stories) {
    const slug = storySlug(story.name)
    const num = story.episodeNumber
    const ep = num === undefined ? undefined : episodeByNumber.get(num)
    const enterable = story.kind === "html"

    const row: ShelfRow = {
      storyId: story.storyId,
      slug,
      name: story.name,
      title: story.title,
      kind: story.kind,
      episodeNumber: num,
      // A numbered story whose episode is catalogued opens through its episode;
      // otherwise the shelf is its only door. Companions open nowhere.
      href: !enterable
        ? undefined
        : ep
          ? episodeBookHref(ep.name, slug)
          : shelfBookHref(slug),
      episodeName: ep?.name,
      episodeTitle: ep?.title,
      isPrimary: num !== undefined && primaryByEpisode.get(num) === story.name,
    }

    const key = num === undefined ? "unnumbered" : `e${num}`
    const group = groups.get(key)
    if (group) {
      group.rows.push(row)
    } else {
      groups.set(key, {
        key,
        label: num === undefined ? "Beyond the episode numbers" : `E${String(num).padStart(3, "0")}`,
        sub: num === undefined ? "No episode number in the filename — the shelf is their only door." : ep?.title ?? ep?.name,
        episodeName: ep?.name,
        rows: [row],
      })
    }
  }

  const ordered = [...groups.values()].sort((a, b) => {
    if (a.key === "unnumbered") return 1
    if (b.key === "unnumbered") return -1
    return Number(a.key.slice(1)) - Number(b.key.slice(1))
  })

  const bookCount = stories.filter((s) => s.kind === "html").length
  const companionCount = stories.length - bookCount

  return (
    <main style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "26px 22px 60px" }}>
        <Link href="/chronicle" style={{ fontSize: 12, color: PALETTE.muted }}>
          ‹ The Chronicle
        </Link>

        <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginTop: 10 }}>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: PALETTE.bg,
              background: PALETTE.accent,
              padding: "4px 10px",
              borderRadius: 6,
            }}
          >
            SHELF
          </span>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: "-0.01em" }}>The Book Shelf</h1>
        </div>

        <p style={{ margin: "10px 0 4px", maxWidth: 860, fontSize: 15, lineHeight: 1.6, color: PALETTE.textDim2 }}>
          Every published interactive book, read from the same shelf catalog the episode rooms use. A book with an
          episode number is entered through its episode; the rest are entered here — no story on the shelf is reachable
          from nowhere.
        </p>
        {/* No filesystem path is printed here: a reader reaches a book by clicking, never by path. */}
        <p style={{ margin: "0 0 22px", fontSize: 12.5, color: PALETTE.muted }}>
          {bookCount} books · {companionCount} companion {companionCount === 1 ? "entry" : "entries"} ·{" "}
          {ordered.filter((g) => g.key !== "unnumbered").length} episodes represented
        </p>

        {stories.length === 0 && (
          <div
            style={{
              border: `1px solid ${PALETTE.borderSubtle}`,
              borderRadius: 12,
              background: PALETTE.panel,
              padding: 24,
              color: PALETTE.muted2,
              fontStyle: "italic",
            }}
          >
            The shelf is empty or unreadable from here. The chronicle still renders — a book is a garnish, never a gate.
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {ordered.map((group) => (
            <section
              key={group.key}
              style={{
                border: `1px solid ${PALETTE.border}`,
                borderRadius: 12,
                background: PALETTE.panel,
                padding: "16px 20px",
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 12,
                    fontWeight: 600,
                    color: PALETTE.accent,
                    border: `1px solid ${PALETTE.accent}`,
                    padding: "2px 8px",
                    borderRadius: 5,
                  }}
                >
                  {group.label}
                </span>
                {group.episodeName ? (
                  <Link
                    href={`/chronicle/${encodeURIComponent(group.episodeName)}`}
                    style={{ fontSize: 14, fontWeight: 700, color: PALETTE.textDim }}
                  >
                    {group.sub ?? group.episodeName} →
                  </Link>
                ) : (
                  group.sub && <span style={{ fontSize: 13, color: PALETTE.muted }}>{group.sub}</span>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {group.rows.map((row) => (
                  <ShelfEntry key={row.storyId} row={row} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  )
}

function ShelfEntry({ row }: { row: ShelfRow }) {
  const openable = Boolean(row.href)
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        flexWrap: "wrap",
        padding: "10px 12px",
        borderRadius: 9,
        background: openable ? PALETTE.card : PALETTE.cardAlt,
        border: `1px solid ${row.isPrimary ? `${PALETTE.accent}66` : PALETTE.borderSubtle}`,
      }}
    >
      <span style={{ flex: "1 1 320px", minWidth: 240 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: PALETTE.text }}>{row.title}</span>
          {row.isPrimary && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: PALETTE.accent,
                border: `1px solid ${PALETTE.accent}66`,
                borderRadius: 999,
                padding: "1px 7px",
              }}
            >
              the door
            </span>
          )}
          {row.kind !== "html" && (
            <span style={{ fontSize: 10.5, color: PALETTE.muted2, fontFamily: FONT_MONO }}>{row.kind}</span>
          )}
        </span>
        <span
          style={{
            display: "block",
            marginTop: 3,
            fontFamily: FONT_MONO,
            fontSize: 10.5,
            color: PALETTE.faint2,
            wordBreak: "break-all",
          }}
        >
          {row.name}
        </span>
      </span>

      {row.href ? (
        <a
          href={row.href}
          style={{
            flex: "none",
            padding: "7px 14px",
            borderRadius: 8,
            background: row.isPrimary ? PALETTE.accent : "transparent",
            color: row.isPrimary ? PALETTE.bg : PALETTE.accent,
            border: `1px solid ${PALETTE.accent}${row.isPrimary ? "" : "66"}`,
            fontWeight: 800,
            fontSize: 12.5,
          }}
        >
          Open the book →
        </a>
      ) : (
        <span style={{ flex: "none", fontSize: 11.5, color: PALETTE.muted2, fontStyle: "italic" }}>
          companion folder — travels with the book, not a page
        </span>
      )}
    </div>
  )
}
