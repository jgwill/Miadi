"use client"

import { useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { Check, Copy, Play } from "lucide-react"

export type VersionView = {
  version: number
  model: string
  title: string | null
  markdown: string
  created_at: string
}

export type ReviewView = {
  id: string
  title: string | null
  video_id: string | null
  channel: string | null
  created_at: string
  versions: VersionView[]
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  } catch {
    return iso
  }
}

export function ReviewView({ review }: { review: ReviewView }) {
  const [active, setActive] = useState(review.versions[0]?.version ?? 1)
  const [copied, setCopied] = useState(false)

  const current =
    review.versions.find((v) => v.version === active) ?? review.versions[0]

  async function copyMarkdown() {
    if (!current) return
    await navigator.clipboard.writeText(current.markdown)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* Header band */}
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8 md:py-12">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-primary">
            <span className="inline-block h-2 w-2 rounded-full bg-primary" aria-hidden />
            Miadi Review
          </div>

          <h1 className="text-balance text-2xl font-semibold leading-tight md:text-4xl">
            {review.title ?? "Untitled review"}
          </h1>

          <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Published</dt>
              <dd>{formatDate(review.created_at)}</dd>
            </div>
            {current && (
              <div className="flex items-center gap-1.5">
                <dt>model:</dt>
                <dd className="text-foreground">{current.model}</dd>
              </div>
            )}
            {review.channel && (
              <div className="flex items-center gap-1.5">
                <dt>channel:</dt>
                <dd className="text-foreground">{review.channel}</dd>
              </div>
            )}
          </dl>

          <div className="flex flex-wrap items-center gap-3">
            {review.video_id && (
              <a
                href={`https://youtu.be/${review.video_id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-secondary px-4 text-sm font-medium text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                <Play className="h-4 w-4" aria-hidden />
                Watch source
              </a>
            )}
            <button
              type="button"
              onClick={copyMarkdown}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              {copied ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copied ? "Copied" : "Copy markdown"}
            </button>
          </div>

          {review.versions.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="font-mono text-xs text-muted-foreground">versions:</span>
              {review.versions.map((v) => (
                <button
                  key={v.version}
                  type="button"
                  onClick={() => setActive(v.version)}
                  className={`min-h-9 rounded-md border px-3 font-mono text-xs transition-colors ${
                    v.version === active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  v{v.version}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Document body */}
      <article className="mx-auto max-w-3xl px-5 py-10 md:py-14">
        {current && (
          <div className="review-prose">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ children }) => (
                  <h1 className="mb-6 text-balance text-2xl font-semibold leading-tight md:text-3xl">
                    {children}
                  </h1>
                ),
                h2: ({ children }) => (
                  <h2 className="mb-4 mt-12 border-b border-border pb-2 text-xs font-semibold uppercase tracking-widest text-primary">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="mb-2 mt-8 text-lg font-semibold leading-snug">
                    {children}
                  </h3>
                ),
                p: ({ children }) => (
                  <p className="mb-4 leading-relaxed text-foreground/90">{children}</p>
                ),
                ul: ({ children }) => (
                  <ul className="mb-6 flex flex-col gap-3">{children}</ul>
                ),
                li: ({ children }) => (
                  <li className="rounded-md border border-border bg-card p-4 leading-relaxed text-foreground/90">
                    {children}
                  </li>
                ),
                strong: ({ children }) => (
                  <strong className="font-semibold text-foreground">{children}</strong>
                ),
                blockquote: ({ children }) => (
                  <blockquote className="mb-6 rounded-md border border-border bg-secondary px-4 py-3 font-mono text-sm text-muted-foreground [&_p]:mb-1 [&_a]:break-all [&_a]:text-primary">
                    {children}
                  </blockquote>
                ),
                a: ({ children, href }) => (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline underline-offset-2"
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {current.markdown}
            </ReactMarkdown>
          </div>
        )}
      </article>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-3xl px-5 py-6 font-mono text-xs text-muted-foreground">
          review id: <span className="text-foreground">{review.id}</span>
        </div>
      </footer>
    </main>
  )
}
