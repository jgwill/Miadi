import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { SignInPrompt } from "@/components/community/page-shell"
import { PieceGrid } from "@/components/pieces/piece-card"
import { readerIsSignedIn } from "@/lib/chronicle-audience"
import { fitTitle, pageTitle } from "@/lib/page-title"
import { pieceAddressKey } from "@/lib/piece-address"
import { SpokenOf } from "../../../components/SpokenOf"
import { filmAtAddress } from "../../../lib/filmAtAddress"
import { FONT_SANS, PALETTE } from "../../../lib/theme"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ episode: string; film: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { episode, film } = await params
  const piece = (await readerIsSignedIn()) ? await filmAtAddress(episode, film) : null
  return { title: pageTitle(piece ? fitTitle(`Film ${episode}`, "Film") : "Film") }
}

/** One film, played where it stands, with the way to its book and to where it was spoken about. A visitor is asked to sign in, whatever the address names. */
export default async function OneFilmPage({ params }: Params) {
  if (!(await readerIsSignedIn())) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center p-4">
        <SignInPrompt what="The films of the Chronicle play for people signed in." />
      </main>
    )
  }
  const { episode, film } = await params
  const piece = await filmAtAddress(episode, film)
  if (!piece) notFound()
  return (
    <main style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      <div style={{ maxWidth: 672, margin: "0 auto", padding: "16px 16px 60px" }}>
        <Link href="/chronicle/film" className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 7, minHeight: 34, marginBottom: 10, paddingRight: 8, borderRadius: 8, fontSize: 13, color: PALETTE.textDim }}>
          <ArrowLeft size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          All the films
        </Link>
        <h1 className="sr-only">{piece.title}</h1>
        <PieceGrid pieces={[piece]} />
        <SpokenOf address={pieceAddressKey({ episode: Number(episode), name: film })} />
      </div>
    </main>
  )
}
