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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <Link href="/ncp" className="font-mono text-xs text-slate-500 underline-offset-4 hover:text-slate-300">
              ← story projects
            </Link>
            <h1 className="truncate text-xl font-bold text-white">{project.document.story.title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <CredentialPanel tier={tier} />
            <p className="font-mono text-xs text-slate-500">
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
