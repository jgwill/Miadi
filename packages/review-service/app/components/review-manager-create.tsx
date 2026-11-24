"use client"

import { useState } from "react"
import { useFormStatus } from "react-dom"
import { Loader2, Plus, X } from "lucide-react"
import { createReview } from "@/app/review/manage/actions"
import { Button } from "@/components/ui/button"

function CreateSubmit() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending ? (
        <>
          <Loader2 data-icon="inline-start" className="animate-spin" />
          Processing…
        </>
      ) : (
        "Create review"
      )}
    </Button>
  )
}

export function ReviewManagerCreate() {
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-11 justify-self-end"
      >
        <Plus data-icon="inline-start" />
        New review
      </Button>
    )
  }

  return (
    <form
      action={createReview}
      className="col-span-full flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4 md:p-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-lg font-semibold">New review</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Cancel new review"
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          YouTube URL or video ID (optional)
        </span>
        <input
          name="url"
          placeholder="https://youtu.be/..."
          className="h-11 rounded-md border border-border bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Markdown
        </span>
        <textarea
          name="markdown"
          rows={12}
          placeholder={"# Review title\n\nWrite the review in Markdown...\n\nOr leave this empty to auto-generate from the video above."}
          className="min-h-48 rounded-md border border-border bg-background p-3 font-mono text-base leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Leave the Markdown empty and provide a URL to auto-generate the review
        from the video. If you write Markdown, the title is taken from the first
        line, and the video link is detected from its first few lines when the
        URL field is empty. Submitting an existing video adds a new version to it.
      </p>

      <div className="flex items-center gap-2">
        <CreateSubmit />
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>

      <ProcessingNote />
    </form>
  )
}

function ProcessingNote() {
  const { pending } = useFormStatus()
  if (!pending) return null
  return (
    <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status" aria-live="polite">
      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      Generating the review from the video — this can take up to a minute. Please keep this open.
    </p>
  )
}
