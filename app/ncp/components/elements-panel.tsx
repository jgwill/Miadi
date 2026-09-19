"use client"

import { useState } from "react"
import {
  AUTHOR_STRUCTURAL_POV,
  DYNAMIC_KINDS,
  DYNAMIC_VECTORS,
  type Dynamic,
  type Narrative,
  type Perspective,
  type Player,
  type Storypoint,
} from "@miadi/ncp-story-studio/schema"
import {
  CARD_ACTION,
  CARD_ACTIONS,
  Chip,
  Eyebrow,
  Illustration,
  StudioButton,
  StudioInput,
  StudioSelect,
  StudioTextarea,
} from "./ui"

type Collection = "perspectives" | "players" | "dynamics" | "storypoints"

interface Props {
  narrative: Narrative
  collection: Collection
  editable: boolean
  onUpsertPerspective: (perspective: Perspective) => void
  onUpsertPlayer: (player: Player) => void
  onUpsertStorypoint: (storypoint: Storypoint) => void
  onUpsertDynamic: (dynamic: Dynamic) => void
  onRemove: (collection: Collection, id: string) => void
  onAdd: (collection: Collection) => void
}

const SINGULAR: Record<Collection, string> = {
  perspectives: "perspective",
  players: "player",
  dynamics: "dynamic",
  storypoints: "storypoint",
}

/**
 * A hue of its own for each player, from its id, so three players who share an
 * initial are still three faces — The Critique Circle, The Journal and Tushell
 * were three identical grey "T"s.
 */
function avatarHue(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % 360
}

/** The perspectives an element answers to, named rather than referenced by id. */
function perspectiveNames(narrative: Narrative, element: { perspectives?: { perspective_id: string }[] }): string[] {
  return (element.perspectives ?? []).map((ref) => {
    const perspective = narrative.subtext.perspectives.find((candidate) => candidate.id === ref.perspective_id)
    if (!perspective) return `${ref.perspective_id} (missing)`
    return perspective.summary ?? perspective.throughline ?? perspective.author_structural_pov ?? perspective.id
  })
}

function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <Eyebrow>{label}</Eyebrow>
      {children}
    </label>
  )
}

export function ElementsPanel({
  narrative,
  collection,
  editable,
  onUpsertPerspective,
  onUpsertPlayer,
  onUpsertStorypoint,
  onUpsertDynamic,
  onRemove,
  onAdd,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const items = narrative.subtext[collection]

  const header = (id: string) =>
    editable ? (
      <span className={CARD_ACTIONS}>
        <button
          type="button"
          onClick={() => setEditingId(editingId === id ? null : id)}
          aria-label="Edit"
          className={CARD_ACTION}
        >
          ✎
        </button>
        <button
          type="button"
          onClick={() => {
            setEditingId(null)
            onRemove(collection, id)
          }}
          aria-label="Remove"
          className={`${CARD_ACTION} hover:text-rose-400`}
        >
          ×
        </button>
      </span>
    ) : null

  const shell = (id: string, children: React.ReactNode, className = "") => (
    <div
      key={id}
      className={`group relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900 p-4 transition-all hover:border-indigo-500/40 sm:p-5 ${className}`}
    >
      <span className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-indigo-500 to-purple-500 opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:opacity-60" />
      {children}
      {header(id)}
    </div>
  )

  return (
    <div className="space-y-4">
      {editable ? <StudioButton onClick={() => onAdd(collection)}>Add {SINGULAR[collection]}</StudioButton> : null}

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 p-6 text-sm text-slate-500">
          No {collection} in this narrative yet.
        </p>
      ) : null}

      {collection === "perspectives" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {(items as Perspective[]).map((item) =>
            shell(
              item.id,
              editingId === item.id ? (
                <div className="space-y-3">
                  <Labelled label="Summary">
                    <StudioInput
                      value={item.summary ?? ""}
                      onChange={(event) => onUpsertPerspective({ ...item, summary: event.target.value })}
                    />
                  </Labelled>
                  <Labelled label="Structural point of view">
                    <StudioSelect
                      value={item.author_structural_pov ?? ""}
                      onChange={(event) =>
                        onUpsertPerspective({
                          ...item,
                          author_structural_pov: (event.target.value || undefined) as Perspective["author_structural_pov"],
                        })
                      }
                    >
                      <option value="">— unset —</option>
                      {AUTHOR_STRUCTURAL_POV.map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </StudioSelect>
                  </Labelled>
                  <Labelled label="Throughline">
                    <StudioInput
                      value={item.throughline ?? ""}
                      onChange={(event) => onUpsertPerspective({ ...item, throughline: event.target.value })}
                    />
                  </Labelled>
                  <Labelled label="Storytelling">
                    <StudioTextarea
                      rows={4}
                      value={item.storytelling ?? ""}
                      onChange={(event) => onUpsertPerspective({ ...item, storytelling: event.target.value })}
                    />
                  </Labelled>
                  <StudioButton variant="primary" onClick={() => setEditingId(null)}>
                    Done
                  </StudioButton>
                </div>
              ) : (
                <>
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <h4 className="font-bold text-slate-200">{item.summary ?? item.id}</h4>
                    {item.author_structural_pov ? <Chip tone="indigo">pov: {item.author_structural_pov}</Chip> : null}
                  </div>
                  {item.throughline ? <Eyebrow>{item.throughline}</Eyebrow> : null}
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {item.storytelling ?? "No description provided."}
                  </p>
                </>
              ),
            ),
          )}
        </div>
      ) : null}

      {collection === "players" ? (
        <div className="space-y-4">
          {(items as Player[]).map((item) =>
            shell(
              item.id,
              editingId === item.id ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labelled label="Name">
                      <StudioInput
                        value={item.name}
                        onChange={(event) => onUpsertPlayer({ ...item, name: event.target.value })}
                      />
                    </Labelled>
                    <Labelled label="Role">
                      <StudioInput
                        value={item.role}
                        onChange={(event) => onUpsertPlayer({ ...item, role: event.target.value })}
                      />
                    </Labelled>
                  </div>
                  <Labelled label="Summary">
                    <StudioInput
                      value={item.summary ?? ""}
                      onChange={(event) => onUpsertPlayer({ ...item, summary: event.target.value })}
                    />
                  </Labelled>
                  <Labelled label="Storytelling">
                    <StudioTextarea
                      rows={4}
                      value={item.storytelling ?? ""}
                      onChange={(event) => onUpsertPlayer({ ...item, storytelling: event.target.value })}
                    />
                  </Labelled>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labelled label="Visual">
                      <StudioInput
                        value={item.visual ?? ""}
                        onChange={(event) => onUpsertPlayer({ ...item, visual: event.target.value })}
                      />
                    </Labelled>
                    <Labelled label="Audio">
                      <StudioInput
                        value={item.audio ?? ""}
                        onChange={(event) => onUpsertPlayer({ ...item, audio: event.target.value })}
                      />
                    </Labelled>
                  </div>
                  <StudioButton variant="primary" onClick={() => setEditingId(null)}>
                    Done
                  </StudioButton>
                </div>
              ) : (
                <div className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border text-lg font-semibold"
                    style={{
                      background: `hsl(${avatarHue(item.id)} 45% 18%)`,
                      borderColor: `hsl(${avatarHue(item.id)} 55% 38%)`,
                      color: `hsl(${avatarHue(item.id)} 85% 80%)`,
                    }}
                  >
                    {(item.name || "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <h4 className="font-bold text-slate-200">{item.name}</h4>
                    <p className="mb-2 text-xs uppercase tracking-wider text-indigo-400">{item.role || "role unset"}</p>
                    {item.summary ? <p className="text-sm text-slate-400">{item.summary}</p> : null}
                    {item.storytelling ? (
                      <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.storytelling}</p>
                    ) : null}
                    {item.visual ? (
                      <p className="my-2 border-l-2 border-slate-700 pl-2 text-xs italic text-slate-500">
                        🎨 {item.visual}
                      </p>
                    ) : null}
                    {item.audio ? (
                      <p className="my-2 border-l-2 border-slate-700 pl-2 text-xs italic text-slate-500">
                        🔊 {item.audio}
                      </p>
                    ) : null}
                    {(item.motivations ?? []).length > 0 ? (
                      <ul className="mt-2 space-y-1">
                        {(item.motivations ?? []).map((motivation, index) => (
                          <li key={index} className="font-mono text-xs text-slate-500">
                            {motivation.narrative_function}: {motivation.illustration}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {perspectiveNames(narrative, item).length > 0 ? (
                      <p className="mt-2 flex flex-wrap gap-2">
                        {perspectiveNames(narrative, item).map((name) => (
                          <Chip key={name}>{name}</Chip>
                        ))}
                      </p>
                    ) : null}
                  </div>
                </div>
              ),
            ),
          )}
        </div>
      ) : null}

      {collection === "dynamics" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {(items as Dynamic[]).map((item) =>
            shell(
              item.id,
              editingId === item.id ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labelled label="Dynamic">
                      <StudioSelect
                        value={item.dynamic ?? ""}
                        onChange={(event) => onUpsertDynamic({ ...item, dynamic: event.target.value || undefined })}
                      >
                        <option value="">— unset —</option>
                        {DYNAMIC_KINDS.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </StudioSelect>
                    </Labelled>
                    <Labelled label="Vector">
                      <StudioSelect
                        value={item.vector ?? ""}
                        onChange={(event) => onUpsertDynamic({ ...item, vector: event.target.value || undefined })}
                      >
                        <option value="">— unset —</option>
                        {DYNAMIC_VECTORS.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </StudioSelect>
                    </Labelled>
                  </div>
                  <Labelled label="Summary">
                    <StudioInput
                      value={item.summary ?? ""}
                      onChange={(event) => onUpsertDynamic({ ...item, summary: event.target.value })}
                    />
                  </Labelled>
                  <Labelled label="Storytelling">
                    <StudioTextarea
                      rows={3}
                      value={item.storytelling ?? ""}
                      onChange={(event) => onUpsertDynamic({ ...item, storytelling: event.target.value })}
                    />
                  </Labelled>
                  <StudioButton variant="primary" onClick={() => setEditingId(null)}>
                    Done
                  </StudioButton>
                </div>
              ) : (
                <>
                  <div className="mb-3 flex items-start justify-between gap-3">
                    {/* The kind is what a dynamic is; the summary is what it says
                        about this story. Headed the other way round, a three-line
                        sentence in bold sat over a 10px name. */}
                    <div className="min-w-0">
                      <h4 className="font-bold capitalize leading-tight text-slate-100">
                        {(item.dynamic ?? item.custom_dynamic ?? "dynamic").replace(/_/g, " ")}
                      </h4>
                      {item.summary ? (
                        <p className="mt-1 text-sm leading-snug text-slate-300">{item.summary}</p>
                      ) : null}
                    </div>
                    {item.vector ? <Chip tone="indigo">{item.vector}</Chip> : null}
                  </div>
                  {item.custom_dynamic && item.dynamic ? (
                    <p className="mb-2">
                      <Chip tone="amber">source: {item.custom_dynamic}</Chip>
                    </p>
                  ) : null}
                  {item.storytelling ? (
                    <p className="text-sm leading-relaxed text-slate-400">{item.storytelling}</p>
                  ) : null}
                </>
              ),
            ),
          )}
        </div>
      ) : null}

      {collection === "storypoints" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {(items as Storypoint[]).map((item) =>
            shell(
              item.id,
              editingId === item.id ? (
                <div className="space-y-3">
                  <Labelled label="Summary">
                    <StudioInput
                      value={item.summary ?? ""}
                      onChange={(event) => onUpsertStorypoint({ ...item, summary: event.target.value })}
                    />
                  </Labelled>
                  <Labelled label="Illustration">
                    <StudioInput
                      value={item.illustration ?? ""}
                      onChange={(event) => onUpsertStorypoint({ ...item, illustration: event.target.value })}
                    />
                  </Labelled>
                  <Labelled label="Storytelling">
                    <StudioTextarea
                      rows={4}
                      value={item.storytelling ?? ""}
                      onChange={(event) => onUpsertStorypoint({ ...item, storytelling: event.target.value })}
                    />
                  </Labelled>
                  <StudioButton variant="primary" onClick={() => setEditingId(null)}>
                    Done
                  </StudioButton>
                </div>
              ) : (
                <div className="flex h-full flex-col">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Eyebrow>
                        {(item.custom_appreciation ?? item.appreciation ?? "").toString().replace(/_/g, " ")}
                      </Eyebrow>
                      <h4 className="mt-1 text-lg font-bold leading-tight text-slate-200">
                        {item.summary ?? item.id}
                      </h4>
                    </div>
                    <Chip tone="indigo">
                      {(item.custom_narrative_function ?? item.narrative_function ?? "").toString()}
                    </Chip>
                  </div>
                  <div className="mb-4 flex-1">
                    {item.storytelling ? (
                      <p className="text-sm leading-relaxed text-slate-400">{item.storytelling}</p>
                    ) : (
                      <p className="text-sm italic text-slate-600">No storytelling defined.</p>
                    )}
                  </div>
                  {item.illustration ? (
                    <div className="border-t border-slate-800 pt-3">
                      <Illustration>{item.illustration}</Illustration>
                    </div>
                  ) : null}
                  {perspectiveNames(narrative, item).length > 0 ? (
                    <p className="mt-3 flex flex-wrap gap-2">
                      {perspectiveNames(narrative, item).map((name) => (
                        <Chip key={name}>{name}</Chip>
                      ))}
                    </p>
                  ) : null}
                </div>
              ),
            ),
          )}
        </div>
      ) : null}
    </div>
  )
}
