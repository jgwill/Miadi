"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { PERSONAS, type MessageSegment } from "@miadi/ncp-story-studio/agents"
import { askAgent } from "../lib/actions"

interface RosterCard {
  id: string
  glyph: string
  display: string
  color: string
}

interface Turn {
  role: "user" | "agent"
  content: string
  segments?: MessageSegment[]
  unresolved?: string[]
  provenance?: { model_id: string; context_mode: string; context_characters: number }
  live?: boolean
}

const WELCOME: Turn = {
  role: "agent",
  content:
    "🌸 This is the lattice for this story. Ask about a beat, a player, or what a perspective is " +
    "carrying, and the answer will link to the element it is about.",
}

/**
 * The conversation, held apart from the panel that shows it.
 *
 * On a phone the panel lives in a bottom sheet that unmounts when it closes, and
 * a chat that forgot itself every time the sheet was pulled down — the answer,
 * and the half-typed next question — is a chat nobody finishes. The studio owns
 * this hook, so the transcript outlives any one sheet.
 */
export function useAgentConversation(projectId: string) {
  const [turns, setTurns] = useState<Turn[]>([WELCOME])
  const [message, setMessage] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [dryRun, setDryRun] = useState(false)
  const [roster, setRoster] = useState<RosterCard[]>([])
  const [busy, startTransition] = useTransition()

  // The turn runs as a server action, so it carries the same credential the
  // saves carry and the browser never holds a token.
  const send = () => {
    const text = message.trim()
    if (text.length === 0) return
    setError(null)
    const history = turns
      .filter((turn) => turn !== WELCOME)
      .map((turn) => ({ role: turn.role, content: turn.content }))
    setTurns((current) => [...current, { role: "user", content: text }])
    setMessage("")
    startTransition(async () => {
      const result = await askAgent({ projectId, message: text, history, live: !dryRun })
      if (!result.ok || !result.data) {
        setError(result.error ?? "The agent could not answer.")
        return
      }
      setRoster(result.data.roster ?? [])
      setTurns((current) => [
        ...current,
        {
          role: "agent",
          content: result.data!.text,
          segments: result.data!.segments,
          unresolved: result.data!.unresolved,
          provenance: result.data!.provenance,
          live: result.data!.live,
        },
      ])
    })
  }

  return { turns, message, setMessage, error, dryRun, setDryRun, roster, busy, send }
}

export type AgentConversation = ReturnType<typeof useAgentConversation>

interface Props {
  conversation: AgentConversation
  onOpenElement: (kind: string, id: string) => void
  /** Shown as a Done button in the header, for when the panel is a sheet. */
  onClose?: () => void
}

export function AgentPanel({ conversation, onOpenElement, onClose }: Props) {
  const { turns, message, setMessage, error, dryRun, setDryRun, roster, busy, send } = conversation
  const transcript = useRef<HTMLDivElement>(null)

  // A new turn scrolls the transcript, so an answer is not written below the fold.
  useEffect(() => {
    transcript.current?.scrollTo({ top: transcript.current.scrollHeight, behavior: "smooth" })
  }, [turns, busy])

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-800 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-xs uppercase tracking-widest text-slate-500">Reading positions</p>
          <span className="flex items-center gap-3">
            <label className="flex min-h-9 items-center gap-2 font-mono text-xs text-slate-500">
              <input type="checkbox" checked={dryRun} onChange={(event) => setDryRun(event.target.checked)} />
              dry run
            </label>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="min-h-9 rounded border border-slate-700 px-3 text-xs text-slate-300 hover:border-slate-600"
              >
                Done
              </button>
            ) : null}
          </span>
        </div>
        {roster.length > 0 ? (
          <p className="mt-1 flex flex-wrap gap-2 text-xs">
            {roster.map((persona) => (
              <span key={persona.id} style={{ color: persona.color }}>
                {persona.glyph} {persona.display}
              </span>
            ))}
          </p>
        ) : null}
      </div>

      <div ref={transcript} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3">
        {turns.map((turn, index) => (
          <div
            key={index}
            className={`rounded-xl px-3 py-2 text-sm ${
              turn.role === "user"
                ? "ml-8 rounded-tr-none bg-indigo-600 text-white"
                : "mr-4 rounded-tl-none border border-slate-800 bg-slate-900 text-slate-200"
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
                      className="mx-0.5 rounded border border-indigo-500/30 bg-indigo-500/20 px-1.5 py-0.5 text-indigo-300 underline-offset-2 hover:underline"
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
              <p className="mt-2 font-mono text-xs text-amber-400">
                links to nothing in this story: {turn.unresolved.join(", ")}
              </p>
            ) : null}
            {turn.provenance ? (
              <p className="mt-2 font-mono text-xs text-slate-500">
                {turn.live === false ? "dry run · " : ""}
                {turn.provenance.model_id} · context {turn.provenance.context_mode} ·{" "}
                {turn.provenance.context_characters} chars
              </p>
            ) : null}
          </div>
        ))}

        {busy ? (
          <div className="mr-4 flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-3">
            {(["mia", "miette", "ava8"] as const).map((id, index) => (
              <span
                key={id}
                className="inline-block h-2 w-2 animate-bounce rounded-full"
                style={{ background: PERSONAS[id].color, animationDelay: `${index * 150}ms` }}
              />
            ))}
            <span className="ml-2 font-mono text-xs text-slate-500">reading the lattice…</span>
          </div>
        ) : null}

        {error ? (
          <p className="rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-400">{error}</p>
        ) : null}
      </div>

      <div className="border-t border-slate-800 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <textarea
          rows={2}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault()
              send()
            }
          }}
          placeholder="What does the first signpost do to the relationship?"
          className="w-full resize-none rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-base text-slate-200 outline-none focus:border-indigo-500 sm:text-sm"
        />
        <button
          type="button"
          onClick={send}
          disabled={busy || message.trim().length === 0}
          className="mt-2 min-h-10 w-full rounded bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
        >
          {busy ? "Reading…" : dryRun ? "Show the prompt" : "Ask"}
        </button>
      </div>
    </div>
  )
}
