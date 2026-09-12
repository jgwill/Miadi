"use client"

import { useRouter } from "next/navigation"
import { useCallback, useMemo, useState, useTransition } from "react"
import {
  orderedBeats,
  primaryNarrative,
  storyCompleteness,
  toNcpDocument,
  validateNcpDocument,
  type Dynamic,
  type Perspective,
  type Player,
  type Story,
  type Storypoint,
  type ValidationResult,
} from "@miadi/ncp-story-studio/schema"
import {
  addStorybeat,
  removeElement,
  removeStorybeat,
  updateStorybeat,
  upsertDynamicSafe,
  upsertPerspective,
  upsertPlayer,
  upsertStorypoint,
} from "./mutations"
import { StoryGraph } from "@miadi/ncp-story-studio/graph/react"
import { TONE_LEGEND } from "@miadi/ncp-story-studio/graph"
import { AgentPanel } from "./agent-panel"
import { BeatsPanel, type BeatEdit } from "./beats-panel"
import { ElementsPanel } from "./elements-panel"
import { TerminologyPanel } from "./terminology-panel"
import { ValidationPanel } from "./validation-panel"
import { saveStory } from "../lib/actions"

const VIEWS = [
  "overview",
  "graph",
  "storybeats",
  "perspectives",
  "players",
  "dynamics",
  "storypoints",
  "validation",
  "terminology",
] as const

type View = (typeof VIEWS)[number]

interface Props {
  projectId: string
  story: Story
  updatedAt: string
  editable: boolean
  initialValidation: ValidationResult
  readNotes: string[]
}

/** Two beats belong to the same series when they answer to the same perspectives. */
function sameScope(a: { perspectives?: { perspective_id: string }[] }, b: { perspectives?: { perspective_id: string }[] }): boolean {
  const key = (beat: { perspectives?: { perspective_id: string }[] }) =>
    (beat.perspectives ?? [])
      .map((ref) => ref.perspective_id)
      .sort()
      .join("+")
  return key(a) === key(b)
}

export function StudioClient({ projectId, story, updatedAt, editable, initialValidation, readNotes }: Props) {
  const router = useRouter()
  const [current, setCurrent] = useState<Story>(story)
  const [saved, setSaved] = useState<Story>(story)
  const [stamp, setStamp] = useState(updatedAt)
  const [view, setView] = useState<View>("overview")
  const [focusedBeatId, setFocusedBeatId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ kind: "ok" | "warn" | "error"; text: string } | null>(null)
  const [conflict, setConflict] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const narrative = primaryNarrative(current)
  const narrativeId = narrative?.id
  // Every edit returns a new story object, so identity is the honest test —
  // and it costs nothing on a 97-beat document.
  const dirty = current !== saved
  const validation = useMemo(
    () => (dirty ? validateNcpDocument(toNcpDocument(current)) : initialValidation),
    [current, dirty, initialValidation],
  )
  const completeness = useMemo(() => storyCompleteness(current), [current])

  const openElement = useCallback((kind: string, id: string) => {
    const target: Record<string, View> = {
      Beat: "storybeats",
      Player: "players",
      Perspective: "perspectives",
      Point: "storypoints",
    }
    setView(target[kind] ?? "overview")
    if (kind === "Beat") setFocusedBeatId(id)
    setChatOpen(false)
  }, [])

  const editBeat = useCallback(
    ({ beatId, patch }: BeatEdit) => {
      if (!narrativeId) return
      setCurrent((story) => updateStorybeat(story, narrativeId, beatId, patch))
    },
    [narrativeId],
  )

  const addBeat = useCallback(() => {
    if (!narrative || !narrativeId) return
    const beats = orderedBeats(narrative)
    const nextSequence = (beats[beats.length - 1]?.sequence ?? 0) + 1
    const id = `beat-${Date.now().toString(36)}`
    setCurrent((story) =>
      addStorybeat(story, narrativeId, {
        id,
        appreciation: "event",
        sequence: nextSequence,
        narrative_function: "past",
        summary: "",
      }),
    )
    setFocusedBeatId(id)
  }, [narrative, narrativeId])

  /**
   * Move a beat within its own series. A beat's sequence numbers a series — one
   * throughline's signposts, or its progressions — so renumbering the whole
   * narrative would destroy that numbering wherever it is not a single 1..n run
   * (the Shawshank export is exactly that case). Two beats of the same series
   * swap their sequence numbers; nothing else moves.
   */
  const moveBeat = useCallback(
    (beatId: string, direction: -1 | 1) => {
      if (!narrative || !narrativeId) return
      const beats = narrative.subtext.storybeats
      const beat = beats.find((candidate) => candidate.id === beatId)
      if (!beat) return
      const series = beats
        .filter((candidate) => candidate.appreciation === beat.appreciation && sameScope(candidate, beat))
        .sort((a, b) => a.sequence - b.sequence)
      const index = series.findIndex((candidate) => candidate.id === beatId)
      const neighbour = series[index + direction]
      if (!neighbour) return
      setCurrent((story) => {
        const swapped = updateStorybeat(story, narrativeId, beat.id, { sequence: neighbour.sequence })
        return updateStorybeat(swapped, narrativeId, neighbour.id, { sequence: beat.sequence })
      })
    },
    [narrative, narrativeId],
  )

  const save = (force = false) => {
    startTransition(async () => {
      const result = await saveStory({ projectId, story: current, expectedUpdatedAt: stamp, force })
      if (result.ok && result.data) {
        setSaved(current)
        setStamp(result.data.updatedAt)
        setConflict(false)
        setMessage({
          kind: result.note ? "warn" : "ok",
          text: result.note ?? `Saved at ${result.data.updatedAt.slice(11, 19)}.`,
        })
        return
      }
      const error = result.error ?? "Could not save."
      setConflict(error.includes("changed since it was read"))
      setMessage({ kind: "error", text: error })
    })
  }

  if (!narrative || !narrativeId) {
    return <p className="p-6 text-sm text-muted-foreground">This story has no narrative to show.</p>
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-0 lg:flex-row">
      <div className="min-w-0 flex-1">
        <nav className="flex gap-1 overflow-x-auto border-b border-border px-4 sm:px-6">
          {VIEWS.map((candidate) => (
            <button
              key={candidate}
              type="button"
              onClick={() => setView(candidate)}
              className={`shrink-0 border-b-2 px-3 py-2 text-sm ${
                view === candidate
                  ? "border-foreground font-medium"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {candidate}
              {candidate === "validation" && !validation.valid ? (
                <span className="ml-1 font-mono text-xs text-red-600 dark:text-red-400">
                  {validation.errors.length}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-2 sm:px-6">
          <p className="font-mono text-xs text-muted-foreground">
            {orderedBeats(narrative).length} beats · structure {Math.round(completeness.overall * 100)}% ·{" "}
            {dirty ? "unsaved changes" : `saved ${stamp.slice(0, 16).replace("T", " ")}`}
          </p>
          <div className="flex items-center gap-2">
            {message ? (
              <span
                className={`font-mono text-xs ${
                  message.kind === "ok"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : message.kind === "warn"
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-red-600 dark:text-red-400"
                }`}
              >
                {message.text}
              </span>
            ) : null}
            {conflict ? (
              <span className="flex gap-2">
                <button
                  type="button"
                  onClick={() => router.refresh()}
                  className="rounded border border-border px-2 py-1 text-xs"
                >
                  Reload theirs
                </button>
                <button
                  type="button"
                  onClick={() => save(true)}
                  className="rounded border border-amber-500 px-2 py-1 text-xs text-amber-700 dark:text-amber-400"
                >
                  Save mine anyway
                </button>
              </span>
            ) : null}
            {editable ? (
              <button
                type="button"
                onClick={() => save()}
                disabled={!dirty || pending}
                className="rounded bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-40"
              >
                {pending ? "Saving…" : "Save"}
              </button>
            ) : (
              <span className="font-mono text-xs text-muted-foreground">read-only</span>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {view === "overview" ? (
            <div className="space-y-6">
              <dl className="grid gap-4 sm:grid-cols-2">
                {[
                  ["Title", current.title],
                  ["Genre", current.genre ?? "—"],
                  ["Logline", current.logline ?? "—"],
                  ["Created", current.created_at ?? "—"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
                    <dd className="mt-1 text-sm">{value}</dd>
                  </div>
                ))}
              </dl>

              <section>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  Structure filled in
                </h2>
                <ul className="space-y-1">
                  {(
                    [
                      ["perspectives", completeness.perspectives],
                      ["players", completeness.players],
                      ["dynamics", completeness.dynamics],
                      ["storypoints", completeness.storypoints],
                      ["storybeats", completeness.storybeats],
                      ["toned beats", completeness.toned_beats],
                      ["moments", completeness.moments],
                    ] as const
                  ).map(([label, value]) => (
                    <li key={label} className="flex items-center gap-3">
                      <span className="w-28 font-mono text-xs text-muted-foreground">{label}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded bg-muted">
                        <span
                          className="block h-full bg-foreground"
                          style={{ width: `${Math.round(value * 100)}%` }}
                        />
                      </span>
                      <span className="w-10 text-right font-mono text-xs">{Math.round(value * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </section>

              {narrative.storytelling.overviews.length > 0 ? (
                <section>
                  <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    Overviews
                  </h2>
                  <ul className="space-y-2">
                    {narrative.storytelling.overviews.map((overview) => (
                      <li key={overview.id} className="rounded-lg border border-border bg-card p-3">
                        <p className="text-sm font-medium">{overview.summary ?? overview.id}</p>
                        {overview.storytelling ? (
                          <p className="mt-1 text-sm text-muted-foreground">{overview.storytelling}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {narrative.storytelling.moments.length > 0 ? (
                <section>
                  <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    Moments ({narrative.storytelling.moments.length})
                  </h2>
                  <ul className="space-y-2">
                    {narrative.storytelling.moments.map((moment) => (
                      <li key={moment.id} className="rounded-lg border border-border bg-card p-3">
                        <p className="text-sm font-medium">{moment.summary ?? moment.id}</p>
                        {moment.synopsis ? (
                          <p className="mt-1 text-sm text-muted-foreground">{moment.synopsis}</p>
                        ) : null}
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          {moment.setting ? `${moment.setting} · ` : ""}
                          {(moment.storybeats ?? []).length} beat
                          {(moment.storybeats ?? []).length === 1 ? "" : "s"}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          ) : null}

          {view === "graph" ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-card">
                <StoryGraph
                  narrative={narrative}
                  focusedBeatId={focusedBeatId}
                  onBeatClick={(beatId) => {
                    setFocusedBeatId(beatId)
                    setView("storybeats")
                  }}
                  className="text-foreground"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {(["abstraction", "spatial", "temporal"] as const).map((axis) => {
                  const entries = TONE_LEGEND.filter((entry) => entry.axis === axis)
                  const ring = entries[0]?.ring
                  return (
                    <div key={axis} className="rounded-lg border border-border p-3">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">
                        {axis} · {ring === 1 ? "centre" : ring === 2 ? "middle ring" : "outer ring"}
                      </p>
                      <ul className="mt-2 space-y-1">
                        {entries.map((entry) => (
                          <li key={entry.value} className="flex items-center gap-2 text-sm">
                            <span
                              className="inline-block h-3 w-3 rounded-full border border-border"
                              style={{ background: entry.color }}
                            />
                            {entry.value}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                Each beat is three rings: the filled centre is its abstraction, the middle ring its
                spatial tone, the outer ring its temporal tone. A grey ring means that axis is unset.
                Click a beat to open it.
              </p>
            </div>
          ) : null}

          {view === "storybeats" ? (
            <BeatsPanel
              narrative={narrative}
              focusedBeatId={focusedBeatId}
              editable={editable}
              onFocus={setFocusedBeatId}
              onEdit={editBeat}
              onAdd={addBeat}
              onRemove={(beatId) => setCurrent((story) => removeStorybeat(story, narrativeId, beatId))}
              onMove={moveBeat}
            />
          ) : null}

          {(["perspectives", "players", "dynamics", "storypoints"] as const).includes(view as never) ? (
            <ElementsPanel
              narrative={narrative}
              collection={view as "perspectives" | "players" | "dynamics" | "storypoints"}
              editable={editable}
              onUpsertPerspective={(perspective: Perspective) =>
                setCurrent((story) => upsertPerspective(story, narrativeId, perspective))
              }
              onUpsertPlayer={(player: Player) => setCurrent((story) => upsertPlayer(story, narrativeId, player))}
              onUpsertStorypoint={(storypoint: Storypoint) =>
                setCurrent((story) => upsertStorypoint(story, narrativeId, storypoint))
              }
              onUpsertDynamic={(dynamic: Dynamic) =>
                setCurrent((story) => upsertDynamicSafe(story, narrativeId, dynamic))
              }
              onRemove={(collection, id) => setCurrent((story) => removeElement(story, narrativeId, collection, id))}
              onAdd={(collection) => {
                const id = `${collection.replace(/s$/, "")}-${Date.now().toString(36)}`
                setCurrent((story) => {
                  if (collection === "perspectives") return upsertPerspective(story, narrativeId, { id })
                  if (collection === "players") return upsertPlayer(story, narrativeId, { id, name: "", role: "" })
                  if (collection === "dynamics") return upsertDynamicSafe(story, narrativeId, { id })
                  return upsertStorypoint(story, narrativeId, {
                    id,
                    appreciation: "domain",
                    narrative_function: "universe",
                  })
                })
              }}
            />
          ) : null}

          {view === "validation" ? <ValidationPanel validation={validation} readNotes={readNotes} /> : null}
          {view === "terminology" ? <TerminologyPanel /> : null}
        </div>
      </div>

      {/* Desktop: a column beside the work. Small screens: a drawer, because a
          chat stacked under 90 beats is a chat nobody reaches. */}
      <aside
        className={`bg-background lg:block lg:w-96 lg:border-l lg:border-border ${
          chatOpen ? "fixed inset-0 z-40" : "hidden"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border px-3 py-2 lg:hidden">
          <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Reading positions
          </span>
          <button type="button" onClick={() => setChatOpen(false)} className="rounded border border-border px-2 py-1 text-xs">
            close
          </button>
        </div>
        <div className="h-[calc(100vh-3rem)] lg:sticky lg:top-0 lg:h-[calc(100vh-3.5rem)]">
          <AgentPanel projectId={projectId} onOpenElement={openElement} />
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setChatOpen(true)}
        className="fixed bottom-6 right-6 z-30 rounded-full border border-border bg-card px-4 py-3 text-sm shadow-lg lg:hidden"
        aria-label="Open the reading positions"
      >
        🧠🌸🎨
      </button>
    </div>
  )
}
