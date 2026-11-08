/**
 * A list of takes, rendered from what the host already knows. Each row shows
 * the filename, a kind badge (audio | video | midi | other), the origin when
 * known, the duration when known, the take's belonging — episode,
 * musical-composition, both — or the INBOX marker when neither is declared
 * (the inbox state, `rispecs/capture/capture-vocabulary.spec.md` §5), and a
 * transcription-present marker.
 *
 * Headless: semantic elements, `capture-*` classnames, `data-*` state hooks.
 * This component never fetches; `takes` arrive fully assembled as props.
 */

import type { ReactNode } from "react"

import { formatSeconds } from "./format.js"
import { isInboxTake, type TakeView } from "./take-view.js"

export interface TakeListProps {
  takes: TakeView[]
  /** Rendered when `takes` is empty. Default "No takes." */
  emptyLabel?: string
  /** Per-row action slot — how {@link InboxView} offers assignment. */
  renderActions?: (take: TakeView) => ReactNode
  /** Makes each row announce clicks, when given. */
  onSelect?: (take: TakeView) => void
  className?: string
}

export function TakeList({
  takes,
  emptyLabel,
  renderActions,
  onSelect,
  className,
}: TakeListProps) {
  if (takes.length === 0) {
    return (
      <p className={className ?? "capture-take-list"} data-empty="true">
        {emptyLabel ?? "No takes."}
      </p>
    )
  }

  return (
    <ul className={className ?? "capture-take-list"}>
      {takes.map((take) => {
        const inbox = isInboxTake(take)
        return (
          <li
            key={take.id ?? take.filename}
            className="capture-take"
            data-take-kind={take.kind}
            data-inbox={inbox || undefined}
            onClick={onSelect ? () => onSelect(take) : undefined}
          >
            <span className="capture-take-filename">{take.filename}</span>
            <span className="capture-take-kind" data-kind={take.kind}>
              {take.kind}
            </span>
            {take.origin ? (
              <span className="capture-take-origin">{take.origin}</span>
            ) : null}
            {take.durationSeconds !== undefined ? (
              <span className="capture-take-duration">
                {formatSeconds(take.durationSeconds)}
              </span>
            ) : null}
            {take.episode_path ? (
              <span
                className="capture-take-belonging"
                data-belonging="episode"
              >
                {take.episode_path}
              </span>
            ) : null}
            {take.composition ? (
              <span
                className="capture-take-belonging"
                data-belonging="musical-composition"
              >
                {take.composition}
              </span>
            ) : null}
            {inbox ? <span className="capture-take-inbox">INBOX</span> : null}
            {take.hasTranscription ? (
              <span className="capture-take-transcribed">transcribed</span>
            ) : null}
            {renderActions ? (
              <span className="capture-take-actions">
                {renderActions(take)}
              </span>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
