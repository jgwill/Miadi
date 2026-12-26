import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"
import { PieceShelf } from "../components/PieceShelf"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: pageTitle("Music"),
  description: "The finished music of the Miadi Chronicle, each piece played where it is listed.",
}

export default function MusicPage() {
  return <PieceShelf kind="music" />
}
