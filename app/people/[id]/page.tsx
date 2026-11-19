import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowUpRight, Bot, CircleCheck, CircleDot, ShieldCheck, UserRound, Users } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageShell } from "@/components/community/page-shell"
import { episodeNumber } from "@/lib/ceremony-view"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { personPageOf } from "@/lib/person-page"
import { currentIdentity } from "@/lib/session"

export const metadata: Metadata = { title: pageTitle("Person") }
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

const ICON = { flex: "0 0 auto" } as const
const ROW = "miadi-press flex min-h-10 items-center gap-2 rounded-[10px] border bg-muted/40 px-2.5 py-1.5"
const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })

/**
 * One person, as a reader who is signed in sees them (jgwill/Miadi#1061): the name, a human or an
 * agent, the circles both sit in and the latest ceremonies of those circles. An `@Name` in a turn,
 * a speaker's name and a `miadi-person://` chip open this page. What it shows and never shows is
 * lib/person-page.ts. The fuller profile is rispecs/person-profile/.
 */
export default async function PersonPage({ params }: Context) {
  const { id: raw } = await params
  const id = decodeURIComponent(raw)
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(`/people/${encodeURIComponent(id)}`))
  const page = await personPageOf(identity.person, id)
  const crumbs = [{ label: "Home", href: "/" }, { label: page?.name ?? "Person" }]
  if (!page) {
    return (
      <PageShell crumbs={crumbs} title="Person">
        <p className="text-sm text-muted-foreground">No one active on the wheel holds this address.</p>
      </PageShell>
    )
  }
  const Glyph = page.being === "agent" ? Bot : UserRound
  return (
    <PageShell
      crumbs={crumbs}
      title={<span className="flex items-center gap-2"><Glyph aria-hidden size={24} strokeWidth={1.8} className="text-muted-foreground" style={ICON} />{page.name}</span>}
      description={
        <span className="miadi-facts font-mono text-xs">
          <span title={page.id}>{page.being === "agent" ? "an agent" : "a human"}</span>
          {page.self && <span>this is you</span>}
        </span>
      }
      actions={identity.person.role === "admin" ? (
        <Link href="/admin" className="miadi-press inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm" title="Roles and tokens are kept in Admin">
          <ShieldCheck aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          Admin
        </Link>
      ) : undefined}
    >
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg"><Users aria-hidden size={18} strokeWidth={1.9} style={ICON} />{page.self ? "Your circles" : "Circles you share"}</CardTitle>
          {!page.self && page.shared_circles.length === 0 && <CardDescription>You do not sit in a circle with {page.name} yet.</CardDescription>}
        </CardHeader>
        {page.shared_circles.length > 0 && (
          <CardContent>
            <ul className="space-y-1.5">
              {page.shared_circles.map((c) => (
                <li key={c.id}>
                  <Link href={`/circles/${encodeURIComponent(c.id)}`} className={ROW} aria-label={`Open the circle ${c.name}`}>
                    <Users aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={ICON} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" title={c.name}>{c.name}</span>
                      <span className="miadi-facts block truncate font-mono text-xs text-muted-foreground">
                        {c.episode_path && <span>episode {Number(episodeNumber(c.episode_path)) || c.episode_path}</span>}
                        <span>{c.their_role}</span>
                      </span>
                    </span>
                    <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={ICON} />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>

      {page.shared_ceremonies.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Latest ceremonies in those circles</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5">
              {page.shared_ceremonies.map((c) => (
                <li key={c.id}>
                  <Link href={`/ceremony/${encodeURIComponent(c.id)}`} className={ROW} aria-label={`Open the ceremony of ${when(c.timestamp)} in ${c.circle_name}`}>
                    {c.closed ? (
                      <CircleCheck aria-label="closed" size={16} strokeWidth={1.9} className="text-muted-foreground" style={ICON} />
                    ) : (
                      <CircleDot aria-label="open" size={16} strokeWidth={1.9} className="text-foreground" style={ICON} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate" title={c.intention}>{c.intention || c.type.replace("_", " ")}</span>
                      <span className="miadi-facts block truncate font-mono text-xs text-muted-foreground">
                        <span>{when(c.timestamp)}</span>
                        <span>{c.circle_name}</span>
                        <span>{c.closed ? "closed" : "open"}</span>
                        {c.both_present && !page.self && <span>you were both present</span>}
                      </span>
                    </span>
                    <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={ICON} />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </PageShell>
  )
}
