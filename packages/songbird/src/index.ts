/**
 * @miadi/songbird — sing a phrase, keep it as a MIDI take.
 *
 * Songbird belongs to the musical composition domain: it authors MIDI from a
 * sung phrase, where the capture domain only records what already exists. This
 * package is its framework-free half: the take chain over a host's transport,
 * the key and intonation of a take, and the geometry of its piano roll.
 * `@miadi/songbird-ui` draws the card.
 */

export { HOP_SECONDS, NOTE_NAMES, centsOffPitch, histogramOfNotes, hzOfMidi, keyFromNotes, keyOf, type KeyReading, type PitchedNote } from "./key.js"
export { micErrorMessage, openMicrophone, pickRecorderFormat } from "./microphone.js"
export {
  createNoteSteadier,
  listenToPitch,
  readLiveNote,
  rmsOf,
  type LiveNote,
  type LiveRead,
  type NoteSteadier,
  type PitchListener,
  type PitchListenerOptions,
} from "./live.js"
export {
  httpSongbirdTransport,
  type AnalyzedNote,
  type HttpSongbirdRoutes,
  type MidiAttachBody,
  type SongbirdTransport,
} from "./transport.js"
export {
  acceptReplacement,
  attachTake,
  runTakeChain,
  type AttachResult,
  type ChainOptions,
  type SongbirdStatus,
  type SongbirdTake,
  type TakeContext,
} from "./chain.js"
export {
  BLOCK_H,
  BOTTOM_PAD,
  IN_TUNE_CENTS,
  LABEL_PAD,
  ROW_H,
  TOP_PAD,
  centsOff,
  layoutTake,
  noteNameOf,
  type LayoutBlock,
  type LayoutNote,
  type LayoutOptions,
  type TakeLayout,
} from "./layout.js"
