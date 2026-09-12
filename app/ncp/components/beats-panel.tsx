"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  STORYBEAT_APPRECIATIONS,
  TONE_ABSTRACTION,
  TONE_SPATIAL,
  TONE_TEMPORAL,
  orderedBeats,
  type Narrative,
  type Storybeat,
} from "@miadi/ncp-story-studio/schema"
import { TONE_COLORS, TONE_FALLBACK } from "@miadi/ncp-story-studio/graph"

export interface BeatEdit {
  beatId: string
  /** `tones: null` clears the tone object. */
  patch: Partial<Omit<Storybeat, "id">> & { tones?: Storybeat["tones"] | null }
}

interface Props {
  narrative: Narrative
  focusedBeatId: string | null
  editable: boolean
  onFocus: (beatId: string) => void
  onEdit: (edit: BeatEdit) => void
  onAdd: () => void
  onRemove: (beatId: string) => void
  onMove: (beatId: string, direction: -1 | 1) => void
}

function toneSwatch(axis: "abstraction" | "spatial" | "temporal", value: string | undefined) {
  const palette = TONE_COLORS[axis] as Record<string, string>
  return value ? (palette[value] ?? TONE_FALLBACK) : TONE_FALLBACK
}

export function BeatsPanel({
  narrative,
  focusedBeatId,
  editable,
  onFocus,
  onEdit,
  onAdd,
  onRemove,
  onMove,
}: Props) {
  const beats = useMemo(() => orderedBeats(narrative), [narrative])
  const [expanded, setExpanded] = useState<string | null>(focusedBeatId)
  const [showAll, setShowAll] = useState(false)
  const openBeatId = expanded ?? focusedBeatId
  const container = useRef<HTMLUListElement>(null)

  // A beat reached from the graph or from an agent link is scrolled to, not
  // just highlighted somewhere below the fold.
  useEffect(() => {
    if (!focusedBeatId || !container.current) return
    const element = container.current.querySelector(`[data-beat-id="${CSS.escape(focusedBeatId)}"]`)
    element?.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [focusedBeatId])

  if (beats.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">This narrative has no storybeats yet.</p>
        {editable ? (
          <button type="button" onClick={onAdd} className="rounded border border-border px-3 py-1.5 text-sm hover:bg-muted">
            Add the first beat
          </button>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {editable ? (
          <button type="button" onClick={onAdd} className="rounded border border-border px-3 py-1.5 text-sm hover:bg-muted">
            Add a beat
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setShowAll((value) => !value)}
          className="rounded border border-border px-3 py-1.5 text-sm hover:bg-muted"
        >
          {showAll ? "Collapse the telling" : "Read the whole thing"}
        </button>
      </div>

      <ul ref={container} className="space-y-2">
        {beats.map((beat, index) => {
          const isOpen = openBeatId === beat.id
          return (
            <li
              key={beat.id}
              id={`beat-${beat.id}`}
              data-beat-id={beat.id}
              className={`rounded-lg border bg-card p-3 ${
                focusedBeatId === beat.id ? "border-amber-400" : "border-border"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <button
                  type="button"
                  className="flex min-w-0 items-start gap-3 text-left"
                  onClick={() => {
                    setExpanded(isOpen ? null : beat.id)
                    onFocus(beat.id)
                  }}
                >
                  <span className="mt-0.5 font-mono text-xs text-muted-foreground">{beat.sequence}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">
                      {beat.summary ?? (beat.custom_narrative_function ?? beat.narrative_function).replace(/_/g, " ")}
                    </span>
                    <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                      {beat.appreciation} · {beat.custom_narrative_function ?? beat.narrative_function}
                      {beat.tones
                        ? ` · ${beat.tones.abstraction} / ${beat.tones.spatial} / ${beat.tones.temporal}`
                        : " · no tones"}
                    </span>
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="flex gap-1" title="abstraction / spatial / temporal">
                    {(["abstraction", "spatial", "temporal"] as const).map((axis) => (
                      <span
                        key={axis}
                        className="inline-block h-3 w-3 rounded-full border border-border"
                        style={{ background: toneSwatch(axis, beat.tones?.[axis]) }}
                      />
                    ))}
                  </span>
                  {editable ? (
                    <span className="flex gap-1 font-mono text-xs">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMove(beat.id, -1)}
                        className="rounded border border-border px-1.5 disabled:opacity-30"
                        aria-label="Move earlier"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={index === beats.length - 1}
                        onClick={() => onMove(beat.id, 1)}
                        className="rounded border border-border px-1.5 disabled:opacity-30"
                        aria-label="Move later"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemove(beat.id)}
                        className="rounded border border-border px-1.5 text-red-600 dark:text-red-400"
                        aria-label="Remove beat"
                      >
                        ×
                      </button>
                    </span>
                  ) : null}
                </div>
              </div>

              {showAll && !isOpen ? (
                <div className="mt-2 space-y-1 border-t border-border pt-2 text-sm">
                  {beat.illustration ? (
                    <p className="text-muted-foreground">{beat.illustration}</p>
                  ) : null}
                  {beat.storytelling ? <p className="whitespace-pre-wrap">{beat.storytelling}</p> : null}
                  {!beat.illustration && !beat.storytelling ? (
                    <p className="text-xs text-muted-foreground">Nothing written here yet.</p>
                  ) : null}
                </div>
              ) : null}

              {isOpen ? (
                <div className="mt-3 grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
                  <label className="text-sm">
                    <span className="text-muted-foreground">Summary</span>
                    <input
                      disabled={!editable}
                      value={beat.summary ?? ""}
                      onChange={(event) => onEdit({ beatId: beat.id, patch: { summary: event.target.value } })}
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="text-muted-foreground">Sequence</span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      disabled={!editable}
                      value={beat.sequence}
                      onChange={(event) => {
                        const next = Number.parseInt(event.target.value, 10)
                        if (Number.isInteger(next)) onEdit({ beatId: beat.id, patch: { sequence: next } })
                      }}
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                    />
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Numbers this beat inside its own series — a throughline&apos;s signposts, or its
                      progressions.
                    </span>
                  </label>
                  <label className="text-sm">
                    <span className="text-muted-foreground">Appreciation</span>
                    <select
                      disabled={!editable}
                      value={beat.appreciation}
                      onChange={(event) =>
                        onEdit({
                          beatId: beat.id,
                          patch: { appreciation: event.target.value as Storybeat["appreciation"] },
                        })
                      }
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                    >
                      {STORYBEAT_APPRECIATIONS.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm sm:col-span-2">
                    <span className="text-muted-foreground">Illustration</span>
                    <input
                      disabled={!editable}
                      value={beat.illustration ?? ""}
                      onChange={(event) => onEdit({ beatId: beat.id, patch: { illustration: event.target.value } })}
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                    />
                  </label>
                  <label className="text-sm sm:col-span-2">
                    <span className="text-muted-foreground">Storytelling</span>
                    <textarea
                      disabled={!editable}
                      rows={4}
                      value={beat.storytelling ?? ""}
                      onChange={(event) => onEdit({ beatId: beat.id, patch: { storytelling: event.target.value } })}
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                    />
                  </label>

                  <fieldset className="sm:col-span-2">
                    <legend className="text-xs uppercase tracking-wider text-muted-foreground">Tones</legend>
                    <div className="mt-1 grid gap-3 sm:grid-cols-3">
                      {(
                        [
                          ["abstraction", TONE_ABSTRACTION],
                          ["spatial", TONE_SPATIAL],
                          ["temporal", TONE_TEMPORAL],
                        ] as const
                      ).map(([axis, values]) => (
                        <label key={axis} className="text-sm">
                          <span className="text-muted-foreground">{axis}</span>
                          <select
                            disabled={!editable}
                            value={beat.tones?.[axis] ?? ""}
                            onChange={(event) => {
                              // Only the chosen axis is written — the other two
                              // are the author's to say, not this form's to
                              // invent. Clearing the last one removes the tone
                              // object rather than leaving an empty value the
                              // schema has no room for.
                              const next = {
                                abstraction: beat.tones?.abstraction,
                                spatial: beat.tones?.spatial,
                                temporal: beat.tones?.temporal,
                                [axis]: event.target.value || undefined,
                              }
                              const anySet = Object.values(next).some((value) => typeof value === "string")
                              onEdit({
                                beatId: beat.id,
                                patch: { tones: anySet ? (next as Storybeat["tones"]) : null },
                              })
                            }}
                            className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                          >
                            <option value="">— unset —</option>
                            {values.map((value) => (
                              <option key={value} value={value}>
                                {value}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
