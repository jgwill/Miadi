import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"
import { PieceShelf } from "../components/PieceShelf"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: pageTitle("Film"),
  description: "The finished films of the Miadi Chronicle, each played where it is listed.",
}

export default function FilmPage() {
  return <PieceShelf kind="film" />
}
