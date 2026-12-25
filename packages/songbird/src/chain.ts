/**
 * Songbird's chain: record a sung take, keep it, let it travel (#51, #52, #56, #57).
 *
 *   1. save the voice, first and always;
 *   2. transcribe it, from the file that was saved;
 *   3. align the notes to the tempo, only if that was asked before the take began;
 *   4. write the notes as a .mid, named after the voice;
 *   5. attach both to a composition, now or when the singer says keep.
 *
 * Every step can fail, and every failure leaves more than nothing: what was
 * saved stays saved, and the status line says what is missing. The chain
 * never rejects.
 *
 * From gmtermux `web/lib/songbird-capture.js`. The MIDI writer and the
 * quantiser are `@miadi/orpheus-core`'s; the key is `@miadi/orpheus-measure`'s; the
 * I/O is the host's `SongbirdTransport`.
 */

import { eventsToMidiBytes, notesToMidiEvents, quantiseNotes } from "@miadi/orpheus-core"

import { keyFromNotes } from "./key.js"
import { httpSongbirdTransport, type AnalyzedNote, type SongbirdTransport } from "./transport.js"

/** `kind` is `''`, `ok`, `warn` or `error`. */
export type SongbirdStatus = (message: string, kind?: "" | "ok" | "warn" | "error") => void

/** What a take knows when it starts, frozen before any await. */
export interface TakeContext {
  /** The recorded container's extension, `.m4a` or `.webm`. */
  ext: string
  /** The composition to attach to; empty to keep the take in recordings. */
  target?: string
  targetLabel?: string
  /** Hold the attach until the singer says keep (`attachTake` later). */
  deferAttach?: boolean
  bpm?: number
  /** Snap the notes to `bpm` (sixteenths). */
  align?: boolean
  /** The key a live detector heard; empty to read it from the transcription. */
  key?: string
  liveNotes?: number
  seconds?: number
}

export interface AttachResult {
  success: boolean
  target: string
  targetLabel: string
  midiAttached: boolean
  voiceAttached: boolean
  error: string
}

/** A take as the chain leaves it. */
export interface SongbirdTake {
  voice: string
  mid: string
  notes: AnalyzedNote[]
  /** The sung positions, when alignment moved them. */
  rawNotes?: AnalyzedNote[]
  key: string
  keyConfidence?: number
  noteCount: number
  seconds: number
  bpm: number
  aligned: boolean
  attachedTo: string
  attachment?: AttachResult
}

export interface ChainOptions {
  /** Default `httpSongbirdTransport()`, gmtermux's routes over the global fetch. */
  transport?: SongbirdTransport
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Run the five steps over the recorded chunks. Answers the take (as far as it
 * got), or null when nothing was recorded.
 */
export async function runTakeChain(
  chunks: readonly BlobPart[] | null | undefined,
  mime: string,
  context: TakeContext,
  onStatus?: SongbirdStatus,
  options: ChainOptions = {},
): Promise<SongbirdTake | null> {
  const status: SongbirdStatus = onStatus ?? (() => {})
  const transport = options.transport ?? httpSongbirdTransport()
  const frozen = Object.freeze({ ...context })

  if (!chunks || !chunks.length) {
    status("Nothing was recorded — sing something first.", "warn")
    return null
  }
  status("Saving the take…")

  const take: SongbirdTake = {
    voice: "",
    mid: "",
    notes: [],
    key: frozen.key || "",
    noteCount: frozen.liveNotes || 0,
    seconds: frozen.seconds || 0,
    bpm: frozen.bpm || 0,
    aligned: !!frozen.align,
    attachedTo: "",
  }

  // 1. The voice, first and always
  try {
    take.voice = (await transport.importFile(new Blob([...chunks], { type: mime }), `songbird-voice${frozen.ext}`, mime)).filename
  } catch (error) {
    status(`✘ Could not save the take. ${messageOf(error)}`, "error")
    return take
  }

  // 2. Transcription, from the file on disk
  status(`✓ Voice saved as ${take.voice}.\nTranscribing…`, "ok")
  let analysis: { notes: AnalyzedNote[]; meta?: { duration?: number } }
  try {
    analysis = await transport.analyze(take.voice)
    if (!Array.isArray(analysis?.notes)) throw new Error("transcription failed")
  } catch (error) {
    status(`✓ Voice saved.\n⚠ Could not transcribe it — you can retry later.\n${messageOf(error)}`, "warn")
    return take
  }

  // 3. Alignment, only if it was asked for before the take started; the sung positions survive.
  let notes = analysis.notes
  if (frozen.align && (frozen.bpm ?? 0) > 0) {
    take.rawNotes = analysis.notes
    notes = quantiseNotes(notes, { bpm: frozen.bpm })
  }
  take.notes = notes
  take.noteCount = notes.length
  if (analysis.meta?.duration) take.seconds = analysis.meta.duration

  if (!notes.length) {
    status("✓ Voice saved.\n⚠ No notes were heard in it — nothing to write as MIDI.", "warn")
    return take
  }

  if (!take.key) {
    const detected = keyFromNotes(notes)
    if (detected) {
      take.key = detected.key
      take.keyConfidence = detected.confidence
    }
  }

  // 4. The transcription, as a .mid named after its voice
  try {
    // An aligned take is written at its own tempo, so the grid it was snapped to is the file's beat.
    const bytes = eventsToMidiBytes(notesToMidiEvents(notes), take.rawNotes ? { bpm: take.bpm } : {})
    const takeBase = take.voice.replace(/\.[^.]+$/, "")
    take.mid = (await transport.importFile(new Blob([bytes as BlobPart], { type: "audio/midi" }), "songbird-take.mid", "audio/midi", takeBase)).filename
  } catch (error) {
    status(`✓ Voice saved.\n⚠ Could not write the MIDI. ${messageOf(error)}`, "warn")
    return take
  }

  // 5. The composition, now or when the singer keeps the take
  if (!frozen.target) {
    if (frozen.deferAttach) status("✓ Take ready — review it below, then keep it or sing again.", "ok")
    else status(`✓ Saved to recordings: ${take.mid} + ${take.voice}.\nNo composition was selected.`, "ok")
    return take
  }
  await attachTake(take, frozen.target, frozen.targetLabel ?? frozen.target, "", status, options)
  return take
}

/**
 * Attach a finished take to a composition: the MIDI with Songbird's view of
 * the phrase, then the voice beside it. The singer's written note travels on
 * both labels. Never rejects; the result says how far it got, so a failed
 * take stays visible and can be retried.
 */
export async function attachTake(
  take: SongbirdTake,
  target: string,
  targetLabel: string,
  noteText?: string,
  onStatus?: SongbirdStatus,
  options: ChainOptions = {},
): Promise<AttachResult> {
  const status: SongbirdStatus = onStatus ?? (() => {})
  const transport = options.transport ?? httpSongbirdTransport()
  const suffix = noteText ? ` — ${noteText}` : ""
  const result: AttachResult = { success: false, target, targetLabel, midiAttached: false, voiceAttached: !take.voice, error: "" }
  try {
    await transport.attachMidi(target, {
      filename: take.mid,
      label: `Songbird take${suffix}`,
      source: "songbird",
      key: take.key,
      voice: take.voice,
      songbird: {
        notes: take.notes || [],
        rawNotes: take.rawNotes || [],
        keyConfidence: take.keyConfidence || 0,
        bpm: take.bpm || 0,
        aligned: !!take.aligned,
        seconds: take.seconds || 0,
      },
    })
    result.midiAttached = true
    if (take.voice) {
      await transport.attachVoice(target, { filename: take.voice, label: `Songbird voice${suffix}` })
      result.voiceAttached = true
    }
    result.success = true
    take.attachedTo = targetLabel
    take.attachment = result
    status(`✓ Take saved and added to “${targetLabel}”.`, "ok")
  } catch (error) {
    result.error = messageOf(error)
    take.attachment = result
    status(
      `✓ Saved to recordings.\n⚠ Could not finish adding it to “${targetLabel}”.\n${result.error}\nThe take is still below — retry Add to composition.`,
      "warn",
    )
  }
  return result
}

/**
 * A retake replaces the previous take only once the new one is attached for
 * good, and only through the remover the host passes: recording again never
 * deletes anything by itself.
 */
export async function acceptReplacement(
  previousTake: SongbirdTake | null | undefined,
  candidateTake: SongbirdTake | null | undefined,
  removePrevious: (take: SongbirdTake) => boolean | Promise<boolean>,
): Promise<{ success: boolean; removedPrevious: boolean; error: string }> {
  if (!previousTake || !candidateTake || !candidateTake.attachedTo || !candidateTake.attachment?.success) {
    return { success: false, removedPrevious: false, error: "Replacement is not durably attached" }
  }
  const removed = await removePrevious(previousTake)
  if (!removed) return { success: false, removedPrevious: false, error: "Previous take could not be removed" }
  return { success: true, removedPrevious: true, error: "" }
}
