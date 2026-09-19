"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useState, useTransition } from "react"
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
import { Chip, Eyebrow, Field, Illustration, Meter, StudioButton, StudioHeading } from "./ui"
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

function isView(value: string | null): value is View {
  return value !== null && (VIEWS as readonly string[]).includes(value)
}

export function StudioClient({ projectId, story, updatedAt, editable, initialValidation, readNotes }: Props) {
  const router = useRouter()
  const params = useSearchParams()
  const [current, setCurrent] = useState<Story>(story)
  const [saved, setSaved] = useState<Story>(story)
  const [stamp, setStamp] = useState(updatedAt)
  // The view and the focused beat live in the URL, so a link can point at a
  // story's graph or at one beat inside it.
  const requestedView = params.get("view")
  const [view, setView] = useState<View>(isView(requestedView) ? requestedView : "overview")
  const [focusedBeatId, setFocusedBeatId] = useState<string | null>(params.get("beat"))
  const [message, setMessage] = useState<{ kind: "ok" | "warn" | "error"; text: string } | null>(null)
  const [conflict, setConflict] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  /** `null` means "decide from the story"; see `showCards`. */
  const [density, setDensity] = useState<"cards" | "compact" | null>(null)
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
  // How much each view holds, so the tab bar says where the story actually is.
  const counts = useMemo<Partial<Record<View, number>>>(() => {
    const first = primaryNarrative(current)
    if (!first) return {}
    return {
      storybeats: first.subtext.storybeats.length,
      perspectives: first.subtext.perspectives.length,
      players: first.subtext.players.length,
      dynamics: first.subtext.dynamics.length,
      storypoints: first.subtext.storypoints.length,
    }
  }, [current])

  // Cards are the default at every length: the card is what makes a beat
  // readable, and the line is navigable by dragging it. Compact stays one click
  // away for a long story someone wants to see the shape of.
  const showCards = density !== "compact"

  // Keep the address bar in step without a navigation: the state is already
  // here, and a reload should land on the same view.
  useEffect(() => {
    const next = new URLSearchParams(Array.from(params.entries()))
    if (view === "overview") next.delete("view")
    else next.set("view", view)
    if (focusedBeatId) next.set("beat", focusedBeatId)
    else next.delete("beat")
    const query = next.toString()
    const url = query.length > 0 ? `?${query}` : window.location.pathname
    window.history.replaceState(null, "", url)
    // `params` is intentionally not a dependency: this writes the URL, it does
    // not read it back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, focusedBeatId])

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
    return <p className="p-6 text-sm text-slate-400">This story has no narrative to show.</p>
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-0 lg:flex-row">
      <div className="min-w-0 flex-1">
        {/* Every view is reachable without dragging: the bar wraps rather than
            scrolling sideways, which hid `terminology` behind a drag. */}
        <nav className="flex flex-wrap gap-x-1 gap-y-0 border-b border-slate-800 px-4 sm:px-6">
          {VIEWS.map((candidate) => (
            <button
              key={candidate}
              type="button"
              onClick={() => setView(candidate)}
              className={`shrink-0 border-b-2 px-2.5 py-2 text-[13px] transition-colors sm:px-3 sm:text-sm ${
                view === candidate
                  ? "border-indigo-500 font-medium text-white"
                  : "border-transparent text-slate-500 hover:text-slate-200"
              }`}
            >
              {candidate}
              {counts[candidate] !== undefined ? (
                <span className="ml-1.5 font-mono text-[10px] text-slate-600">{counts[candidate]}</span>
              ) : null}
              {candidate === "validation" && !validation.valid ? (
                <span className="ml-1 font-mono text-xs text-rose-400">{validation.errors.length}</span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-2 sm:px-6">
          <p className="font-mono text-xs text-slate-500">
            {orderedBeats(narrative).length} beats · structure {Math.round(completeness.overall * 100)}% ·{" "}
            {dirty ? "unsaved changes" : `saved ${stamp.slice(0, 16).replace("T", " ")}`}
          </p>
          <div className="flex items-center gap-2">
            {message ? (
              <span
                className={`font-mono text-xs ${
                  message.kind === "ok"
                    ? "text-emerald-400"
                    : message.kind === "warn"
                      ? "text-amber-400"
                      : "text-rose-400"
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
                  className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:border-slate-600"
                >
                  Reload theirs
                </button>
                <button
                  type="button"
                  onClick={() => save(true)}
                  className="rounded border border-amber-500/50 px-2 py-1 text-xs text-amber-400 hover:border-amber-400"
                >
                  Save mine anyway
                </button>
              </span>
            ) : null}
            {editable ? (
              <StudioButton variant="primary" onClick={() => save()} disabled={!dirty || pending}>
                {pending ? "Saving…" : "Save"}
              </StudioButton>
            ) : (
              <span className="font-mono text-xs text-slate-500">read-only</span>
            )}
          </div>
        </div>

        <div className="bg-slate-950 p-4 text-slate-200 sm:p-6">
          {view === "overview" ? (
            <div className="mx-auto max-w-4xl space-y-8">
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-8">
                <h2 className="mb-6 border-b border-slate-800 pb-4 text-2xl font-bold text-white">
                  Story metadata
                </h2>
                <div className="grid gap-6 md:grid-cols-2">
                  <Field label="Title">
                    <span className="text-lg font-medium">{current.title}</span>
                  </Field>
                  <Field label="Genre">
                    <span className="text-lg font-medium">{current.genre ?? "—"}</span>
                  </Field>
                  <Field label="Logline" className="md:col-span-2">
                    {current.logline ? (
                      <span className="text-lg italic leading-relaxed text-slate-300">
                        &ldquo;{current.logline}&rdquo;
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </Field>
                  <Field label="Created">
                    <span className="font-mono text-sm text-slate-400">{current.created_at ?? "—"}</span>
                  </Field>
                  <Field label="Protocol">
                    <span className="font-mono text-sm text-indigo-400">NCP v1.1</span>
                  </Field>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900 p-8">
                <StudioHeading>{narrative.title}</StudioHeading>
                <ul className="space-y-2">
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
                    <Meter key={label} label={label} value={value} />
                  ))}
                </ul>

                {narrative.storytelling.overviews.length > 0 ? (
                  <div className="mt-6 space-y-4">
                    {narrative.storytelling.overviews.map((overview) => (
                      <div
                        key={overview.id}
                        className="rounded-lg border border-slate-800/60 bg-slate-950/50 p-4"
                      >
                        <p className="text-slate-300">{overview.summary ?? overview.id}</p>
                        {overview.storytelling ? (
                          <p className="mt-2 text-sm italic text-slate-400">{overview.storytelling}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {narrative.storytelling.moments.length > 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-8">
                  <StudioHeading>
                    Moments <span className="font-mono text-sm text-slate-500">({narrative.storytelling.moments.length})</span>
                  </StudioHeading>
                  <ul className="space-y-3">
                    {narrative.storytelling.moments.map((moment) => (
                      <li key={moment.id} className="rounded-lg border border-slate-800/60 bg-slate-950/50 p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-medium text-slate-200">{moment.summary ?? moment.id}</p>
                          <span className="flex gap-2">
                            {moment.setting ? <Chip>{moment.setting}</Chip> : null}
                            <Chip tone="indigo">
                              {(moment.storybeats ?? []).length} beat
                              {(moment.storybeats ?? []).length === 1 ? "" : "s"}
                            </Chip>
                          </span>
                        </div>
                        {moment.synopsis ? (
                          <p className="mt-2 text-sm leading-relaxed text-slate-400">{moment.synopsis}</p>
                        ) : null}
                        {moment.imperatives ? (
                          <div className="mt-2">
                            <Illustration>{moment.imperatives}</Illustration>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          {view === "graph" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-mono text-xs text-slate-500">
                  {orderedBeats(narrative).length} beats along one line — drag to pan, click a beat to open it
                </p>
                <span className="flex overflow-hidden rounded border border-slate-800">
                  {(["cards", "compact"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setDensity(option)}
                      className={`px-3 py-1 font-mono text-xs transition-colors ${
                        showCards === (option === "cards")
                          ? "bg-indigo-500/20 text-indigo-300"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </span>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                <StoryGraph
                  narrative={narrative}
                  focusedBeatId={focusedBeatId}
                  cards={showCards}
                  onBeatClick={(beatId) => {
                    setFocusedBeatId(beatId)
                    setView("storybeats")
                  }}
                  className="text-slate-400"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {(["abstraction", "spatial", "temporal"] as const).map((axis) => {
                  const entries = TONE_LEGEND.filter((entry) => entry.axis === axis)
                  const ring = entries[0]?.ring
                  return (
                    <div key={axis} className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                        {axis} · {ring === 1 ? "centre" : ring === 2 ? "middle ring" : "outer ring"}
                      </p>
                      <ul className="mt-2 space-y-1">
                        {entries.map((entry) => (
                          <li key={entry.value} className="flex items-center gap-2 text-sm text-slate-300">
                            <span
                              className="inline-block h-3 w-3 rounded-full border border-slate-700"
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
              <p className="text-xs text-slate-500">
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
        className={`bg-slate-950 lg:block lg:w-96 lg:border-l lg:border-slate-800 ${
          chatOpen ? "fixed inset-0 z-40" : "hidden"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 lg:hidden">
          <span className="font-mono text-xs uppercase tracking-wider text-slate-500">Reading positions</span>
          <button
            type="button"
            onClick={() => setChatOpen(false)}
            className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300"
          >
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
        className="fixed bottom-6 right-6 z-30 rounded-full border border-slate-700 bg-slate-900 px-4 py-3 text-sm shadow-lg shadow-indigo-900/20 lg:hidden"
        aria-label="Open the reading positions"
      >
        🧠🌸🎨
      </button>
    </div>
  )
}
