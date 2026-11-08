/**
 * Assign one take to an episode the host offers.
 *
 * The episode list arrives as props — this component NEVER fetches episode
 * lists and never holds a service URL; the host passes its client instance in
 * and receives callbacks out.
 *
 * THE ID LAW (`rispecs/capture/capture-vocabulary.spec.md` §6): assignment is a POST
 * upsert carrying the take's ORIGINAL id. The registration built here always
 * travels with `take.id` when one exists — assigning a belonging never mints
 * a new identity, so the registry never holds two truths about one take.
 */

import { useState } from "react"

import type {
  CaptureRegistration,
  RegisterWireResult,
} from "@miadi/capture-client"

import type { TakeBelonging } from "./belonging.js"
import {
  defaultRegistrationOf,
  type EpisodeChoice,
  type TakeView,
} from "./take-view.js"

/** The registering slice of a capture client — all this component needs. */
export interface CaptureRegisterClient {
  register(record: CaptureRegistration): Promise<RegisterWireResult>
}

export interface AssignToEpisodePickerLabels {
  /** Button copy. Default "Assign". */
  assign?: string
  /** Placeholder option copy. Default "Choose an episode…". */
  placeholder?: string
}

export interface AssignToEpisodePickerProps {
  take: TakeView
  /** Episodes the host offers. Passed in — never fetched here. */
  episodes: EpisodeChoice[]
  /** The host's client instance (or anything with `register()`). */
  client: CaptureRegisterClient
  onAssigned?: (
    result: RegisterWireResult,
    registration: CaptureRegistration,
  ) => void
  onError?: (message: string) => void
  /**
   * Overrides how the upsert is built from the take + chosen belonging.
   * The default ({@link defaultRegistrationOf}) carries the original id and
   * fills wire-required fields from what the view knows.
   */
  toRegistration?: (
    take: TakeView,
    belonging: TakeBelonging,
  ) => CaptureRegistration
  labels?: AssignToEpisodePickerLabels
  className?: string
  disabled?: boolean
}

export function AssignToEpisodePicker({
  take,
  episodes,
  client,
  onAssigned,
  onError,
  toRegistration,
  labels,
  className,
  disabled,
}: AssignToEpisodePickerProps) {
  const [selectedPath, setSelectedPath] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const assign = async () => {
    if (!selectedPath || pending) return
    setPending(true)
    setError(null)
    const build = toRegistration ?? defaultRegistrationOf
    const registration = build(take, { episode_path: selectedPath })
    try {
      const result = await client.register(registration)
      if (result.ok) {
        onAssigned?.(result, registration)
      } else {
        const message = result.error ?? "assignment refused"
        setError(message)
        onError?.(message)
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      setError(message)
      onError?.(message)
    } finally {
      setPending(false)
    }
  }

  return (
    <span
      className={className ?? "capture-assign-picker"}
      data-take={take.id ?? take.filename}
    >
      <select
        className="capture-assign-episode"
        aria-label={`Assign ${take.filename} to episode`}
        value={selectedPath}
        disabled={disabled || pending}
        onChange={(event) => setSelectedPath(event.target.value)}
      >
        <option value="">{labels?.placeholder ?? "Choose an episode…"}</option>
        {episodes.map((episode) => (
          <option key={episode.path} value={episode.path}>
            {episode.label ?? episode.path}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="capture-assign-button"
        disabled={disabled || pending || !selectedPath}
        onClick={() => void assign()}
      >
        {labels?.assign ?? "Assign"}
      </button>
      {error ? (
        <span role="alert" className="capture-assign-error">
          {error}
        </span>
      ) : null}
    </span>
  )
}
