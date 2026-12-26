import Link from "next/link"
import { ArrowLeft, CircleDashed } from "lucide-react"
import { SignInPrompt } from "@/components/community/page-shell"
import { PieceGrid } from "@/components/pieces/piece-card"
import { countWords } from "@/components/pieces/words"
import { readerIsSignedIn } from "@/lib/chronicle-audience"
import { listPieces } from "../lib/pieceList"
import type { ShelfKind } from "../lib/pieces"
import { FONT_SANS, PALETTE } from "../lib/theme"
import { PieceDoors } from "./PieceDoors"

const WORDS: Record<ShelfKind, { title: string; signIn: string; none: string; how: string }> = {
  film: {
    title: "Film",
    signIn: "The films of the Chronicle play for people signed in.",
    none: "No film is here yet.",
    how: "A film enters when a person says it is finished. Takes and recordings stay private.",
  },
  music: {
    title: "Music",
    signIn: "The music of the Chronicle plays for people signed in.",
    none: "No music is here yet.",
    how: "A piece enters when a person says it is finished. Takes and recordings stay private.",
  },
}

/** The Chronicle's films, or its music, that this reader may open. A visitor is asked to sign in and sees no title and no count. */
export async function PieceShelf({ kind }: { kind: ShelfKind }) {
  const words = WORDS[kind]
  if (!(await readerIsSignedIn())) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center p-4">
        <SignInPrompt what={words.signIn} />
      </main>
    )
  }
  const pieces = await listPieces(kind)
  return (
    <main style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "16px 16px 60px" }}>
        <Link href="/chronicle" className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 7, minHeight: 34, paddingRight: 8, borderRadius: 8, fontSize: 13, color: PALETTE.textDim }}>
          <ArrowLeft size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          The Chronicle
        </Link>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", margin: "6px 0 14px" }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 900, letterSpacing: "-0.01em" }}>{words.title}</h1>
          {pieces.length > 0 && <span style={{ fontSize: 13, color: PALETTE.faint }}>{countWords(kind, pieces.length)}</span>}
        </div>
        <PieceDoors current={kind} />
        {pieces.length > 0 ? (
          <PieceGrid pieces={pieces} />
        ) : (
          <div style={{ maxWidth: 440, padding: 16, border: `1px dashed ${PALETTE.border}`, borderRadius: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 800 }}><CircleDashed size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.faint }} />{words.none}</div>
            <p style={{ margin: "6px 0 0", fontSize: 15, lineHeight: 1.55, color: PALETTE.textDim }}>{words.how}</p>
          </div>
        )}
      </div>
    </main>
  )
}
