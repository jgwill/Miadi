"use client"

import { useState } from "react"
import type { Narrative, ValidationIssue, ValidationResult } from "@miadi/ncp-story-studio/schema"
import { Chip } from "./ui"

/**
 * What the validator found, read as three different things rather than one long
 * list: what is wrong, what is worth knowing, and what the story deliberately
 * extends. Sixty-three identical notes are one line with a count — the paths
 * are still there, one disclosure away.
 */

/** What each code means, in words a reader can act on. */
const CODE_MEANING: Record<string, { title: string; says: string }> = {
  missing_field: {
    title: "A required field is empty",
    says: "The schema asks for this field and the story does not carry it.",
  },
  wrong_type: {
    title: "A field has the wrong shape",
    says: "An array where an object was written, or the other way round.",
  },
  unknown_enum_value: {
    title: "A value outside the canonical set",
    says: "Name it in the matching `custom_*` field to declare it deliberately.",
  },
  duplicate_id: {
    title: "Two elements share one id",
    says: "An id is identity — references cannot tell these apart.",
  },
  dangling_reference: {
    title: "A reference points at nothing",
    says: "The element it names is not in this narrative.",
  },
  duplicate_sequence: {
    title: "Two beats claim the same place",
    says: "Sequence numbers a series — one throughline's signposts, or its progressions.",
  },
  sequence_not_contiguous: {
    title: "A series has holes",
    says: "The numbers run, but some are missing. Often fine; sometimes a beat was removed.",
  },
  sequence_out_of_range: {
    title: "A sequence is past the canonical maximum",
    says: "Signposts run 1–4, progressions 1–16, events 1–64.",
  },
  extension_in_use: {
    title: "A declared extension is in use",
    says: "Not a defect: a field this workspace declares beyond canonical NCP.",
  },
  extension_not_allowed: {
    title: "An extension was used where none is allowed",
    says: "This document was checked with extensions disallowed.",
  },
  empty_collection: {
    title: "A collection is empty",
    says: "Nothing is wrong with it yet — there is simply nothing there.",
  },
  missing_recommended: {
    title: "Something the studio expects is unset",
    says: "The story works without it; it reads better with it.",
  },
}

interface Group {
  code: string
  severity: ValidationIssue["severity"]
  issues: ValidationIssue[]
}

/** One card per code: the kind of problem, with every place it occurs inside it. */
function groupIssues(issues: ValidationIssue[]): Group[] {
  const groups = new Map<string, Group>()
  for (const issue of issues) {
    const existing = groups.get(issue.code)
    if (existing) existing.issues.push(issue)
    else groups.set(issue.code, { code: issue.code, severity: issue.severity, issues: [issue] })
  }
  return [...groups.values()].sort((a, b) => b.issues.length - a.issues.length)
}

/** What the validator's ids mean in this story: a perspective by its name, a beat by its place. */
interface Reader {
  /** The message with every perspective id replaced by what the story calls it. */
  named: (message: string) => string
  /** The beats an issue is about — named by the validator, or found in its path. */
  beatsOf: (issue: ValidationIssue) => { id: string; label: string }[]
  openBeat: (beatId: string) => void
}

function makeReader(narrative: Narrative, openBeat: (beatId: string) => void): Reader {
  const names = narrative.subtext.perspectives.map((perspective) => ({
    id: perspective.id,
    name: perspective.summary ?? perspective.throughline ?? perspective.author_structural_pov ?? perspective.id,
  }))
  const beats = narrative.subtext.storybeats
  const label = (id: string): string | undefined => {
    const beat = beats.find((candidate) => candidate.id === id)
    if (!beat) return undefined
    const title = beat.summary || (beat.custom_narrative_function ?? beat.narrative_function).replace(/_/g, " ")
    return `${beat.appreciation} ${beat.sequence} · ${title}`
  }
  return {
    named: (message) => names.reduce((text, { id, name }) => text.split(id).join(name), message),
    beatsOf: (issue) => {
      const ids = new Set<string>(issue.elementIds ?? [])
      // A beat-level path names its beat by position in the first narrative.
      const at = /narratives\[0\]\.subtext\.storybeats\[(\d+)\]/.exec(issue.path)
      const byPath = at ? beats[Number(at[1])]?.id : undefined
      if (byPath) ids.add(byPath)
      return [...ids].flatMap((id) => {
        const text = label(id)
        return text ? [{ id, label: text }] : []
      })
    },
    openBeat,
  }
}

function BeatLinks({ beats, reader }: { beats: { id: string; label: string }[]; reader: Reader }) {
  if (beats.length === 0) return null
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {beats.map((beat) => (
        <button
          key={beat.id}
          type="button"
          onClick={() => reader.openBeat(beat.id)}
          className="min-h-9 max-w-full truncate rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 text-left text-xs text-indigo-200 hover:border-indigo-400 sm:min-h-7"
        >
          {beat.label} →
        </button>
      ))}
    </span>
  )
}

function PathNote({ paths }: { paths: string[] }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer py-1 font-mono text-[11px] text-slate-500 hover:text-slate-300">
        {paths.length === 1 ? "path" : `${paths.length} paths`}
      </summary>
      <ul className="mt-1 max-h-48 space-y-0.5 overflow-y-auto">
        {paths.map((path, index) => (
          <li key={`${path}-${index}`} className="break-all font-mono text-[11px] text-slate-500">
            {path}
          </li>
        ))}
      </ul>
    </details>
  )
}

/** How many places a card shows before "show all". */
const SHOWN = 8

function GroupCard({ group, reader }: { group: Group; reader: Reader }) {
  const [all, setAll] = useState(false)
  const meaning = CODE_MEANING[group.code]
  const tone =
    group.severity === "error"
      ? "border-rose-500/30 bg-rose-500/5"
      : group.code === "extension_in_use"
        ? "border-slate-800 bg-slate-900"
        : "border-amber-500/20 bg-amber-500/5"
  // Paths differ per instance; when the words do not, say them once.
  const shape = (message: string) => message.replace(/`[^`]*`/g, "`…`")
  const oneMessage = group.issues.every((issue) => shape(issue.message) === shape(group.issues[0]?.message ?? ""))
  const shown = all ? group.issues : group.issues.slice(0, SHOWN)
  return (
    <li className={`rounded-xl border p-3 sm:p-4 ${tone}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-medium text-slate-200">{meaning?.title ?? group.code}</p>
        <span className="flex items-center gap-2">
          <Chip tone={group.severity === "error" ? "rose" : "neutral"}>{group.code}</Chip>
          {group.issues.length > 1 ? <Chip>{group.issues.length}×</Chip> : null}
        </span>
      </div>
      {meaning ? <p className="mt-1 text-sm text-slate-400">{meaning.says}</p> : null}
      {oneMessage ? (
        <>
          <p className="mt-2 text-sm text-slate-300">{reader.named(group.issues[0]?.message ?? "")}</p>
          <BeatLinks
            beats={shown.flatMap((issue) => reader.beatsOf(issue)).filter(
              (beat, index, list) => list.findIndex((other) => other.id === beat.id) === index,
            )}
            reader={reader}
          />
          <PathNote paths={group.issues.map((issue) => issue.path)} />
        </>
      ) : (
        <ul className="mt-2 space-y-3">
          {shown.map((issue, index) => (
            <li key={`${issue.path}-${index}`} className="border-t border-slate-800/70 pt-2 first:border-t-0 first:pt-0">
              <p className="text-sm text-slate-300">{reader.named(issue.message)}</p>
              <BeatLinks beats={reader.beatsOf(issue)} reader={reader} />
              <PathNote paths={[issue.path]} />
            </li>
          ))}
        </ul>
      )}
      {group.issues.length > SHOWN ? (
        <button
          type="button"
          onClick={() => setAll((open) => !open)}
          className="mt-2 min-h-9 font-mono text-xs text-indigo-300 hover:text-indigo-200"
        >
          {all ? "show fewer" : `show all ${group.issues.length}`}
        </button>
      ) : null}
    </li>
  )
}

export function ValidationPanel({
  validation,
  readNotes,
  narrative,
  onOpenBeat,
}: {
  validation: ValidationResult
  readNotes: string[]
  /** The story the ids in the issues belong to, so they can be named. */
  narrative: Narrative
  /** Take the reader to a beat an issue is about. */
  onOpenBeat: (beatId: string) => void
}) {
  const reader = makeReader(narrative, onOpenBeat)
  const errors = groupIssues(validation.errors)
  const extensionNotes = validation.warnings.filter((issue) => issue.code === "extension_in_use")
  const otherNotes = groupIssues(validation.warnings.filter((issue) => issue.code !== "extension_in_use"))

  // Which extension, and how many times — the counts say what the story leans on.
  const extensionUse = new Map<string, number>()
  for (const issue of extensionNotes) {
    const name = /`([^`]+)`/.exec(issue.message)?.[1] ?? issue.code
    extensionUse.set(name, (extensionUse.get(name) ?? 0) + 1)
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`rounded border px-2 py-1 font-mono text-xs ${
              validation.valid
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            {validation.valid ? "validates" : `${validation.errors.length} to fix`}
          </span>
          <span className="font-mono text-xs text-slate-500">
            {otherNotes.reduce((total, group) => total + group.issues.length, 0)} notes ·{" "}
            {extensionNotes.length} extension use{extensionNotes.length === 1 ? "" : "s"}
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-400">
          {validation.valid
            ? "Nothing in this story breaks the protocol. What follows is what the checks noticed."
            : "The errors below are what a consumer of this document would trip over. Everything under them is commentary."}
        </p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs text-slate-500">
          {Object.entries(validation.counts).map(([key, value]) => (
            <div key={key}>
              <dt className="inline">{key} </dt>
              <dd className="inline text-slate-300">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {errors.length > 0 ? (
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-widest text-rose-400">To fix</h3>
          <ul className="space-y-3">
            {errors.map((group) => (
              <GroupCard key={group.code} group={group} reader={reader} />
            ))}
          </ul>
        </section>
      ) : null}

      {extensionUse.size > 0 ? (
        <section>
          <h3 className="mb-1 text-sm font-bold uppercase tracking-widest text-slate-500">
            Extensions this story uses
          </h3>
          <p className="mb-3 text-sm text-slate-400">
            Fields this workspace declares beyond canonical NCP. Declared, not drifted — a consumer
            reading only canonical NCP will ignore them, and nothing here is a defect.
          </p>
          <ul className="flex flex-wrap gap-2">
            {[...extensionUse.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([name, count]) => (
                <li
                  key={name}
                  className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-300"
                >
                  {name} <span className="text-slate-500">×{count}</span>
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      {otherNotes.length > 0 ? (
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-widest text-amber-400">Worth knowing</h3>
          <ul className="space-y-3">
            {otherNotes.map((group) => (
              <GroupCard key={group.code} group={group} reader={reader} />
            ))}
          </ul>
        </section>
      ) : null}

      {readNotes.length > 0 ? (
        <section>
          <h3 className="mb-1 text-sm font-bold uppercase tracking-widest text-slate-500">
            What reading this document adapted
          </h3>
          <p className="mb-3 text-sm text-slate-400">
            This story arrived in another dialect. Each line is a change the reader made, recorded so
            nothing happened silently.
          </p>
          <details>
            <summary className="cursor-pointer font-mono text-xs text-slate-500 hover:text-slate-300">
              {readNotes.length} adaptation{readNotes.length === 1 ? "" : "s"}
            </summary>
            <ul className="mt-2 max-h-64 space-y-0.5 overflow-y-auto">
              {readNotes.map((note, index) => (
                <li key={index} className="font-mono text-[11px] text-slate-500">
                  {note}
                </li>
              ))}
            </ul>
          </details>
        </section>
      ) : null}
    </div>
  )
}
