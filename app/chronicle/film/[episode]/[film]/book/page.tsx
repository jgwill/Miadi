import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ArrowUpRight, BookText, Film } from "lucide-react"
import { SignInPrompt } from "@/components/community/page-shell"
import { mediaDigest } from "@miadi/episodic-memory-schema"
import { readerIsSignedIn } from "@/lib/chronicle-audience"
import { FILM_BOOK_SANDBOX, filmPagePath, framedFilmBook, readFilmBook } from "@/lib/film-book.mjs"
import { fitTitle, pageTitle } from "@/lib/page-title"
import { filmAtAddress } from "../../../../lib/filmAtAddress"
import { FONT_SANS, PALETTE } from "../../../../lib/theme"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ episode: string; film: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { episode, film } = await params
  const piece = (await readerIsSignedIn()) ? await filmAtAddress(episode, film) : null
  return { title: pageTitle(piece?.versions[0]?.book ? fitTitle(`Book ${episode}`, "Film book") : "Film") }
}

/**
 * The book of a film, for whoever may open the film (jgwill/Miadi#1309). A visitor is asked to sign in, whatever the
 * address names. For a person signed in, a film they may not open, one that does not exist and one with no book are
 * the same "not found".
 *
 * The book is a page with scripts. It is drawn in a frame with an origin of its own, under its own policy, and this
 * page listens to no message from it (`lib/film-book.mjs`).
 */
export default async function FilmBookPage({ params }: Params) {
  if (!(await readerIsSignedIn())) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center p-4">
        <SignInPrompt what="The films of the Miadi Chronicle and their books open for people signed in." />
      </main>
    )
  }
  const { episode, film } = await params
  const piece = await filmAtAddress(episode, film)
  const digest = piece?.versions[0]?.book ? mediaDigest(piece.versions[0].address) : null
  const book = digest ? await readFilmBook(digest) : null
  if (!piece || !book) notFound()
  return (
    <main style={{ display: "flex", flexDirection: "column", height: "100dvh", background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS }}>
      <header style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 52, padding: "6px 8px 6px 20px", borderBottom: `1px solid ${PALETTE.border}`, background: PALETTE.panel }}>
        <BookText size={18} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.textDim }} />
        {/* What it is and whose. On a phone the title takes the lines it needs, up to three, so its end is read too. */}
        <h1 style={{ flex: "1 1 auto", minWidth: 0, margin: 0, lineHeight: 1.3 }} title={piece.title}>
          <span style={{ display: "block", fontSize: 13, fontWeight: 400, color: PALETTE.textDim }}>
            Book of the film, episode {episode}
          </span>
          <span style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 3, overflow: "hidden", fontSize: 15, fontWeight: 700, lineHeight: 1.25 }}>{piece.title}</span>
        </h1>
        {/* A tab of its own, so the book stays at the page being read. */}
        <a href={filmPagePath(Number(episode), film)} target="_blank" rel="noopener" aria-label="Watch the film, in a new tab" className="miadi-press" style={{ display: "flex", alignItems: "center", gap: 7, flex: "0 0 auto", minHeight: 40, padding: "0 8px", borderRadius: 8, fontSize: 14, fontWeight: 700, color: PALETTE.accent }}>
          <Film size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          <span className="sm:hidden">Film</span>
          <span className="hidden sm:inline">Watch the film</span>
          <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        </a>
      </header>
      <iframe title={`The book of ${piece.title}`} sandbox={FILM_BOOK_SANDBOX} srcDoc={framedFilmBook(book)} style={{ flex: "1 1 auto", width: "100%", minHeight: 0, border: 0, background: PALETTE.bg }} />
    </main>
  )
}
