"use client"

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
  reorderStorybeats,
  updateStorybeat,
  upsertDynamicSafe,
  upsertPerspective,
  upsertPlayer,
  upsertStorypoint,
} from "./mutations"
import { StoryGraph } from "@miadi/ncp-story-studio/graph/react"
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

export function StudioClient({ projectId, story, updatedAt, editable, initialValidation, readNotes }: Props) {
  const [current, setCurrent] = useState<Story>(story)
  const [saved, setSaved] = useState<Story>(story)
  const [stamp, setStamp] = useState(updatedAt)
  const [view, setView] = useState<View>("overview")
  const [focusedBeatId, setFocusedBeatId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const narrative = primaryNarrative(current)
  const narrativeId = narrative?.id
  const dirty = useMemo(() => JSON.stringify(current) !== JSON.stringify(saved), [current, saved])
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

  const moveBeat = useCallback(
    (beatId: string, direction: -1 | 1) => {
      if (!narrative || !narrativeId) return
      const ids = orderedBeats(narrative).map((beat) => beat.id)
      const index = ids.indexOf(beatId)
      const target = index + direction
      if (index === -1 || target < 0 || target >= ids.length) return
      const next = [...ids]
      next[index] = ids[target] as string
      next[target] = beatId
      setCurrent((story) => reorderStorybeats(story, narrativeId, next))
    },
    [narrative, narrativeId],
  )

  const save = () => {
    startTransition(async () => {
      const result = await saveStory({ projectId, story: current, expectedUpdatedAt: stamp })
      if (result.ok && result.data) {
        setSaved(current)
        setStamp(result.data.updatedAt)
        setMessage({ kind: "ok", text: `Saved at ${result.data.updatedAt.slice(11, 19)}.` })
        return
      }
      setMessage({ kind: "error", text: result.error ?? "Could not save." })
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
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {message.text}
              </span>
            ) : null}
            {editable ? (
              <button
                type="button"
                onClick={save}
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

      <aside className="w-full border-t border-border lg:w-96 lg:border-l lg:border-t-0">
        <div className="lg:sticky lg:top-0 lg:h-[calc(100vh-3.5rem)]">
          <AgentPanel projectId={projectId} onOpenElement={openElement} />
        </div>
      </aside>
    </div>
  )
}
