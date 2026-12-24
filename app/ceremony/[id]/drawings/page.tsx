/**
 * /ceremony/<id>/drawings: the drawings a ceremony holds, on the board its episode's room draws with
 * (rispecs/ceremony-drawings/SPEC.md D5, jgwill/Miadi#1197).
 *
 *   ?diagram=<file>   opens one full screen
 *   &mark=<id>        unfolds a mark
 *   &walk=<reply id>  shows a walk of the companion, paused at its first step
 *
 * A reader signs in: the audience of the episode, and being on the tailnet, open nothing here.
 */

import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, CircleSlash } from "lucide-react"
import { CeremonyDrawings } from "@/components/ceremony/ceremony-drawings"
import { ErrorNote, PageShell, SignInPrompt } from "@/components/community/page-shell"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ceremonyHome, mayReadDrawings, readCeremonyDrawings } from "@/lib/ceremony-drawings"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity, currentMayWrite } from "@/lib/session"
import { wheel } from "@/lib/wheel"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: pageTitle("Drawings") }

/** A refusal, with its glyph and the way on. */
function Refusal({ title, words }: { title: string; words: string }) {
  return (
    <Alert role="alert">
      <CircleSlash size={16} strokeWidth={1.9} aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>{words}</span>
        <Button asChild size="sm" variant="outline" className="miadi-press"><Link href="/ceremony/ceremonies"><ArrowLeft strokeWidth={1.9} aria-hidden="true" />Your ceremonies</Link></Button>
      </AlertDescription>
    </Alert>
  )
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export default async function CeremonyDrawingsPage({ params, searchParams }: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const id = decodeURIComponent((await params).id)
  const query = await searchParams
  const crumbs = [{ label: "Ceremony", href: `/ceremony/${encodeURIComponent(id)}` }, { label: "Drawings" }]
  const note = (what: React.ReactNode) => <PageShell crumbs={crumbs} title="Drawings of this ceremony">{what}</PageShell>

  const identity = await currentIdentity()
  if (!identity) return note(<SignInPrompt what="A ceremony's drawings are open to the people in it." />)
  let ceremony: Awaited<ReturnType<ReturnType<typeof wheel>["ceremonies"]["get"]>>
  try {
    ceremony = await wheel().ceremonies.get(id)
    if (ceremony && !(await mayReadDrawings(identity, ceremony))) return note(<Refusal title="This ceremony is not open to you" words="Its drawings are read by the people of its circle." />)
  } catch {
    return note(<ErrorNote message="Nobody could be asked who sits in this ceremony. Try again in a moment." />)
  }
  if (!ceremony) return note(<Refusal title="No ceremony is at this address" words="Its address may have been cut when it was copied." />)

  const view = await readCeremonyDrawings(ceremony, ceremonyHome(ceremony), await currentMayWrite())
  // `diagrams/` is optional, as at the episode's room.
  const asked = one(query.diagram)?.replace(/^(\.\/)?(diagrams\/)?/, "")
  const full = asked ? view.drawings.find((d) => d.file === asked) : undefined
  const markId = one(query.mark)
  const marked = markId ? view.drawings.find((d) => d.marks.some((m) => m.id === markId)) : undefined
  const walkId = one(query.walk)
  return (
    <CeremonyDrawings
      initial={view}
      about={{ type: ceremony.type.replaceAll("_", " "), at: ceremony.timestamp, ...(ceremony.intentions?.[0] ? { intention: ceremony.intentions[0] } : {}) }}
      open={{
        ...(full ? { full: full.file } : asked ? { missing: asked } : {}),
        ...(marked && markId ? { mark: { file: marked.file, id: markId } } : {}),
        ...(walkId ? { walk: walkId } : {}),
      }}
    />
  )
}
