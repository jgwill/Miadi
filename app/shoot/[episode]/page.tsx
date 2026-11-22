import type { Metadata } from "next"
import Link from "next/link"
import { cookies } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { pageTitle } from "@/lib/page-title"
import { signInHref } from "@/lib/community/return-path"
import { IDENTITY_COOKIE, identityFromToken, type Identity } from "@/lib/identity"
import { currentTier } from "@/lib/session"
import { generationOptions } from "@/lib/production-workspace"
import { DeskError } from "@/app/ncp/desk/lib/desk-store"
import { loadShootView } from "../load"
import { ShootClient } from "./shoot-client"

export const metadata: Metadata = { title: pageTitle("Shoot") }

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ episode: string }>
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-16 text-slate-200">
      <div className="mx-auto max-w-md space-y-3">
        <h1 className="text-xl font-bold text-white">{title}</h1>
        <div className="space-y-2 text-sm text-slate-300">{children}</div>
        <Link href="/me" className="text-sm text-indigo-300 underline-offset-4 hover:underline">
          Sign in, or sign out
        </Link>
      </div>
    </main>
  )
}

/**
 * /shoot/<episode>: where an episode's production workspace is shot (jgwill/Miadi#1033).
 *
 * Each segment of workspace.json in film order, with its clip prompt versions, the takes the media
 * generation door kept for it, a form to record a clip made by hand, and a form to submit a paid
 * generation, which sends nothing until the person confirms it is paid. For a signed-in person
 * with the write tier: every form here writes through /api/media-generation/jobs, which takes the
 * same tier. Ref: jgwill/Miadi#1036.
 */
export default async function ShootPage({ params }: PageProps) {
  const { episode: ref } = await params
  const token = (await cookies()).get(IDENTITY_COOKIE)?.value?.trim()
  let identity: Identity | null = null
  let wheelDown = false
  if (token) {
    try {
      identity = await identityFromToken(token)
    } catch {
      wheelDown = true
    }
  }
  if (wheelDown) {
    return (
      <Notice title="Who you are could not be read">
        <p>The wheel that holds who you are did not answer. Try again in a moment.</p>
      </Notice>
    )
  }
  if (!identity) redirect(signInHref(`/shoot/${encodeURIComponent(ref)}`))
  if ((await currentTier(identity)) !== "write") {
    return (
      <Notice title="This page is for the write tier">
        <p>
          {identity.person.name} is signed in as {identity.person.role}. Shooting writes jobs and takes into the episode, so it needs a role that writes to
          the factory (an admin).
        </p>
      </Notice>
    )
  }

  let loaded
  try {
    loaded = loadShootView(ref)
  } catch (error) {
    if (error instanceof DeskError) notFound()
    throw error
  }
  return <ShootClient initialView={loaded.view} initialOptions={generationOptions()} />
}
