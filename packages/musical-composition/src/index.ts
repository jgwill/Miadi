/**
 * @miadi/musical-composition — the studio artifact domain home.
 *
 * The domain's vocabulary (its name, and the songwriting layer the vocabulary
 * law of rispecs/capture/capture-vocabulary.spec.md §3 rules), and the law of a
 * composition folder (`CompositionStore`): the code that writes
 * `composition.json`, lifted from gmtermux now that the studio's shape is
 * answered (§11.2: jgwill/eury `apps/studio`).
 *
 * Capture itself belongs to the capture domain (`@miadi/capture`). This
 * package copies a finished take from a recordings folder the host names; it
 * does not record, and it does not yet consume `@miadi/capture-client`.
 */

/** The domain name, as ruled 2026-08-09 (rispecs/capture/capture-vocabulary.spec.md §3). */
export const MUSICAL_COMPOSITION_DOMAIN = "musical-composition" as const

/**
 * The songwriting layer — the fields the studio owns, exactly as the
 * vocabulary law names them: key, capo, tempo, sections, chords.
 */
export const SONGWRITING_LAYER = [
  "key",
  "capo",
  "tempo",
  "sections",
  "chords",
] as const

export type SongwritingField = (typeof SONGWRITING_LAYER)[number]

export {
  AUDIO_EXTENSIONS,
  COMPOSITION_SLUG_RE,
  IMAGE_EXTENSIONS,
  MANIFEST_FILENAME,
  MEDIA_EXTENSIONS,
  MIDI_EXTENSIONS,
  RESERVED_COMPOSITION_DIRS,
  VIDEO_EXTENSIONS,
  VOICE_EXTENSIONS,
  isCompositionSlug,
  isPlainFilename,
  mediaKindOf,
  slugifyTitle,
  type MediaKind,
} from "./names.js"

export {
  CompositionStore,
  readManifestTakes,
  EDITABLE_FIELDS,
  TRANSCRIPTION_LANGUAGES,
  normalizeTranscriptionLanguages,
  transcriptionTextFilename,
  type ClipEntry,
  type CompositionManifest,
  type CompositionResult,
  type CompositionStoreOptions,
  type CompositionSummary,
  type EditableField,
  type ImageEntry,
  type RecordingPlacement,
  type SectionEntry,
  type TextEntry,
} from "./store.js"

export {
  hzOfMidi,
  midiTakeFromBytes,
  normalizeSongbirdTake,
  notesOfMidi,
  readMidiTake,
  type MidiNote,
  type MidiTake,
  type MidiTakeMeta,
  type SongbirdNote,
  type SongbirdTake,
} from "./midi.js"

export {
  BUNDLE_ID,
  BUNDLE_MEMBERS,
  movementSummaryName,
  movementTlid,
  normalizeCaptureBundle,
  normalizeMovementTake,
  verifyCompleteBundle,
  type BundleChannel,
  type BundleError,
  type BundleMember,
  type BundlePhase,
  type BundleState,
  type CaptureBundle,
  type MovementEntry,
  type MovementTakeInput,
} from "./takes.js"
