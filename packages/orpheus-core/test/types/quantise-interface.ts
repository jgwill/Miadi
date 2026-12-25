// Review of c7fb2a38, F1: the README pipeline, with notes typed by an interface, compiles.
import { eventsToMidiBytes, notesToMidiEvents, quantiseNotes } from "@miadi/orpheus-core"
import { pitchFrames, segmentNotes, type SegmentedNote } from "@miadi/orpheus-measure/voice"

interface Sung {
  midi: number
  start: number
  duration: number
  hzMean: number
}

declare const samples: Float32Array
const notes: SegmentedNote[] = segmentNotes(pitchFrames(samples, 44100))
const aligned: SegmentedNote[] = quantiseNotes(notes, { bpm: 92 })
const sung: Sung[] = quantiseNotes([] as Sung[], { bpm: 92 })
export const bytes: Uint8Array = eventsToMidiBytes(notesToMidiEvents([...aligned, ...sung]), { bpm: 92 })
