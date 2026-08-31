"use client"

import { useState } from "react"
import { Plus, X } from "lucide-react"
import { createReview } from "@/app/review/manage/actions"
import { Button } from "@/components/ui/button"

export function ReviewManagerCreate() {
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="self-start"
      >
        <Plus data-icon="inline-start" />
        New review
      </Button>
    )
  }

  return (
    <form
      action={createReview}
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:p-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-lg font-semibold">New review</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Cancel new review"
          className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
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
          required
          rows={12}
          placeholder={"# Review title\n\nWrite the review in Markdown..."}
          className="min-h-48 rounded-md border border-border bg-background p-3 font-mono text-base leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <p className="text-xs leading-relaxed text-muted-foreground">
        The title is taken from the first line. If the URL field is empty, the
        video link is detected from the first few lines of the Markdown &mdash; if
        none is found there, you&apos;ll need to fill in the URL. Submitting an
        existing video adds a new version to it.
      </p>

      <div className="flex gap-2">
        <Button type="submit">Create review</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
