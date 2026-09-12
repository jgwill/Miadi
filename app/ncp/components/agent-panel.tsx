"use client"

import { useState } from "react"
import type { MessageSegment } from "@miadi/ncp-story-studio/agents"

interface Turn {
  role: "user" | "agent"
  content: string
  segments?: MessageSegment[]
  unresolved?: string[]
  provenance?: { model_id: string; context_mode: string; context_characters: number }
}

interface Props {
  projectId: string
  onOpenElement: (kind: string, id: string) => void
}

export function AgentPanel({ projectId, onOpenElement }: Props) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dryRun, setDryRun] = useState(true)

  const send = async () => {
    const text = message.trim()
    if (text.length === 0) return
    setBusy(true)
    setError(null)
    const history = turns.map((turn) => ({ role: turn.role, content: turn.content }))
    setTurns((current) => [...current, { role: "user", content: text }])
    setMessage("")
    try {
      const response = await fetch("/api/ncp/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, message: text, history, dryRun }),
      })
      const payload = await response.json()
      if (!response.ok) {
        setError(payload.error ?? `The agent route answered ${response.status}.`)
        return
      }
      setTurns((current) => [
        ...current,
        {
          role: "agent",
          content: payload.text,
          segments: payload.segments,
          unresolved: payload.unresolved,
          provenance: payload.provenance,
        },
      ])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Reading positions</p>
        <label className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
          <input type="checkbox" checked={dryRun} onChange={(event) => setDryRun(event.target.checked)} />
          dry run
        </label>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {turns.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Ask about this story. 🧠 Mia reads structure, 🌸 Miette reads meaning, 🎨 Ava8 reads tone and
            musical shape. With <span className="font-mono">dry run</span> on, the route returns the prompt it
            would send and spends nothing.
          </p>
        ) : null}

        {turns.map((turn, index) => (
          <div
            key={index}
            className={`rounded-lg px-3 py-2 text-sm ${
              turn.role === "user" ? "ml-8 bg-muted" : "mr-4 border border-border bg-card"
            }`}
          >
            {turn.segments ? (
              <p className="whitespace-pre-wrap">
                {turn.segments.map((segment, segmentIndex) =>
                  segment.type === "text" ? (
                    <span key={segmentIndex}>{segment.text}</span>
                  ) : (
                    <button
                      key={segmentIndex}
                      type="button"
                      onClick={() => onOpenElement(segment.kind, segment.id)}
                      className="mx-0.5 rounded bg-indigo-500/15 px-1.5 py-0.5 text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300"
                    >
                      {segment.label}
                    </button>
                  ),
                )}
              </p>
            ) : (
              <p className="whitespace-pre-wrap">{turn.content}</p>
            )}
            {turn.unresolved && turn.unresolved.length > 0 ? (
              <p className="mt-2 font-mono text-xs text-amber-700 dark:text-amber-400">
                links to nothing in this story: {turn.unresolved.join(", ")}
              </p>
            ) : null}
            {turn.provenance ? (
              <p className="mt-2 font-mono text-xs text-muted-foreground">
                {turn.provenance.model_id} · context {turn.provenance.context_mode} ·{" "}
                {turn.provenance.context_characters} chars
              </p>
            ) : null}
          </div>
        ))}

        {error ? (
          <p className="rounded bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">{error}</p>
        ) : null}
      </div>

      <div className="border-t border-border p-3">
        <textarea
          rows={3}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault()
              void send()
            }
          }}
          placeholder="What does the first signpost do to the relationship?"
          className="w-full rounded border border-border bg-background px-2 py-1.5 text-sm"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={busy || message.trim().length === 0}
          className="mt-2 w-full rounded bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-50"
        >
          {busy ? "Reading…" : dryRun ? "Show the prompt" : "Ask"}
        </button>
      </div>
    </div>
  )
}
