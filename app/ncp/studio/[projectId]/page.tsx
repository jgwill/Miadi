import Link from "next/link"
import { Lock } from "lucide-react"
import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import { validateNcpDocument } from "@miadi/ncp-story-studio/schema"
import { CredentialPanel } from "../../components/credential-panel"
import { StudioClient } from "../../components/studio-client"
import { NcpReadDoor } from "../../components/read-door"
import { canRead, credential } from "../../lib/auth"
import { readChrome } from "../../lib/chrome"
import { isProjectId, resolveStore } from "../../lib/store"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Project") }

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ projectId: string }>
}

export default async function StudioPage({ params }: PageProps) {
  const { projectId } = await params
  if (!isProjectId(projectId)) notFound()
  if (!(await canRead())) return <NcpReadDoor />
  const resolved = await resolveStore()
  const project = await resolved.store.get(projectId)
  if (!project) notFound()

  const validation = validateNcpDocument(project.document)
  const { tier, signedInAs } = await credential()
  const writer = tier === "writer"
  const editable = resolved.writable && !project.read_only && writer
  const storeState =
    project.read_only || !resolved.writable
      ? "read-only store"
      : writer
        ? "writable"
        : "read-only — no writer credential in this browser"
  const jar = await cookies()
  const chrome = readChrome((name) => jar.get(name)?.value)
  const readNotes = Array.isArray(project.meta?.read_notes)
    ? (project.meta?.read_notes as string[])
    : []

  return (
    <main className="min-h-screen bg-slate-950 text-slate-200">
      {/* The phone's header. At desk sizes the studio draws the title on one
          line inside its own column, beside the chat (studio-client.tsx). */}
      <div className="border-b border-slate-800 bg-slate-950 [@media(min-width:768px)_and_(min-height:501px)]:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2 sm:px-6 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:block">
            {/* A phone gets a thumb-sized back arrow beside the title; a wider
                screen keeps the labelled link above it. */}
            <Link
              href="/ncp"
              aria-label="Back to story projects"
              className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded text-slate-400 hover:text-slate-200 sm:ml-0 sm:inline sm:h-auto sm:w-auto sm:font-mono sm:text-xs sm:text-slate-500 sm:underline-offset-4 sm:hover:underline"
            >
              <span aria-hidden="true">←</span>
              <span className="hidden sm:inline"> story projects</span>
            </Link>
            <h1 className="min-w-0 truncate text-base font-bold text-white sm:text-xl">{project.document.story.title}</h1>
          </div>
          {/* On a phone the title takes the row: the credential control lives
              at the foot of the views sheet, and a lock says read-only here. */}
          {!editable ? (
            <span
              className="flex h-10 w-10 items-center justify-center text-slate-500 sm:hidden"
              title={storeState}
              aria-label={storeState}
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
            </span>
          ) : null}
          <div className="hidden items-center gap-3 sm:flex">
            <CredentialPanel tier={tier} signedInAs={signedInAs} />
            <p className="hidden font-mono text-xs text-slate-500 lg:block">
              {resolved.store.kind} · {storeState}
            </p>
          </div>
        </div>
      </div>

      <StudioClient
        projectId={project.project_id}
        story={project.document.story}
        updatedAt={project.updated_at}
        editable={editable}
        tier={tier}
        signedInAs={signedInAs}
        storeLabel={`${resolved.store.kind} · ${storeState}`}
        initialValidation={validation}
        readNotes={readNotes}
        initialChrome={chrome}
      />
    </main>
  )
}
