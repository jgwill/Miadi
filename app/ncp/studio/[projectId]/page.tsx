import Link from "next/link"
import { notFound } from "next/navigation"
import { validateNcpDocument } from "@miadi/ncp-story-studio/schema"
import { CredentialPanel } from "../../components/credential-panel"
import { StudioClient } from "../../components/studio-client"
import { canWrite, credentialTier } from "../../lib/auth"
import { isProjectId, resolveStore } from "../../lib/store"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ projectId: string }>
}

export default async function StudioPage({ params }: PageProps) {
  const { projectId } = await params
  if (!isProjectId(projectId)) notFound()
  const resolved = await resolveStore()
  const project = await resolved.store.get(projectId)
  if (!project) notFound()

  const validation = validateNcpDocument(project.document)
  const writer = await canWrite()
  const tier = await credentialTier()
  const readNotes = Array.isArray(project.meta?.read_notes)
    ? (project.meta?.read_notes as string[])
    : []

  return (
    <main className="min-h-screen bg-slate-950 text-slate-200">
      <div className="border-b border-slate-800 bg-slate-950">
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
          <div className="flex items-center gap-3">
            <CredentialPanel tier={tier} />
            <p className="hidden font-mono text-xs text-slate-500 sm:block">
              {resolved.store.kind} ·{" "}
              {project.read_only || !resolved.writable
                ? "read-only store"
                : writer
                  ? "writable"
                  : "read-only — no writer credential in this browser"}
            </p>
          </div>
        </div>
      </div>

      <StudioClient
        projectId={project.project_id}
        story={project.document.story}
        updatedAt={project.updated_at}
        editable={resolved.writable && !project.read_only && writer}
        initialValidation={validation}
        readNotes={readNotes}
      />
    </main>
  )
}
