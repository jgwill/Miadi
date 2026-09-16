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
import {
  AXIS_ACCENT,
  Chip,
  Eyebrow,
  Illustration,
  StudioButton,
  StudioInput,
  StudioSelect,
  StudioTextarea,
  ToneChips,
} from "./ui"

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

/**
 * The beats as the prototype drew them: a gradient spine with the sequence
 * circles sitting on it and the cards alternating left and right, so the eye
 * reads the story as a line rather than a list. Editing opens in place — the
 * card becomes the form, and closes back into the same shape.
 */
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
  const [editingId, setEditingId] = useState<string | null>(null)
  const container = useRef<HTMLDivElement>(null)

  // A beat reached from the graph or from an agent link is scrolled to, not
  // just highlighted somewhere below the fold.
  useEffect(() => {
    if (!focusedBeatId || !container.current) return
    const element = container.current.querySelector(`[data-beat-id="${CSS.escape(focusedBeatId)}"]`)
    element?.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [focusedBeatId])

  const perspectiveName = (beat: Storybeat): string | undefined => {
    const ref = beat.perspectives?.[0]
    if (!ref) return undefined
    const perspective = narrative.subtext.perspectives.find((candidate) => candidate.id === ref.perspective_id)
    return perspective?.summary ?? perspective?.throughline ?? perspective?.author_structural_pov
  }

  if (beats.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-400">This narrative has no storybeats yet.</p>
        {editable ? (
          <StudioButton variant="primary" onClick={onAdd}>
            Add the first beat
          </StudioButton>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {editable ? (
        <StudioButton onClick={onAdd}>Add a beat</StudioButton>
      ) : null}

      <div
        ref={container}
        className="relative space-y-8 before:absolute before:inset-0 before:ml-5 before:h-full before:w-0.5 before:-translate-x-px before:bg-gradient-to-b before:from-transparent before:via-slate-700 before:to-transparent md:before:mx-auto md:before:translate-x-0"
      >
        {beats.map((beat, index) => {
          const focused = focusedBeatId === beat.id
          const editing = editingId === beat.id
          const name = perspectiveName(beat)
          return (
            <div
              key={beat.id}
              data-beat-id={beat.id}
              className={`group relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse ${
                focused || editing ? "z-10" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => onFocus(beat.id)}
                aria-label={`Beat ${beat.sequence}`}
                className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-slate-900 shadow transition-all md:order-1 md:group-even:translate-x-1/2 md:group-odd:-translate-x-1/2 ${
                  focused
                    ? "scale-110 border-indigo-400 bg-indigo-500/20"
                    : "border-slate-700 group-hover:border-indigo-500 group-hover:bg-indigo-500/20"
                }`}
              >
                <span className={`text-xs font-bold ${focused ? "text-white" : "text-slate-300"}`}>
                  {beat.sequence}
                </span>
              </button>

              <div
                className={`relative w-[calc(100%-4rem)] rounded-xl border bg-slate-900 p-4 transition-all md:w-[calc(50%-2.5rem)] ${
                  focused || editing
                    ? "border-indigo-500 ring-1 ring-indigo-500/50 shadow-[0_0_20px_rgba(99,102,241,0.15)]"
                    : "border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="mb-1 flex items-start justify-between gap-2">
                  <Eyebrow>{beat.appreciation}</Eyebrow>
                  <span className="flex items-center gap-2">
                    {name ? <span className="font-mono text-[10px] uppercase text-indigo-400">{name}</span> : null}
                    <Chip tone="indigo">{beat.custom_narrative_function ?? beat.narrative_function}</Chip>
                  </span>
                </div>

                {editing ? (
                  <div className="mt-3 space-y-3">
                    <label className="block">
                      <Eyebrow>Summary</Eyebrow>
                      <StudioInput
                        autoFocus
                        value={beat.summary ?? ""}
                        onChange={(event) => onEdit({ beatId: beat.id, patch: { summary: event.target.value } })}
                        placeholder="What this beat is"
                      />
                    </label>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <Eyebrow>Sequence</Eyebrow>
                        <StudioInput
                          type="number"
                          min={1}
                          step={1}
                          value={beat.sequence}
                          onChange={(event) => {
                            const next = Number.parseInt(event.target.value, 10)
                            if (Number.isInteger(next)) onEdit({ beatId: beat.id, patch: { sequence: next } })
                          }}
                        />
                      </label>
                      <label className="block">
                        <Eyebrow>Appreciation</Eyebrow>
                        <StudioSelect
                          value={beat.appreciation}
                          onChange={(event) =>
                            onEdit({
                              beatId: beat.id,
                              patch: { appreciation: event.target.value as Storybeat["appreciation"] },
                            })
                          }
                        >
                          {STORYBEAT_APPRECIATIONS.map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </StudioSelect>
                      </label>
                    </div>

                    <label className="block">
                      <Eyebrow>Illustration</Eyebrow>
                      <StudioInput
                        value={beat.illustration ?? ""}
                        onChange={(event) => onEdit({ beatId: beat.id, patch: { illustration: event.target.value } })}
                        placeholder="What it looks like"
                      />
                    </label>

                    <label className="block">
                      <Eyebrow>Storytelling</Eyebrow>
                      <StudioTextarea
                        rows={6}
                        value={beat.storytelling ?? ""}
                        onChange={(event) => onEdit({ beatId: beat.id, patch: { storytelling: event.target.value } })}
                        placeholder="Describe what happens…"
                      />
                    </label>

                    <fieldset>
                      <legend className="mb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                        Tones — all three, or none
                      </legend>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {(
                          [
                            ["abstraction", TONE_ABSTRACTION],
                            ["spatial", TONE_SPATIAL],
                            ["temporal", TONE_TEMPORAL],
                          ] as const
                        ).map(([axis, values]) => (
                          <label key={axis} className="block">
                            <span className={`text-[10px] font-bold uppercase ${AXIS_ACCENT[axis]}`}>{axis}</span>
                            <StudioSelect
                              value={beat.tones?.[axis] ?? ""}
                              onChange={(event) => {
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
                            >
                              <option value="">— unset —</option>
                              {values.map((value) => (
                                <option key={value} value={value}>
                                  {value}
                                </option>
                              ))}
                            </StudioSelect>
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                      <StudioButton variant="primary" onClick={() => setEditingId(null)}>
                        Done
                      </StudioButton>
                      <span className="flex items-center gap-2">
                        <StudioButton
                          onClick={() => onMove(beat.id, -1)}
                          title="Move earlier in this series"
                          aria-label="Move earlier"
                        >
                          ↑
                        </StudioButton>
                        <StudioButton
                          onClick={() => onMove(beat.id, 1)}
                          title="Move later in this series"
                          aria-label="Move later"
                        >
                          ↓
                        </StudioButton>
                        <StudioButton
                          variant="danger"
                          onClick={() => {
                            setEditingId(null)
                            onRemove(beat.id)
                          }}
                        >
                          Remove
                        </StudioButton>
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="block w-full cursor-text text-left"
                    onClick={() => {
                      onFocus(beat.id)
                      if (editable) setEditingId(beat.id)
                    }}
                    title={editable ? "Click to edit" : undefined}
                  >
                    <h4 className="mb-1 font-bold leading-snug text-slate-200">
                      {beat.summary ?? (beat.custom_narrative_function ?? beat.narrative_function).replace(/_/g, " ")}
                    </h4>
                    {beat.illustration ? (
                      <div className="mb-2">
                        <Illustration>{beat.illustration}</Illustration>
                      </div>
                    ) : null}
                    {beat.storytelling ? (
                      <p className="mb-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-400">
                        {beat.storytelling}
                      </p>
                    ) : null}
                    <div className="border-t border-slate-800 pt-3">
                      <ToneChips tones={beat.tones} />
                    </div>
                  </button>
                )}

                {editable && !editing ? (
                  <span className="absolute right-3 top-3 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => onMove(beat.id, -1)}
                      disabled={index === 0}
                      aria-label="Move earlier"
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-indigo-400 disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => onMove(beat.id, 1)}
                      disabled={index === beats.length - 1}
                      aria-label="Move later"
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-indigo-400 disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(beat.id)}
                      aria-label="Edit beat"
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-indigo-400"
                    >
                      ✎
                    </button>
                  </span>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
