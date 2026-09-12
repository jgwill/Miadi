"use client"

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

function Field({
  label,
  value,
  disabled,
  onChange,
  className,
}: {
  label: string
  value: string
  disabled: boolean
  onChange: (next: string) => void
  className?: string
}) {
  return (
    <label className={`text-sm ${className ?? ""}`}>
      <span className="text-muted-foreground">{label}</span>
      <input
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
      />
    </label>
  )
}

function Select({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string
  value: string
  options: readonly string[]
  disabled: boolean
  onChange: (next: string) => void
}) {
  return (
    <label className="text-sm">
      <span className="text-muted-foreground">{label}</span>
      <select
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
      >
        <option value="">— unset —</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
}

/** The perspectives an element answers to, named rather than referenced by id. */
function perspectiveNames(narrative: Narrative, element: { perspectives?: { perspective_id: string }[] }): string[] {
  return (element.perspectives ?? []).map((ref) => {
    const perspective = narrative.subtext.perspectives.find((candidate) => candidate.id === ref.perspective_id)
    if (!perspective) return `${ref.perspective_id} (missing)`
    return perspective.summary ?? perspective.throughline ?? perspective.author_structural_pov ?? perspective.id
  })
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
  const items = narrative.subtext[collection]

  return (
    <div className="space-y-3">
      {editable ? (
        <button
          type="button"
          onClick={() => onAdd(collection)}
          className="rounded border border-border px-3 py-1.5 text-sm hover:bg-muted"
        >
          Add {collection.replace(/s$/, "")}
        </button>
      ) : null}

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
          No {collection} in this narrative.
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-lg border border-border bg-card p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2">
                  <code className="font-mono text-xs text-muted-foreground">{item.id}</code>
                  {perspectiveNames(narrative, item).map((name) => (
                    <span key={name} className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                      {name}
                    </span>
                  ))}
                </span>
                {editable ? (
                  <button
                    type="button"
                    onClick={() => onRemove(collection, item.id)}
                    className="rounded border border-border px-1.5 font-mono text-xs text-red-600 dark:text-red-400"
                    aria-label="Remove"
                  >
                    ×
                  </button>
                ) : null}
              </div>

              {collection === "perspectives" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Summary"
                    disabled={!editable}
                    value={(item as Perspective).summary ?? ""}
                    onChange={(summary) => onUpsertPerspective({ ...(item as Perspective), summary })}
                  />
                  <Select
                    label="Structural point of view"
                    disabled={!editable}
                    value={(item as Perspective).author_structural_pov ?? ""}
                    options={AUTHOR_STRUCTURAL_POV}
                    onChange={(pov) =>
                      onUpsertPerspective({
                        ...(item as Perspective),
                        author_structural_pov: (pov || undefined) as Perspective["author_structural_pov"],
                      })
                    }
                  />
                  <Field
                    label="Throughline (extension)"
                    disabled={!editable}
                    value={(item as Perspective).throughline ?? ""}
                    onChange={(throughline) => onUpsertPerspective({ ...(item as Perspective), throughline })}
                  />
                  <label className="text-sm sm:col-span-2">
                    <span className="text-muted-foreground">Storytelling</span>
                    <textarea
                      rows={3}
                      disabled={!editable}
                      value={(item as Perspective).storytelling ?? ""}
                      onChange={(event) =>
                        onUpsertPerspective({ ...(item as Perspective), storytelling: event.target.value })
                      }
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                    />
                  </label>
                </div>
              ) : null}

              {collection === "players" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Name"
                    disabled={!editable}
                    value={(item as Player).name}
                    onChange={(name) => onUpsertPlayer({ ...(item as Player), name })}
                  />
                  <Field
                    label="Role"
                    disabled={!editable}
                    value={(item as Player).role}
                    onChange={(role) => onUpsertPlayer({ ...(item as Player), role })}
                  />
                  <Field
                    label="Summary"
                    className="sm:col-span-2"
                    disabled={!editable}
                    value={(item as Player).summary ?? ""}
                    onChange={(summary) => onUpsertPlayer({ ...(item as Player), summary })}
                  />
                  <label className="text-sm sm:col-span-2">
                    <span className="text-muted-foreground">Storytelling</span>
                    <textarea
                      rows={3}
                      disabled={!editable}
                      value={(item as Player).storytelling ?? ""}
                      onChange={(event) => onUpsertPlayer({ ...(item as Player), storytelling: event.target.value })}
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                    />
                  </label>
                  <Field
                    label="Visual"
                    disabled={!editable}
                    value={(item as Player).visual ?? ""}
                    onChange={(visual) => onUpsertPlayer({ ...(item as Player), visual })}
                  />
                  <Field
                    label="Audio"
                    disabled={!editable}
                    value={(item as Player).audio ?? ""}
                    onChange={(audio) => onUpsertPlayer({ ...(item as Player), audio })}
                  />
                  {((item as Player).motivations ?? []).length > 0 ? (
                    <ul className="sm:col-span-2 space-y-1 font-mono text-xs text-muted-foreground">
                      {((item as Player).motivations ?? []).map((motivation, index) => (
                        <li key={index}>
                          {motivation.narrative_function}: {motivation.illustration}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {collection === "dynamics" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Dynamic"
                    disabled={!editable}
                    value={(item as Dynamic).dynamic ?? ""}
                    options={DYNAMIC_KINDS}
                    onChange={(dynamic) => onUpsertDynamic({ ...(item as Dynamic), dynamic: dynamic || undefined })}
                  />
                  <Select
                    label="Vector"
                    disabled={!editable}
                    value={(item as Dynamic).vector ?? ""}
                    options={DYNAMIC_VECTORS}
                    onChange={(vector) => onUpsertDynamic({ ...(item as Dynamic), vector: vector || undefined })}
                  />
                  {(item as Dynamic).custom_dynamic ? (
                    <p className="sm:col-span-2 font-mono text-xs text-amber-700 dark:text-amber-400">
                      custom_dynamic: {(item as Dynamic).custom_dynamic}
                    </p>
                  ) : null}
                  <Field
                    label="Summary"
                    className="sm:col-span-2"
                    disabled={!editable}
                    value={(item as Dynamic).summary ?? ""}
                    onChange={(summary) => onUpsertDynamic({ ...(item as Dynamic), summary })}
                  />
                </div>
              ) : null}

              {collection === "storypoints" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <p className="font-mono text-xs text-muted-foreground">
                    appreciation{" "}
                    <span className="text-foreground">
                      {(item as Storypoint).custom_appreciation ?? (item as Storypoint).appreciation}
                    </span>
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">
                    function{" "}
                    <span className="text-foreground">
                      {(item as Storypoint).custom_narrative_function ?? (item as Storypoint).narrative_function}
                    </span>
                  </p>
                  <Field
                    label="Summary"
                    className="sm:col-span-2"
                    disabled={!editable}
                    value={(item as Storypoint).summary ?? ""}
                    onChange={(summary) => onUpsertStorypoint({ ...(item as Storypoint), summary })}
                  />
                  <Field
                    label="Illustration"
                    className="sm:col-span-2"
                    disabled={!editable}
                    value={(item as Storypoint).illustration ?? ""}
                    onChange={(illustration) => onUpsertStorypoint({ ...(item as Storypoint), illustration })}
                  />
                  <label className="text-sm sm:col-span-2">
                    <span className="text-muted-foreground">Storytelling</span>
                    <textarea
                      rows={3}
                      disabled={!editable}
                      value={(item as Storypoint).storytelling ?? ""}
                      onChange={(event) =>
                        onUpsertStorypoint({ ...(item as Storypoint), storytelling: event.target.value })
                      }
                      className="mt-1 w-full rounded border border-border bg-background px-2 py-1.5 disabled:opacity-70"
                    />
                  </label>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
