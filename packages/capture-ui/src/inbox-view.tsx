/**
 * The inbox: the {@link TakeList} filtered to takes with no declared
 * belonging, each row offering assignment to an episode the host provides.
 *
 * An inbox take is whole — it lacks nothing; it is waiting for a choice,
 * not for a repair (`rispecs/capture/capture-vocabulary.spec.md` §5). This view is
 * where the choice happens: each row carries an
 * {@link AssignToEpisodePicker}, whose upsert travels with the take's
 * ORIGINAL id (the id law, §6).
 *
 * Like every component here, it fetches nothing — takes, episodes, and the
 * client all arrive as props.
 */

import type { ReactNode } from "react"

import type {
  CaptureRegistration,
  RegisterWireResult,
} from "@miadi/capture-client"

import {
  AssignToEpisodePicker,
  type AssignToEpisodePickerLabels,
  type CaptureRegisterClient,
} from "./assign-to-episode-picker.js"
import { TakeList } from "./take-list.js"
import {
  isInboxTake,
  type EpisodeChoice,
  type TakeView,
} from "./take-view.js"

export interface InboxViewProps {
  /** All takes the host knows; this view keeps only the inbox ones. */
  takes: TakeView[]
  /** Episodes offered as assignment targets. Passed in — never fetched. */
  episodes: EpisodeChoice[]
  /** The host's client instance, used only to `register()` assignments. */
  client: CaptureRegisterClient
  onAssigned?: (
    take: TakeView,
    result: RegisterWireResult,
    registration: CaptureRegistration,
  ) => void
  onError?: (take: TakeView, message: string) => void
  /** Replaces the default per-row assign picker entirely, when given. */
  renderAssign?: (take: TakeView) => ReactNode
  /** Default "Inbox is empty — every take has a belonging." */
  emptyLabel?: string
  labels?: AssignToEpisodePickerLabels
  className?: string
}

export function InboxView({
  takes,
  episodes,
  client,
  onAssigned,
  onError,
  renderAssign,
  emptyLabel,
  labels,
  className,
}: InboxViewProps) {
  const inboxTakes = takes.filter(isInboxTake)

  return (
    <TakeList
      takes={inboxTakes}
      className={className ?? "capture-inbox"}
      emptyLabel={emptyLabel ?? "Inbox is empty — every take has a belonging."}
      renderActions={
        renderAssign ??
        ((take) => (
          <AssignToEpisodePicker
            take={take}
            episodes={episodes}
            client={client}
            {...(labels !== undefined ? { labels } : {})}
            onAssigned={(result, registration) =>
              onAssigned?.(take, result, registration)
            }
            onError={(message) => onError?.(take, message)}
          />
        ))
      }
    />
  )
}
