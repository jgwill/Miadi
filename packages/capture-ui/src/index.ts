/**
 * Reusable recording UI for the capture domain — the record button written
 * once, used by every surface (forgewright, the studio app, the Miadi app).
 *
 * Headless-first over `@miadi/capture-client`: one lifecycle hook owns the
 * state; minimally-styled components render over it with `capture-*`
 * classnames and `data-*` hooks a host restyles freely. No component fetches
 * episode lists or holds a service URL — client instance in, callbacks out.
 *
 * @example
 * ```tsx
 * import { CaptureApiClient } from "@miadi/capture-client"
 * import { RecorderPanel, useCaptureLifecycle } from "@miadi/capture-ui"
 *
 * const client = new CaptureApiClient({ baseUrl, dialect: "pixel" })
 *
 * function Recorder() {
 *   const lifecycle = useCaptureLifecycle({ client })
 *   // belonging is optional at every point — omit it to record to the inbox
 *   return <RecorderPanel lifecycle={lifecycle} />
 * }
 * ```
 *
 * @packageDocumentation
 */

export { isInbox, mergeBelonging } from "./belonging.js"
export type { TakeBelonging } from "./belonging.js"

export { defaultRegistrationOf, isInboxTake } from "./take-view.js"
export type { EpisodeChoice, TakeView } from "./take-view.js"

export { formatSeconds } from "./format.js"

export { useCaptureLifecycle } from "./use-capture-lifecycle.js"
export { usePairedCapture } from "./use-paired-capture.js"
export type { PairedCapture, UsePairedCaptureOptions } from "./use-paired-capture.js"
export type {
  CaptureLifecycle,
  CaptureLifecycleClient,
  CaptureLifecycleState,
  StoppedTake,
  UseCaptureLifecycleOptions,
} from "./use-capture-lifecycle.js"

export { RecordButton } from "./record-button.js"
export type { RecordButtonLabels, RecordButtonProps } from "./record-button.js"

export { RecorderPanel } from "./recorder-panel.js"
export type {
  RecorderPanelLabels,
  RecorderPanelProps,
} from "./recorder-panel.js"

export { TakeList } from "./take-list.js"
export type { TakeListProps } from "./take-list.js"

export { InboxView } from "./inbox-view.js"
export type { InboxViewProps } from "./inbox-view.js"

export { AssignToEpisodePicker } from "./assign-to-episode-picker.js"
export type {
  AssignToEpisodePickerLabels,
  AssignToEpisodePickerProps,
  CaptureRegisterClient,
} from "./assign-to-episode-picker.js"

export { DictationButton, formatClock, useDictation } from "./dictation.js"
export type {
  Dictation,
  DictationButtonLabels,
  DictationButtonProps,
  DictationState,
  RecorderLike,
  Transcriber,
  Transcript,
  UseDictationOptions,
} from "./dictation.js"

export { guessLanguage, HearButton, sentencesOf, speakable, useReadAloud, useSpeech } from "./hear.js"
export type { HearButtonProps, ReadAloud, ReadAloudPart, ReadAloudState, Speech, SpeechState, UseReadAloudOptions, UseSpeechOptions } from "./hear.js"
