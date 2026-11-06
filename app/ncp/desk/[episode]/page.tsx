import Link from "next/link"
import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { NcpReadDoor } from "../../components/read-door"
import { canRead } from "../../lib/auth"
import { backstageOf } from "../lib/backstage"
import { AGENT_PREFIX, deskCaller } from "../lib/caller"
import { DeskError, readCrossing, readDesk, resolveDeskEpisode } from "../lib/desk-store"
import { proposalsFor } from "../lib/proposals"
import { DeskClient } from "./desk-client"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"
import { signInHref } from "@/lib/community/return-path"
import { currentIdentity } from "@/lib/session"
import { isWritingHost } from "@/lib/writing-host.mjs"
import { PenLine } from "lucide-react"

export const metadata: Metadata = { title: pageTitle("Author Desk") }

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ episode: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

async function Notice({ title, children, noDesk = false }: { title: string; children: React.ReactNode; noDesk?: boolean }) {
  // The writing host does not reach the studio; its way back is the landing.
  const writing = isWritingHost((await headers()).get("host"))
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-16 text-slate-200">
      <div className="mx-auto max-w-md space-y-3">
        <h1 className="text-xl font-bold text-white">{title}</h1>
        <p className="text-sm text-slate-300">{children}</p>
        {/* On the writing host `/` would land right back here when the desk itself is what refused. */}
        {!(writing && noDesk) && (
          <Link href={writing ? "/" : "/ncp"} className={`text-sm text-indigo-300 underline-offset-4 hover:underline ${writing ? "miadi-press inline-flex items-center gap-1.5" : ""}`}>
            {writing && <PenLine aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />}
            {writing ? "Your desk" : "Back to the story studio"}
          </Link>
        )}
        {writing && (
          <p>
            <Link href="/me" className="miadi-press text-sm text-indigo-300 underline-offset-4 hover:underline">
              Sign in, or sign out
            </Link>
          </p>
        )}
      </div>
    </main>
  )
}

/**
 * The Author's Desk in an episode: Backstage, the six writing surfaces, and
 * Onstage with the crossing onto a belt. A person opens their own desk; with
 * `?author=<key>` a reader of the studio reads another desk. Who may do what is
 * decided by the same function the desk's API uses (`../lib/caller.ts`).
 * Ref: jgwill/Miadi#780.
 */
export default async function DeskPage({ params, searchParams }: PageProps) {
  const { episode: ref } = await params
  const writing = isWritingHost((await headers()).get("host"))
  // The writing host has no studio to explain and no /admin to point at (Episode 567, S3).
  const noReachOnTheHost = (name: string) => (
    <Notice title="This desk is not open to you yet" noDesk>
      {name} is signed in without "Read the story studio". An admin of the factory can give it. Until then there is no desk to open here.
    </Notice>
  )
  if (!(await canRead())) {
    if (writing) {
      const who = await currentIdentity()
      if (who) return noReachOnTheHost(who.person.name)
      const reading = (await searchParams).author
      redirect(signInHref(`/ncp/desk/${encodeURIComponent(ref)}${typeof reading === "string" ? `?author=${encodeURIComponent(reading)}` : ""}`))
    }
    return <NcpReadDoor />
  }
  let episode
  try {
    episode = resolveDeskEpisode(ref)
  } catch (error) {
    if (error instanceof DeskError) return <Notice title="No desk here">{error.message}</Notice>
    notFound()
  }

  const requested = (await searchParams).author
  const request = new Request("http://desk.local/", { headers: await headers() })
  let caller
  try {
    caller = await deskCaller(request, typeof requested === "string" ? requested : null)
  } catch (error) {
    if (error instanceof DeskError) {
      return (
        <Notice title="Sign in to open your desk" noDesk>
          {writing ? "A desk belongs to a person: sign in as yourself and it opens here." : error.message}
        </Notice>
      )
    }
    throw error
  }
  if (!caller.read) return writing && caller.person ? noReachOnTheHost(caller.person.name) : <NcpReadDoor />
  let stored
  try {
    stored = readDesk(episode, caller.key)
  } catch (error) {
    if (error instanceof DeskError) {
      return (
        <Notice title="This desk cannot be read" noDesk>
          {error.message}
        </Notice>
      )
    }
    throw error
  }
  const own = caller.key === caller.ownKey

  return (
    <DeskClient
      episode={episode}
      authorKey={caller.key}
      authorName={stored.desk?.author ?? (own && caller.person ? caller.person.name : caller.key.startsWith(AGENT_PREFIX) ? caller.key.slice(AGENT_PREFIX.length) : null)}
      own={own}
      canWrite={caller.write}
      initialDesk={stored.desk}
      initialRevision={stored.revision}
      backstage={backstageOf(episode, { transcripts: caller.transcripts })}
      proposals={proposalsFor(episode)}
      initialCrossing={readCrossing(episode, caller.key) as never}
    />
  )
}
