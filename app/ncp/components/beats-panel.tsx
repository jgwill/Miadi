"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { LayoutList, Plus, Rows3, Search, SlidersHorizontal, X } from "lucide-react"
import {
  STORYBEAT_APPRECIATIONS,
  TONE_ABSTRACTION,
  TONE_SPATIAL,
  TONE_TEMPORAL,
  orderedBeats,
  type Narrative,
  type Storybeat,
} from "@miadi/ncp-story-studio/schema"
import { toneRingColors } from "@miadi/ncp-story-studio/graph"
import {
  AXIS_ACCENT,
  CARD_ACTION,
  CARD_ACTIONS,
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
  patch: Partial<Omit<Storybeat, "id" | "tones">> & { tones?: Storybeat["tones"] | null }
}

interface Props {
  narrative: Narrative
  focusedBeatId: string | null
  editable: boolean
  onFocus: (beatId: string) => void
  /** The beat crossing the middle of the screen as the reader scrolls. */
  onReadingBeatChange?: (beatId: string) => void
  onEdit: (edit: BeatEdit) => void
  onAdd: () => void
  onRemove: (beatId: string) => void
  onMove: (beatId: string, direction: -1 | 1) => void
  /** The studio's motion switch: off, a jump to a beat lands instead of gliding. */
  motion?: boolean
}

type Layout = "cards" | "outline"

/** A per-browser preference, so a reader who chose the outline keeps it. */
const LAYOUT_KEY = "ncp.beats.layout"

/**
 * The layout this browser chose, or — until it chooses — the one that fits: on
 * a touch screen a story longer than two dozen beats opens as the outline,
 * eight beats a screen instead of one; everywhere else it opens as cards.
 */
function readLayout(beatCount: number): Layout {
  try {
    const stored = window.localStorage.getItem(LAYOUT_KEY)
    if (stored === "outline" || stored === "cards") return stored
  } catch {
    // Storage refused: fall through to the fitting default.
  }
  return beatCount > 24 && window.matchMedia("(pointer: coarse)").matches ? "outline" : "cards"
}

/** Focus changes closer together than this are a thumb travelling, not a choice. */
const RAPID_MS = 250

/**
 * Bring a beat into view. Most beats are centred. A beat taller than the room
 * between the sticky bar and the bottom bar opens at its top instead, just under
 * the sticky bar: centred, a thousand-pixel beat began mid-paragraph with its
 * heading hidden behind the bar.
 */
function placeBeat(element: Element, behavior: ScrollBehavior) {
  const rect = element.getBoundingClientRect()
  const sticky = document.querySelector("[data-ncp-sticky]")?.getBoundingClientRect().height ?? 0
  const bar = document.querySelector('nav[aria-label="Studio views"]')?.getBoundingClientRect()
  const below = bar && bar.height > 0 ? window.innerHeight - bar.top : 0
  const room = window.innerHeight - sticky - below
  if (rect.height > room - 24) {
    window.scrollTo({ top: window.scrollY + rect.top - sticky - 12, behavior })
    return
  }
  element.scrollIntoView({ behavior, block: "center" })
}

/**
 * The words a search found, marked where they stand, so a reader sees why a
 * beat matched instead of reading every card to find out.
 */
function Marked({ text, needle }: { text: string; needle: string }) {
  if (needle.length === 0) return <>{text}</>
  const lower = text.toLowerCase()
  const parts: React.ReactNode[] = []
  let from = 0
  let at = lower.indexOf(needle)
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at))
    parts.push(
      <mark key={at} className="rounded-sm bg-indigo-500/35 px-0.5 text-indigo-50">
        {text.slice(at, at + needle.length)}
      </mark>,
    )
    from = at + needle.length
    at = lower.indexOf(needle, from)
  }
  if (from < text.length) parts.push(text.slice(from))
  return <>{parts}</>
}

/**
 * Where a search matched, when it was not in the title: an outline row shows
 * only the title, and a row that matched on its telling looked like a row that
 * did not match at all. A few words either side of the first hit.
 */
function excerpt(beat: Storybeat, needle: string): string | undefined {
  if (needle.length === 0 || beatTitle(beat).toLowerCase().includes(needle)) return undefined
  for (const field of [beat.illustration, beat.storytelling]) {
    if (!field) continue
    const at = field.toLowerCase().indexOf(needle)
    if (at === -1) continue
    const start = Math.max(0, at - 32)
    const end = Math.min(field.length, at + needle.length + 48)
    return `${start > 0 ? "…" : ""}${field.slice(start, end).replace(/\s+/g, " ").trim()}${end < field.length ? "…" : ""}`
  }
  return undefined
}

/**
 * A beat's telling without what the card already shows: many stories open the
 * storytelling with the illustration word for word, and close it with a
 * bracketed production note ("[Emotional weight: …]") that reads as a note,
 * not as the telling.
 */
function tellingOf(beat: Storybeat): { body: string; note?: string } {
  let body = (beat.storytelling ?? "").trim()
  const illustration = (beat.illustration ?? "").trim()
  if (illustration.length > 0 && body.startsWith(illustration)) body = body.slice(illustration.length).trim()
  const trailing = /\n*\[([^\[\]]+)\]\s*$/.exec(body)
  if (trailing && trailing.index > 0) {
    return { body: body.slice(0, trailing.index).trim(), note: trailing[1]?.trim() }
  }
  if (trailing && trailing.index === 0) return { body: "", note: trailing[1]?.trim() }
  return { body }
}

function beatTitle(beat: Storybeat): string {
  return beat.summary || (beat.custom_narrative_function ?? beat.narrative_function).replace(/_/g, " ")
}

function matches(beat: Storybeat, needle: string): boolean {
  if (needle.length === 0) return true
  return [
    beat.summary,
    beat.storytelling,
    beat.illustration,
    beat.narrative_function,
    beat.custom_narrative_function,
    String(beat.sequence),
  ].some((field) => typeof field === "string" && field.toLowerCase().includes(needle))
}

/**
 * The beats as the prototype drew them: a gradient spine with the sequence
 * circles sitting on it and the cards alternating left and right, so the eye
 * reads the story as a line rather than a list. Editing opens in place — the
 * card becomes the form, and closes back into the same shape.
 *
 * A long story also reads as an outline — one line per beat, the focused one
 * opened into its card — and narrows by words or by appreciation, because
 * ninety cards are 30,000px of phone and the beat you want is rarely the next.
 */
export function BeatsPanel({
  narrative,
  focusedBeatId,
  editable,
  onFocus,
  onReadingBeatChange,
  onEdit,
  onAdd,
  onRemove,
  onMove,
  motion = true,
}: Props) {
  const beats = useMemo(() => orderedBeats(narrative), [narrative])
  // Read by the jump to a focused beat without making the switch itself a reason to jump.
  const motionRef = useRef(motion)
  motionRef.current = motion
  const [editingId, setEditingId] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [appreciation, setAppreciation] = useState<string | null>(null)
  const [layout, setLayout] = useState<Layout>("cards")
  const container = useRef<HTMLDivElement>(null)
  const lastFocusAt = useRef(0)
  const scrollTimer = useRef<number | undefined>(undefined)
  // True while the list is scrolling itself to a focused beat. The beats that
  // scroll passes are not where the reader is, and where it stops may not be
  // the beat either: the last few beats of a list cannot reach the middle of
  // the screen, so reporting the mid-screen beat there would pull the scrubber
  // off beat 90 the moment it arrived.
  //
  // It ends when the reader moves the page themselves — a wheel, a touch, a
  // key, a press — not on a timer: on a busy phone the observer's last
  // callbacks for the list's own scroll can arrive after any timer has run.
  const selfScroll = useRef(false)
  useEffect(() => {
    const readerMoves = () => {
      selfScroll.current = false
    }
    const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const
    for (const name of events) window.addEventListener(name, readerMoves, { capture: true, passive: true })
    return () => {
      for (const name of events) window.removeEventListener(name, readerMoves, { capture: true })
    }
  }, [])

  const [showFilters, setShowFilters] = useState(false)
  // Read once, on arrival: a story that grows past two dozen beats while it is
  // open does not switch layouts under the author.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setLayout(readLayout(beats.length)), [])

  const chooseLayout = (next: Layout) => {
    setLayout(next)
    try {
      window.localStorage.setItem(LAYOUT_KEY, next)
    } catch {
      // A private window may refuse storage; the choice still holds for this visit.
    }
  }

  const appreciations = useMemo(() => {
    const counts = new Map<string, number>()
    for (const beat of beats) counts.set(beat.appreciation, (counts.get(beat.appreciation) ?? 0) + 1)
    return [...counts.entries()]
  }, [beats])

  // The focused beat always stays in the list, whatever the filter says: a
  // beat reached from the scrubber or an agent link that the filter then hid
  // would be a jump to nowhere.
  const needle = query.trim().toLowerCase()
  const matching = useMemo(
    () =>
      beats.filter(
        (beat) => (appreciation === null || beat.appreciation === appreciation) && matches(beat, needle),
      ),
    [appreciation, beats, needle],
  )
  const shown = useMemo(
    () => beats.filter((beat) => beat.id === focusedBeatId || matching.includes(beat)),
    [beats, focusedBeatId, matching],
  )
  const filtering = needle.length > 0 || appreciation !== null
  const pinned = filtering && focusedBeatId !== null && !matching.some((beat) => beat.id === focusedBeatId)

  // A beat reached from the graph, the scrubber or an agent link is scrolled
  // to, not just highlighted somewhere below the fold. One jump glides. A run
  // of them — a thumb along the scrubber — scrolls once, when the thumb rests:
  // jumping the whole list on every beat crossed drove WebKit to 1.4 GB on an
  // iPhone profile, where a phone's page is killed long before that. The
  // scrubber's caption names the beat meanwhile.
  useEffect(() => {
    if (!focusedBeatId || !container.current) return
    const now = Date.now()
    const rapid = now - lastFocusAt.current < RAPID_MS
    lastFocusAt.current = now
    window.clearTimeout(scrollTimer.current)
    const reduced = !motionRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const go = (behavior: ScrollBehavior) => {
      const element = container.current?.querySelector(`[data-beat-id="${CSS.escape(focusedBeatId)}"]`)
      if (!element) return
      selfScroll.current = true
      placeBeat(element, behavior)
    }
    if (rapid) {
      scrollTimer.current = window.setTimeout(() => go("auto"), RAPID_MS)
      return
    }
    go(reduced ? "auto" : "smooth")
  }, [focusedBeatId, layout])
  useEffect(() => () => window.clearTimeout(scrollTimer.current), [])

  // Report the beat crossing the middle of the screen, so the scrubber follows
  // the reading instead of sitting where the last jump left it.
  useEffect(() => {
    const root = container.current
    if (!root || !onReadingBeatChange || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      (entries) => {
        if (selfScroll.current) return
        const crossing = entries.find((entry) => entry.isIntersecting)
        const id = crossing?.target.getAttribute("data-beat-id")
        if (id) onReadingBeatChange(id)
      },
      { rootMargin: "-50% 0px -50% 0px" },
    )
    root.querySelectorAll("[data-beat-id]").forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [onReadingBeatChange, shown, layout])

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

  const editor = (beat: Storybeat) => (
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
            inputMode="numeric"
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
          <StudioButton onClick={() => onMove(beat.id, -1)} title="Move earlier in this series" aria-label="Move earlier">
            ↑
          </StudioButton>
          <StudioButton onClick={() => onMove(beat.id, 1)} title="Move later in this series" aria-label="Move later">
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
  )

  /** The beat's card: its telling, or its form while it is being edited. */
  const card = (beat: Storybeat, index: number) => {
    const focused = focusedBeatId === beat.id
    const editing = editingId === beat.id
    const name = perspectiveName(beat)
    const telling = tellingOf(beat)
    return (
      <div
        className={`group relative rounded-xl border bg-slate-900 p-4 transition-all ${
          focused || editing
            ? "border-indigo-500 ring-1 ring-indigo-500/50 shadow-[0_0_20px_rgba(99,102,241,0.15)]"
            : "border-slate-800 hover:border-slate-700"
        }`}
      >
        <div className="mb-1 flex items-start justify-between gap-2">
          <Eyebrow>{beat.appreciation}</Eyebrow>
          <span className="flex min-w-0 flex-wrap items-center justify-end gap-2">
            {name ? <span className="truncate font-mono text-[10px] uppercase text-indigo-400">{name}</span> : null}
            <Chip tone="indigo">{beat.custom_narrative_function ?? beat.narrative_function}</Chip>
          </span>
        </div>

        {editing ? (
          editor(beat)
        ) : (
          <button
            type="button"
            className="block w-full cursor-text text-left"
            // With a mouse a click on the text opens the form, as it always
            // has. On touch a tap is how a reader chooses a beat, so it only
            // focuses; the ✎ in the card's action row edits.
            onClick={() => {
              onFocus(beat.id)
              if (editable && window.matchMedia("(hover: hover)").matches) setEditingId(beat.id)
            }}
            title={editable ? "Click to edit" : undefined}
          >
            <h4 className="mb-1 font-bold leading-snug text-slate-200">
              <Marked text={beatTitle(beat)} needle={needle} />
            </h4>
            {beat.illustration ? (
              <div className="mb-2">
                <Illustration>
                  <Marked text={beat.illustration} needle={needle} />
                </Illustration>
              </div>
            ) : null}
            {telling.body ? (
              <p className="mb-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-400">
                <Marked text={telling.body} needle={needle} />
              </p>
            ) : null}
            <div className="border-t border-slate-800 pt-3">
              <ToneChips tones={beat.tones} />
              {telling.note ? (
                <p className="mt-2 text-xs italic leading-relaxed text-slate-500">
                  <Marked text={telling.note} needle={needle} />
                </p>
              ) : null}
            </div>
          </button>
        )}

        {editable && !editing ? (
          <span className={CARD_ACTIONS}>
            <button
              type="button"
              onClick={() => onMove(beat.id, -1)}
              disabled={index === 0}
              aria-label="Move earlier"
              className={CARD_ACTION}
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => onMove(beat.id, 1)}
              disabled={index === beats.length - 1}
              aria-label="Move later"
              className={CARD_ACTION}
            >
              ↓
            </button>
            <button
              type="button"
              onClick={() => {
                onFocus(beat.id)
                setEditingId(beat.id)
              }}
              aria-label="Edit beat"
              className={CARD_ACTION}
            >
              ✎
            </button>
          </span>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Find a beat</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <StudioInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Find in ${beats.length} beats…`}
              className="pl-9 pr-9"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear the search"
                className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-slate-500 hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </label>
          {appreciations.length > 1 ? (
            <button
              type="button"
              onClick={() => setShowFilters((open) => !open)}
              aria-expanded={showFilters || appreciation !== null}
              aria-label="Filter by appreciation"
              className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded border transition-colors sm:hidden ${
                showFilters || appreciation !== null
                  ? "border-indigo-500/60 text-indigo-300"
                  : "border-slate-700 text-slate-400"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {appreciation !== null ? (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-indigo-400" aria-hidden="true" />
              ) : null}
            </button>
          ) : null}
          <span className="flex shrink-0 overflow-hidden rounded border border-slate-800" role="group" aria-label="Layout">
            {(["cards", "outline"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => chooseLayout(option)}
                aria-pressed={layout === option}
                aria-label={option}
                title={option}
                className={`flex min-h-10 min-w-10 items-center justify-center gap-1.5 px-2.5 font-mono text-xs transition-colors sm:min-h-9 sm:px-3 ${
                  layout === option ? "bg-indigo-500/20 text-indigo-300" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {option === "outline" ? (
                  <Rows3 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <LayoutList className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{option}</span>
              </button>
            ))}
          </span>
          {editable ? (
            <StudioButton onClick={onAdd} aria-label="Add a beat" className="flex shrink-0 items-center gap-1.5">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Add a beat</span>
            </StudioButton>
          ) : null}
        </div>

        {appreciations.length > 1 ? (
          // One row that scrolls sideways on a phone rather than wrapping into
          // three: these are filters, and a reader scans them, not reads them.
          // On a phone the row waits behind the filter button until asked for,
          // or while a filter is on; with room to spare it is always there.
          <div
            className={`-mx-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex sm:flex-wrap sm:overflow-visible sm:px-0 ${
              showFilters || appreciation !== null ? "flex" : "hidden"
            }`}
          >
            {[null, ...appreciations.map(([value]) => value)].map((value) => {
              const active = appreciation === value
              const count = value === null ? beats.length : appreciations.find(([name]) => name === value)?.[1]
              return (
                <button
                  key={value ?? "all"}
                  type="button"
                  onClick={() => setAppreciation(value)}
                  aria-pressed={active}
                  className={`min-h-9 shrink-0 rounded-full border px-3 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                    active
                      ? "border-indigo-500 bg-indigo-500/15 text-indigo-200"
                      : "border-slate-800 text-slate-500 hover:border-slate-700 hover:text-slate-300"
                  }`}
                >
                  {value ?? "all"} <span className="text-slate-600">{count}</span>
                </button>
              )
            })}
          </div>
        ) : null}

        {filtering ? (
          <p className="font-mono text-xs text-slate-500">
            {matching.length === 0 ? "nothing matches" : `${matching.length} of ${beats.length} beats`}
            {pinned ? " · the beat you are on stays in view" : ""}
          </p>
        ) : null}
      </div>

      {layout === "outline" ? (
        <div ref={container}>
        <ol className="space-y-1.5">
          {shown.map((beat) => {
            const index = beats.indexOf(beat)
            if (beat.id === focusedBeatId || beat.id === editingId) {
              return (
                <li key={beat.id} data-beat-id={beat.id} className="py-1">
                  {card(beat, index)}
                </li>
              )
            }
            const colors = toneRingColors(beat.tones)
            return (
              <li key={beat.id} data-beat-id={beat.id}>
                <button
                  type="button"
                  onClick={() => onFocus(beat.id)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-slate-800/70 bg-slate-900/60 px-3 py-2 text-left transition-colors hover:border-slate-700 active:border-indigo-500/50"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 bg-slate-950 font-mono text-[11px] font-bold text-slate-300"
                    style={{ borderColor: beat.tones ? colors.abstraction : "#334155" }}
                  >
                    {beat.sequence}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-[10px] uppercase tracking-widest text-slate-500">
                      {beat.appreciation} · {(beat.custom_narrative_function ?? beat.narrative_function).replace(/_/g, " ")}
                    </span>
                    <span className="line-clamp-2 text-sm leading-snug text-slate-200">
                      <Marked text={beatTitle(beat)} needle={needle} />
                    </span>
                    {excerpt(beat, needle) ? (
                      <span className="mt-0.5 line-clamp-2 text-xs italic leading-snug text-slate-400">
                        <Marked text={excerpt(beat, needle) ?? ""} needle={needle} />
                      </span>
                    ) : null}
                  </span>
                  <span className="flex shrink-0 gap-1" aria-hidden="true">
                    {(["abstraction", "spatial", "temporal"] as const).map((axis) => (
                      <span
                        key={axis}
                        className="flex h-4 w-4 items-center justify-center rounded font-mono text-[10px] font-bold"
                        style={{
                          background: beat.tones?.[axis] ? colors[axis] : "transparent",
                          color: beat.tones?.[axis] ? "#020617" : "#475569",
                          border: `1px solid ${beat.tones?.[axis] ? colors[axis] : "#1e293b"}`,
                        }}
                      >
                        {axis.slice(0, 1).toUpperCase()}
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        </div>
      ) : (
        <div
          ref={container}
          className="relative space-y-6 before:absolute before:inset-0 before:ml-4 before:h-full before:w-0.5 before:-translate-x-px before:bg-gradient-to-b before:from-transparent before:via-slate-700 before:to-transparent sm:space-y-8 lg:before:mx-auto lg:before:translate-x-0"
        >
          {shown.map((beat) => {
            const index = beats.indexOf(beat)
            const focused = focusedBeatId === beat.id
            const editing = editingId === beat.id
            return (
              <div
                key={beat.id}
                data-beat-id={beat.id}
                className={`relative flex items-center justify-between lg:justify-normal lg:odd:flex-row-reverse ${
                  focused || editing ? "z-10" : ""
                } [&:hover>button]:border-indigo-500`}
              >
                <button
                  type="button"
                  onClick={() => onFocus(beat.id)}
                  aria-label={`Beat ${beat.sequence}`}
                  className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-slate-900 shadow transition-all sm:h-10 sm:w-10 lg:order-1 lg:[div:nth-child(even)>&]:translate-x-1/2 lg:[div:nth-child(odd)>&]:-translate-x-1/2 ${
                    focused ? "scale-110 border-indigo-400 bg-indigo-500/20" : "border-slate-700"
                  }`}
                >
                  <span className={`text-[11px] font-bold sm:text-xs ${focused ? "text-white" : "text-slate-300"}`}>
                    {beat.sequence}
                  </span>
                </button>
                <div className="w-[calc(100%-2.75rem)] sm:w-[calc(100%-3.5rem)] lg:w-[calc(50%-2.5rem)]">
                  {card(beat, index)}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
