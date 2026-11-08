# `transcription` — RISE Specification (v1)

Enables a take to become readable text — in the language it was spoken and in English — stored
beside the audio, so a person (or a partner tool) can read a moment without re-listening to it.

## Desired Outcome

Immediately after a take exists, a person can turn it into words: a faithful transcription in the
spoken language and a parallel English rendering, saved next to the take and recognized by the
library as "already has words." The text is ready to be read, copied, gathered into a composition,
or carried downstream — and the spoken original is never altered to make it so.

## Current Reality it resolves

A take holds a voice, but a voice is not searchable, quotable, or readable at a glance. Turning
speech into text by hand is slow, and doing it inconsistently means some takes have words and
others do not, with no shared place the words live.

## Behavior

- **Turning a take into words** sends its audio to a hosted Whisper transcription service and asks
  for two renderings: a transcription in the spoken language (today, French) and an English
  translation of the same audio. Both are requested from the audio itself, not one from the other.

- **The words are stored beside the take.** A sidecar record (concept: `transcription-sidecar`)
  is written next to the audio, holding the source filename, the instant of transcription, the
  spoken-language text, and the English text. The library thereafter reports that take as carrying
  a transcription. Reading the words back returns this record; a take with no sidecar simply has
  no words yet — an absence, not an error.

- **A credential gate, stated plainly.** Transcription depends on an access key for the hosted
  service. When the key is absent, the operation declines with a clear reason rather than failing
  obscurely, and the take is left exactly as it was.

- **The spoken original is sovereign.** Transcription reads audio and writes a separate text
  record. It never edits the audio, and it never rewrites a transcription it produced.

### Future behavior — the semantic-correction advisory (planned)

A hosted transcription faithfully reproduces recurring mishearings — a phrase like *"medicine
wheel"* returning as *"medicine roll."* The planned advisory resolves this **by warning, never by
rewriting**:

- A per-language correction table (concept: `semantic-corrections`) pairs a heard phrase with its
  intended phrase and a short note of why.
- When words are produced, the advisory notes any matches as an **additive, optional** annotation
  travelling with the transcription (concept: `corrections`, a list of `{ term, suggestion, lang }`).
  The transcription text itself is left untouched.
- A downstream reader treats the advisory as guidance about intended meaning — a cleaning of the
  reflective pass — and is free to honor or ignore it. Its absence means "nothing flagged," never
  "invalid."

## Creative Advancement Scenario: reading a walk back at the desk

**User Intent**: read a five-minute walking monologue without listening again.
**Current Reality**: a finished take sits in the workspace library; the service key is present.
**Natural Progression Steps**:
  1. The person asks the take to become words.
  2. The service returns the spoken-language transcription and an English rendering of the same audio.
  3. A sidecar is written beside the take; the library now shows it as carrying words.
**Achieved Outcome**: the whole walk is readable in two languages, ready to gather into a
composition, with the audio untouched.
**Supporting Features**: dual spoken/English rendering, sidecar storage, library "has-words"
signal, credential gate that declines cleanly.

## Relationship to other aspects

`transcription` consumes a take from [`recording`](./recording.spec.md) and produces the words that
[`composition-store`](./composition-store.spec.md) gathers into a composition's `texts` collection —
carrying the spoken and English renderings and the source take with it. The planned
`semantic-corrections` advisory is the surface the `transcription-decomposer` partner (realized by
`miaco`) reads as a pre-pass, and it embodies the same sovereignty this repo holds for the
composition: read, never rewrite.
