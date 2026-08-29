"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import { ExternalLink, Save, Trash2 } from "lucide-react"
import { useState } from "react"
import "@uiw/react-md-editor/markdown-editor.css"
import { Button, buttonVariants } from "@/components/ui/button"
import { deleteManagedReview, saveReviewEdit } from "@/app/review/manage/actions"

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), { ssr: false })

type ReviewManagerEditorProps = {
  id: string
  title: string
  version: number
  markdown: string
}

export function ReviewManagerEditor({
  id,
  title: initialTitle,
  version,
  markdown: initialMarkdown,
}: ReviewManagerEditorProps) {
  const [markdown, setMarkdown] = useState(initialMarkdown)
  const [title, setTitle] = useState(initialTitle)

  return (
    <section id="editor" className="flex min-w-0 flex-1 scroll-mt-6 flex-col gap-5">
      <header className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            Editing version {version}
          </p>
          <h2 className="mt-2 truncate font-serif text-2xl font-semibold text-foreground">
            {title.trim() || "Untitled review"}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/review/${id}`}
            target="_blank"
            className={buttonVariants({ variant: "outline" })}
          >
            <ExternalLink data-icon="inline-start" />
            View
          </Link>
          <form
            action={deleteManagedReview}
            onSubmit={(event) => {
              if (!window.confirm(`Permanently delete “${title}” and all versions?`)) {
                event.preventDefault()
              }
            }}
          >
            <input type="hidden" name="id" value={id} />
            <Button type="submit" variant="destructive">
              <Trash2 data-icon="inline-start" />
              Delete
            </Button>
          </form>
        </div>
      </header>

      <form action={saveReviewEdit} className="flex flex-col gap-4">
        <input type="hidden" name="id" value={id} />
        <textarea className="sr-only" name="markdown" value={markdown} readOnly />
        <div className="flex flex-col gap-2">
          <label
            htmlFor="review-title"
            className="font-mono text-xs uppercase tracking-widest text-muted-foreground"
          >
            Title
          </label>
          <input
            id="review-title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Untitled review"
            className="h-11 w-full rounded-lg border border-border bg-card px-3 font-serif text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Leave blank to use the first Markdown heading.
          </p>
        </div>
        <div data-color-mode="dark" className="overflow-hidden rounded-lg border border-border">
          <MDEditor
            value={markdown}
            onChange={(value) => setMarkdown(value ?? "")}
            height={560}
            preview="edit"
            visibleDragbar={false}
            textareaProps={{
              "aria-label": "Review Markdown",
              spellCheck: true,
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Saving creates a new version. The current version remains unchanged.
          </p>
          <Button type="submit" disabled={!markdown.trim()}>
            <Save data-icon="inline-start" />
            Save new version
          </Button>
        </div>
      </form>
    </section>
  )
}
