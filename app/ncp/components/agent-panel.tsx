"use client"

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react"
import { PERSONAS, type MessageSegment } from "@miadi/ncp-story-studio/agents"
import { askAgent } from "../lib/actions"
import { CredentialPanel } from "./credential-panel"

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
  provenance?: { model_id: string; context_mode: string; context_characters: number; trace?: string }
  live?: boolean
}

/** Not `crypto.randomUUID` alone: browsers offer it only on HTTPS, and a port on the tailnet may be HTTP. */
function newSessionId(): string {
  const id =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  return `ncp-studio-${id}`
}

const WELCOME: Turn = {
  role: "agent",
  content:
    "🌸 This is the lattice for this story. Ask about a beat, a player, or what a perspective is " +
    "carrying, and the answer will link to the element it is about.",
}

/**
 * The half-typed question, in a store only the panel subscribes to. Held in
 * the studio's own state, every keystroke re-rendered the ninety-beat list or
 * graph behind the chat sheet — over a second per key on a throttled phone.
 */
function createDraft() {
  let value = ""
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next: string) => {
      value = next
      listeners.forEach((listener) => listener())
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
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
  const [draft] = useState(createDraft)
  const [error, setError] = useState<string | null>(null)
  const [dryRun, setDryRun] = useState(false)
  const [roster, setRoster] = useState<RosterCard[]>([])
  const [busy, startTransition] = useTransition()
  // One id for this conversation, so its turns are grouped as one session in the traces.
  const sessionId = useRef<string | null>(null)

  // The turn runs as a server action, so it carries the same credential the
  // saves carry and the browser never holds a token.
  const send = () => {
    const text = draft.get().trim()
    if (text.length === 0) return
    setError(null)
    sessionId.current ??= newSessionId()
    const conversation = sessionId.current
    const history = turns
      .filter((turn) => turn !== WELCOME)
      .map((turn) => ({ role: turn.role, content: turn.content }))
    setTurns((current) => [...current, { role: "user", content: text }])
    draft.set("")
    startTransition(async () => {
      const result = await askAgent({ projectId, message: text, history, sessionId: conversation, live: !dryRun })
      if (!result.ok || !result.data) {
        const refused = (result.error ?? "").startsWith("Not authorized")
        setError(
          refused
            ? "This browser's credential no longer reaches this store. Enter a reader or writer token to ask."
            : (result.error ?? "The agent could not answer."),
        )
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

  return { turns, draft, error, dryRun, setDryRun, roster, busy, send }
}

export type AgentConversation = ReturnType<typeof useAgentConversation>

interface Props {
  conversation: AgentConversation
  onOpenElement: (kind: string, id: string) => void
  /**
   * What this browser carries. Asking needs at least a reader token; without
   * one the panel says so and offers the field, instead of letting a question
   * be typed that the server will refuse. The dry run — the prompt the studio
   * would send — is an author's tool, so only a writer sees it.
   */
  tier: "writer" | "reader" | null
  /** Shown as a Done button in the header, for when the panel is a sheet. */
  onClose?: () => void
  /** The studio's motion switch: off, a new turn jumps into view instead of gliding. */
  motion?: boolean
}

export function AgentPanel({ conversation, onOpenElement, onClose, tier, motion = true }: Props) {
  const { turns, draft, error, dryRun, setDryRun, roster, busy, send } = conversation
  const message = useSyncExternalStore(draft.subscribe, draft.get, draft.get)
  const canAsk = tier !== null
  const transcript = useRef<HTMLDivElement>(null)

  // A new turn scrolls the transcript, so an answer is not written below the fold.
  useEffect(() => {
    transcript.current?.scrollTo({ top: transcript.current.scrollHeight, behavior: motion ? "smooth" : "auto" })
    // Not on a change of the switch itself: that is no reason to scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns, busy])

  return (
    <div className="flex h-full flex-col">
      <div data-ncp-chat-head="" className="border-b border-slate-800 px-3 py-2 [@media(min-width:768px)_and_(min-height:501px)]:py-1">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-xs uppercase tracking-widest text-slate-500">Reading positions</p>
          <span className="flex items-center gap-3">
            {tier === "writer" ? (
              <label className="flex min-h-10 cursor-pointer items-center gap-2 font-mono text-xs text-slate-500 [@media(min-width:768px)_and_(min-height:501px)]:min-h-8">
                <input
                  type="checkbox"
                  role="switch"
                  checked={dryRun}
                  onChange={(event) => setDryRun(event.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className="relative h-5 w-9 rounded-full bg-slate-800 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-slate-400 after:transition-transform after:content-[''] peer-checked:bg-indigo-600 peer-checked:after:translate-x-4 peer-checked:after:bg-white peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400"
                />
                dry run
              </label>
            ) : null}
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 rounded border border-slate-700 px-4 text-xs text-slate-300 hover:border-slate-600"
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
                {turn.provenance.trace ? <span className="break-all"> · {turn.provenance.trace}</span> : null}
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

      {!canAsk ? (
        <div className="space-y-3 border-t border-slate-800 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p className="text-sm leading-relaxed text-slate-300">
            Asking needs a reader token for this store. Enter one here and the reading positions will answer;
            a writer token also lets you edit.
          </p>
          <CredentialPanel tier={tier} startOpen />
        </div>
      ) : (
      <div className="border-t border-slate-800 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [@media(min-width:768px)_and_(min-height:501px)]:flex [@media(min-width:768px)_and_(min-height:501px)]:items-end [@media(min-width:768px)_and_(min-height:501px)]:gap-2">
        <textarea
          rows={2}
          value={message}
          onChange={(event) => draft.set(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault()
              send()
            }
          }}
          placeholder="What does the first signpost do to the relationship?"
          className="block w-full min-w-0 resize-none rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-base text-slate-200 outline-none focus:border-indigo-500 sm:text-sm"
        />
        <button
          type="button"
          onClick={send}
          disabled={busy || message.trim().length === 0}
          className="mt-2 min-h-10 w-full rounded bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-40 [@media(min-width:768px)_and_(min-height:501px)]:mt-0 [@media(min-width:768px)_and_(min-height:501px)]:w-auto [@media(min-width:768px)_and_(min-height:501px)]:shrink-0 [@media(min-width:768px)_and_(min-height:501px)]:whitespace-nowrap"
        >
          {busy ? "Reading…" : dryRun && tier === "writer" ? "Show the prompt" : "Ask"}
        </button>
      </div>
      )}
    </div>
  )
}
