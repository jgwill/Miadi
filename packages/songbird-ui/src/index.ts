/**
 * @miadi/songbird-ui — a Songbird take, drawn for a person.
 *
 * `PianoRoll` draws `@miadi/songbird`'s `layoutTake`; `SongbirdTakeCard` is
 * the whole take with playback, its placement line, the singer's note and the
 * host's actions. `LiveNoteLane` and `useLivePitch` show the notes heard while
 * a phrase is sung. `SongbirdPractice` and `usePitchSession` are the tuner and
 * what a session of singing says (trail, key, distribution, numbers), from
 * gmtermux's Songbird page. `@miadi/songbird-ui/styles.css` dresses them all.
 */

export { PianoRoll, type PianoRollProps } from "./piano-roll.js"
export { SongbirdTakeCard, clockOf, placementOf, type SongbirdTakeCardProps, type TakeCardAction } from "./take-card.js"
export { LiveNoteLane, useLivePitch, type LiveNoteLaneProps, type UseLivePitchOptions } from "./live-lane.js"
export {
  KeyPanel,
  NoteHistogram,
  NoteTrail,
  PitchStats,
  PitchTuner,
  SongbirdPractice,
  centsPosition,
  dbfsOf,
  levelPercent,
  tunerState,
  usePitchSession,
  type PitchSession,
  type PitchTunerProps,
  type SongbirdPracticeProps,
  type UsePitchSessionOptions,
} from "./practice.js"
