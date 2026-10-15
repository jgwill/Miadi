"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import { Copy, ExternalLink, FileText, Loader2, Save, ScrollText, SquarePlay, Trash2 } from "lucide-react"
import { CopyLinkButton } from "@/components/copy-link-button"
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import "@uiw/react-md-editor/markdown-editor.css"
import { getExtraCommands } from "@uiw/react-md-editor/commands"
import { Button, buttonVariants } from "@/components/ui/button"
import { deleteManagedReview, saveReviewEditInline, updateManagedDiver } from "@/app/review/manage/actions"
import { DiverReadyControl } from "@/components/diver-ready-control"
import { showReviewToast } from "@/components/review-save-toast"
import { ReviewTranscriptPanel } from "@/components/review-transcript-panel"

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), { ssr: false })

type ReviewManagerEditorProps = {
  id: string
  title: string
  version: number
  markdown: string
  videoUrl?: string
  initialFullscreen?: boolean
  initialTranscript?: string | null
  transcriptSource?: string | null
  diverState: {
    diver_ready_version?: number | null
    diver_ready_at?: string | null
    diver_ready_by?: string | null
    diver_webhook_status?: string | null
  }
}

export function ReviewManagerEditor({
  id,
  title: initialTitle,
  version,
  markdown: initialMarkdown,
  videoUrl: initialVideoUrl = "",
  initialFullscreen = false,
  initialTranscript = null,
  transcriptSource = null,
  diverState,
}: ReviewManagerEditorProps) {
  const [tab, setTab] = useState<"edit" | "transcript">("edit")
  const [hasTranscript, setHasTranscript] = useState(Boolean(initialTranscript))
  const [markdown, setMarkdown] = useState(initialMarkdown)
  const [title, setTitle] = useState(initialTitle)
  const [videoUrl, setVideoUrl] = useState(initialVideoUrl)
  const [fullscreen, setFullscreen] = useState(initialFullscreen)
  const [isSaving, startSaving] = useTransition()
  const formRef = useRef<HTMLFormElement>(null)

  function save() {
    if (isSaving || !markdown.trim() || !formRef.current) return
    const formData = new FormData(formRef.current)
    formData.set("markdown", markdown)
    startSaving(async () => {
      try {
        const result = await saveReviewEditInline(formData)
        showReviewToast(result.tone, result.message)
      } catch {
        showReviewToast("error", "Save failed — check your connection")
      }
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save()
  }

  // iOS Safari scrolls the page when the keyboard opens, which pushes the fixed
  // fullscreen editor (and its toolbar) out of view. Pin it to the visual viewport.
  useEffect(() => {
    if (!fullscreen) return
    const viewport = window.visualViewport
    if (!viewport) return
    const getEditor = () => document.querySelector<HTMLElement>(".w-md-editor-fullscreen")
    // Leave a strip uncovered at the bottom while the keyboard is closed: iOS Safari
    // only brings its collapsed tab bar back when a tap/swipe lands outside the editor.
    const ESCAPE_STRIP_PX = 24
    const sync = () => {
      const editor = getEditor()
      if (!editor) return
      const keyboardOpen = viewport.height < window.innerHeight - 120
      const height = keyboardOpen ? viewport.height : viewport.height - ESCAPE_STRIP_PX
      editor.style.setProperty("top", `${viewport.offsetTop}px`, "important")
      editor.style.setProperty("height", `${height}px`, "important")
      editor.style.setProperty("border-bottom", "1px solid var(--border)", "important")
    }
    const frame = requestAnimationFrame(sync)
    viewport.addEventListener("resize", sync)
    viewport.addEventListener("scroll", sync)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener("resize", sync)
      viewport.removeEventListener("scroll", sync)
      const editor = getEditor() ?? document.querySelector<HTMLElement>(".w-md-editor")
      editor?.style.removeProperty("top")
      editor?.style.removeProperty("height")
      editor?.style.removeProperty("border-bottom")
    }
  }, [fullscreen])

  // Keeps focus (and the caret) in the Markdown textarea when a save button is tapped.
  const keepFocus = (event: { preventDefault: () => void }) => event.preventDefault()

  function setFullscreenAndUrl(nextFullscreen: boolean) {
    setFullscreen(nextFullscreen)
    const url = new URL(window.location.href)
    if (nextFullscreen) url.searchParams.set("fullscreen", "1")
    else url.searchParams.delete("fullscreen")
    window.history.replaceState(null, "", `${url.pathname}${url.search}#editor`)
  }

  const defaultExtraCommands = getExtraCommands()
  const previewCommands = defaultExtraCommands.filter(
    (c) => c.keyCommand !== "fullscreen",
  )
  const fullscreenCommand = defaultExtraCommands.find(
    (c) => c.keyCommand === "fullscreen",
  )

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
        <div className="flex w-full items-center justify-between gap-4 md:w-auto md:justify-end md:gap-6">
          <div className="flex items-center gap-2">
            <Link
              href={`/review/${id}`}
              target="_blank"
              title="Open the review page"
              className={buttonVariants({ variant: "outline", className: "h-11 sm:h-9" })}
            >
              <FileText data-icon="inline-start" />
              View review
            </Link>
            <CopyLinkButton value={`/review/${id}`} label="Copy review link" />
          </div>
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

      <DiverReadyControl
        id={id}
        state={diverState}
        action={updateManagedDiver}
        className="rounded-lg border border-border bg-card p-3 text-foreground"
      />

      <form
        id="review-edit-form"
        ref={formRef}
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="fullscreen" value={fullscreen ? "1" : "0"} />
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
        <div className="flex flex-col gap-2">
          <label
            htmlFor="review-video-url"
            className="font-mono text-xs uppercase tracking-widest text-muted-foreground"
          >
            YouTube URL
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              id="review-video-url"
              name="videoUrl"
              type="url"
              inputMode="url"
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
              placeholder="https://youtu.be/…"
              className="h-11 w-full min-w-0 flex-1 rounded-lg border border-border bg-card px-3 font-mono text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {videoUrl.trim() && (
              <div className="flex shrink-0 items-center gap-1">
                <a
                  href={videoUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Watch the source video on YouTube"
                  className={buttonVariants({
                    variant: "outline",
                    className: "h-11 flex-1 sm:h-9 sm:flex-none",
                  })}
                >
                  <SquarePlay data-icon="inline-start" className="text-destructive" />
                  Watch video
                </a>
                {hasTranscript ? (
                  <a
                    href={`/review/${id}/transcript`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open the transcript as plain text"
                    aria-label="Open transcript"
                    className={buttonVariants({
                      variant: "outline",
                      size: "icon",
                      className: "size-11 sm:size-9",
                    })}
                  >
                    <ScrollText />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab("transcript")}
                    title="No transcript yet — open the Transcript tab to fetch it"
                    aria-label="Show transcript tab"
                    className={buttonVariants({
                      variant: "outline",
                      size: "icon",
                      className: "size-11 text-muted-foreground sm:size-9",
                    })}
                  >
                    <ScrollText />
                  </button>
                )}
                <CopyLinkButton value={videoUrl.trim()} label="Copy video link" />
              </div>
            )}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Fix the source video link if an agent flagged it as wrong. Leave blank
            to keep the current URL. Saving a corrected URL updates the source
            without creating a new version.
          </p>
        </div>
        <ReviewTranscriptPanel
          reviewId={id}
          active={tab === "transcript"}
          onSelectEdit={() => setTab("edit")}
          onSelectTranscript={() => setTab("transcript")}
          initialTranscript={initialTranscript}
          initialSource={transcriptSource}
          onTranscriptSaved={() => setHasTranscript(true)}
        />
        <div
          id="review-tabpanel-edit"
          role="tabpanel"
          aria-labelledby="review-tab-edit"
          hidden={tab !== "edit"}
          data-color-mode="dark"
          className="overflow-hidden rounded-lg border border-border"
        >
          <MDEditor
            value={markdown}
            onChange={(value) => setMarkdown(value ?? "")}
            height={560}
            preview="edit"
            fullscreen={fullscreen}
            commandsFilter={(command) => {
              if (command.keyCommand !== "fullscreen") return command
              return {
                ...command,
                execute: (_state, api, _dispatch, executeState) => {
                  api.textArea.focus()
                  setFullscreenAndUrl(!executeState?.fullscreen)
                },
              }
            }}
            extraCommands={[
              // Keep the preview-mode toggles, drop the default fullscreen so we
              // can place it explicitly to the right of "Save new version".
              ...previewCommands,
              {
                name: "view-review",
                keyCommand: "view-review",
                position: "right",
                render: () => (
                  <a
                    href={`/review/${id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open review page"
                    title="Open review page"
                    className="inline-flex items-center px-3 py-1"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                ),
              },
              {
                name: "copy-review-link",
                keyCommand: "copy-review-link",
                position: "right",
                render: () => (
                  <button
                    type="button"
                    aria-label="Copy review link"
                    title="Copy review link"
                    className="inline-flex items-center px-3 py-1"
                    onMouseDown={keepFocus}
                    onClick={async (event) => {
                      event.stopPropagation()
                      try {
                        await navigator.clipboard.writeText(`${window.location.origin}/review/${id}`)
                        showReviewToast("success", "Review link copied")
                      } catch {
                        showReviewToast("error", "Could not copy link")
                      }
                    }}
                  >
                    <Copy aria-hidden="true" className="size-3.5" />
                  </button>
                ),
              },
              {
                name: "save-version",
                keyCommand: "save-version",
                position: "right",
                render: () => (
                  <button
                    type="submit"
                    form="review-edit-form"
                    disabled={!markdown.trim() || isSaving}
                    aria-label="Save new version"
                    title="Save new version (Ctrl/Cmd+S)"
                    className="inline-flex items-center gap-1.5 px-2 font-sans text-xs font-medium disabled:opacity-50"
                    onMouseDown={keepFocus}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {isSaving ? (
                      <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                    ) : (
                      <Save aria-hidden="true" className="size-3.5" />
                    )}
                    Save new version
                  </button>
                ),
              },
              ...(fullscreenCommand ? [fullscreenCommand] : []),
            ]}
            visibleDragbar={false}
            textareaProps={{
              "aria-label": "Review Markdown",
              spellCheck: true,
              onKeyDown: (event) => {
                if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
                  event.preventDefault()
                  save()
                }
              },
            }}
          />
        </div>
        <div className="sticky bottom-0 z-10 -mx-1 flex items-center justify-between gap-4 border-t border-border bg-background/95 px-1 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Saving creates a new version.
          </p>
          <Button
            type="submit"
            className="min-h-11 shrink-0"
            disabled={!markdown.trim() || isSaving}
            onMouseDown={keepFocus}
          >
            {isSaving ? (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            ) : (
              <Save data-icon="inline-start" />
            )}
            {isSaving ? "Saving…" : "Save new version"}
          </Button>
        </div>
      </form>
    </section>
  )
}
