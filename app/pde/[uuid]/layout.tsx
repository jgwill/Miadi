import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

/** The tab names a decomposition by the first eight characters of its id: two open decompositions stay two tabs you can tell apart. */
export async function generateMetadata({ params }: { params: Promise<{ uuid: string }> }): Promise<Metadata> {
  const { uuid } = await params
  return { title: pageTitle(`PDE ${decodeURIComponent(uuid).slice(0, 8)}`) }
}

export default function PdeUuidLayout({ children }: { children: React.ReactNode }) {
  return children
}
