"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { createProject, importDocument } from "../lib/actions"

interface Props {
  writable: boolean
  configuredBy: string
}

export function NewProjectPanel({ writable, configuredBy }: Props) {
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
      <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        This store is read-only. Set <code className="font-mono">{configuredBy}</code> to create or import
        projects.
      </p>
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
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode(mode === "create" ? "closed" : "create")}
          className="rounded border border-border px-3 py-1.5 text-sm hover:bg-muted"
        >
          New project
        </button>
        <button
          type="button"
          onClick={() => setMode(mode === "import" ? "closed" : "import")}
          className="rounded border border-border px-3 py-1.5 text-sm hover:bg-muted"
        >
          Import NCP JSON
        </button>
      </div>

      {mode === "create" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="text-muted-foreground">Title</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5"
              placeholder="The Catalyst of Change"
            />
          </label>
          <label className="text-sm">
            <span className="text-muted-foreground">Genre</span>
            <input
              value={genre}
              onChange={(event) => setGenre(event.target.value)}
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5"
              placeholder="drama"
            />
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="text-muted-foreground">Logline</span>
            <input
              value={logline}
              onChange={(event) => setLogline(event.target.value)}
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5"
              placeholder="One sentence about what this story is."
            />
          </label>
          <div className="sm:col-span-2">
            <button
              type="button"
              disabled={pending || title.trim().length === 0}
              onClick={submitCreate}
              className="rounded bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-50"
            >
              {pending ? "Creating…" : "Create"}
            </button>
          </div>
        </div>
      ) : null}

      {mode === "import" ? (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-muted-foreground">
            Paste a document in any recognized dialect: canonical NCP, a subtxt export, or a design-vocabulary
            file. Every adaptation the reader makes is recorded on the project.
          </p>
          <label className="block text-sm">
            <span className="text-muted-foreground">Title override (optional)</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5"
            />
          </label>
          <textarea
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            rows={8}
            className="w-full rounded border border-border bg-background p-2 font-mono text-xs"
            placeholder='{"schema_version":"1.1.0","story":{ … }}'
          />
          <button
            type="button"
            disabled={pending || raw.trim().length === 0}
            onClick={submitImport}
            className="rounded bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-50"
          >
            {pending ? "Reading…" : "Import"}
          </button>
        </div>
      ) : null}

      {message ? (
        <p
          className={`mt-3 rounded px-3 py-2 text-sm ${
            message.kind === "ok"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              : "bg-red-500/10 text-red-700 dark:text-red-400"
          }`}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  )
}
