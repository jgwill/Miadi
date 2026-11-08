"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { createProject, importDocument } from "../lib/actions"
import { Eyebrow, StudioButton, StudioInput, StudioTextarea } from "./ui"

interface Props {
  writable: boolean
  /** Why this browser cannot write, in a sentence. */
  reason: string
}

export function NewProjectPanel({ writable, reason }: Props) {
  const router = useRouter()
  const [mode, setMode] = useState<"closed" | "create" | "import">("closed")
  const [title, setTitle] = useState("")
  const [genre, setGenre] = useState("")
  const [logline, setLogline] = useState("")
  const [raw, setRaw] = useState("")
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  if (!writable) {
    return (
      <p className="rounded-xl border border-dashed border-slate-800 p-4 text-sm text-slate-500">{reason}</p>
    )
  }

  const submitCreate = () => {
    startTransition(async () => {
      const result = await createProject({ title, genre: genre || undefined, logline: logline || undefined })
      if (result.ok && result.data) {
        setMessage(null)
        router.push(`/ncp/studio/${result.data.projectId}`)
        return
      }
      setMessage({ kind: "error", text: result.error ?? "Could not create the project." })
    })
  }

  const submitImport = () => {
    startTransition(async () => {
      const result = await importDocument({ raw, title: title.trim() || undefined })
      if (result.ok && result.data) {
        setMessage({
          kind: "ok",
          text: `Imported as ${result.data.projectId} — dialect ${result.data.dialect}, ${result.data.notes} adaptation${
            result.data.notes === 1 ? "" : "s"
          }, ${result.data.valid ? "validates clean" : "has structural errors to review"}.`,
        })
        setRaw("")
        router.refresh()
        return
      }
      setMessage({ kind: "error", text: result.error ?? "Could not import that document." })
    })
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex flex-wrap gap-2">
        <StudioButton onClick={() => setMode(mode === "create" ? "closed" : "create")}>New project</StudioButton>
        <StudioButton onClick={() => setMode(mode === "import" ? "closed" : "import")}>
          Import NCP JSON
        </StudioButton>
      </div>

      {mode === "create" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <Eyebrow>Title</Eyebrow>
            <StudioInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder="The Catalyst of Change" />
          </label>
          <label className="block text-sm">
            <Eyebrow>Genre</Eyebrow>
            <StudioInput value={genre} onChange={(event) => setGenre(event.target.value)} placeholder="drama" />
          </label>
          <label className="block text-sm sm:col-span-2">
            <Eyebrow>Logline</Eyebrow>
            <StudioInput value={logline} onChange={(event) => setLogline(event.target.value)} placeholder="One sentence about what this story is." />
          </label>
          <div className="sm:col-span-2">
            <StudioButton variant="primary" disabled={pending || title.trim().length === 0} onClick={submitCreate}>
              {pending ? "Creating…" : "Create"}
            </StudioButton>
          </div>
        </div>
      ) : null}

      {mode === "import" ? (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-slate-500">
            Paste a document in any recognized dialect: canonical NCP, a subtxt export, or a design-vocabulary
            file. Every adaptation the reader makes is recorded on the project.
          </p>
          <label className="block text-sm">
            <Eyebrow>Title override (optional)</Eyebrow>
            <StudioInput value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <StudioTextarea
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            rows={8}
            className="font-mono text-xs"
            placeholder='{"schema_version":"1.1.0","story":{ … }}'
          />
          <StudioButton variant="primary" disabled={pending || raw.trim().length === 0} onClick={submitImport}>
            {pending ? "Reading…" : "Import"}
          </StudioButton>
        </div>
      ) : null}

      {message ? (
        <p
          className={`mt-3 rounded border px-3 py-2 text-sm ${
            message.kind === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              : "border-rose-500/30 bg-rose-500/10 text-rose-400"
          }`}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  )
}
