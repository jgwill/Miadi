# package `@miadi/orpheus-core`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- Renamed from `@miadi/ava8-core` on 2026-12-25 (jgwill/Miadi#1420). Consumers' code and stylesheets hold the
  `Ava8…` exports, the `ava8-cursor` class and the `data-ava8-*` attributes, so those keep their names.
- Source prototype: `jgwill/Ava8@3cf080a` (private). The family's contracts ship no longer:
  `packages/orpheus/rispecs/ABSORPTION-CONTRACT.md` (the four-package API surface and testing
  bar), `ava8-umbrella.spec.md`, `MIGRATION-from-Ava8-app.md`.
- Guillaume, 2026-09-25: the orpheus packages have not yet delivered anything concrete toward the
  musical composition platform (the symphonic part of relational production). A contributor
  and audience, Jerry (GitHub Gerico1007, the G.Music Assembly: Nyro, Aureon, JamAI, Synth), has
  worked in this universe; his input is pending. `@miadi/jeremyai` builds on every orpheus
  package. See `packages/jeremyai/AGENTS.md` for the Chimera canon and the related issues.
- In the Chimera story era, Ava8 appears as the glyph orchestrator
  (`roleset:project-chimera`, `ava8-glyph_orchestrator`) and as a horizon platform ("JamAI
  platform / Ava8 (~2027)", jgwill/dotagents#16).

## Moved from the README

### Absorbed from

Source prototype: **`jgwill/Ava8@3cf080a`** (branch `main`). The prototype is read
only — nothing in this package writes back to it.

| Module here | Absorbed from | Change on the way in |
| --- | --- | --- |
| `src/data/music-data.json` | `lib/music-data.json` | copied **verbatim** — 4 glyphs, 5 instruments, 4 `glyphInstrumentSettings` |
| `src/config.ts` `ava8Config` | `lib/config.json` | values unchanged; typed as `Ava8Config` instead of a raw JSON import |
| `src/config.ts` `loadMusicData` / `resetMusicData` | *(new)* | the programmatic form of the CLI's `MUSIC_DATA_PATH`; the prototype had no way to swap the cosmology |
| `src/notes.ts` | `lib/midi-export.ts` `noteToMidiNumber` | accepts flats/♭/♯/double sharps/negative octaves; **throws `InvalidNoteError` where the prototype returned `NaN`** |
| `src/midi.ts` `notesToMidiBytes` | `lib/midi-export.ts` `createMidiFile` | returns `Uint8Array`, not a `Blob`; **async**, so the CommonJS dependency stays out of the module graph; chords, rests and per-note rhythm; optional GM program change; tempo clamped |
| — | `lib/midi-export.ts` `downloadMidi` / `exportGlyphAsMidi` | **not absorbed** — DOM helpers, they belong in `orpheus-abcjs`/`orpheus-react` |
| `src/instruments.ts` registry | `lib/instruments.ts` | `OscillatorType`/`BiquadFilterType` DOM lib globals replaced with `Ava8OscillatorType`/`string`; the array became a live binding instead of a module-load snapshot |
| `src/instruments.ts` `instrumentMidiProgram` | `components/echo-composer.tsx:251-266` `getInstrumentMidiProgram` | lifted verbatim out of a React component — it is data, not UI |
| `src/tempo.ts` `tempoName` | `components/echo-composer.tsx:176-185` `formatTempo` | same lift; **boundary fixed** (see below) |
| `src/glyphs.ts` `nextGlyph` | `lib/music-data.ts` `getNextGlyph` | swipe semantics preserved; reads the loaded cosmology instead of the JSON import |
| `src/glyphs.ts` accessors | `lib/music-data.ts` `abcNotations`/`glyphNotes`/`glyphDescriptions`/`glyphColors`/`glyphEmojis`/`glyphNames` | six parallel maps hard-coded to four glyph ids became `glyphs()` / `getGlyph()` over any cosmology |
| `src/glyphs.ts` `glyphInstrumentSettings` | `lib/instruments.ts` `getGlyphInstrumentSettings` | fallback to `{ oscillatorType: 'sine' }` preserved |
| `src/abc.ts`, `src/symphony.ts` | *(new)* | the prototype passed ABC strings around raw and played one glyph at a time |
| `src/played-take.ts` | miadisabelle/gmtermux `web/pixel/views/playground.js` (`onMidiMessage`, `noteOn`, `noteOff`, `recordCaptureNote`, `stopCapture`) | no page and no sound in it; a take begins with its first note; held notes are ended and the pedal raised at its end; releases of earlier notes are left out (jgwill/Miadi#1524) |
| `src/chords.ts` `chordName` | the same file, `detectChord` | names a chord only when the name says every note held; its ninths are found (the page looked for an interval of 14 among values under 12) |
| `src/abc-notes.ts` | *(new)* | the prototype kept each melody's ABC text and note array side by side, unchecked |

### The tempo boundary, deliberately changed

`formatTempo` compared with strict `<` against each range's `max`, so 59 bpm read
as "Adagio" even though the config the prototype itself shipped declares
`largo: { min: 40, max: 59 }`. Every boundary value landed one range too high.
Here each range owns its own `max`: `tempoName(59) === 'Largo'`,
`tempoName(60) === 'Adagio'`.

### Local typings for `midi-writer-js`

`midi-writer-js@3.2.1` ships `.d.ts` files but its `exports` map declares no
`types` condition, so `moduleResolution: NodeNext` cannot reach them. Its
`main.d.ts` also declares an ESM `export default` while the runtime module ends
in `module.exports = main`. `src/midi-writer-js.d.ts` models exactly the surface
`src/midi.ts` uses, as a type-only import that the compiler erases. Nothing from
it leaks into this package's public `.d.ts` — `notesToMidiBytes` returns a plain
`Promise<Uint8Array>`, and the built `dist/` names `midi-writer-js` in one
place: the dynamic `import()` inside `notesToMidiBytes`.

### Build and test

```bash
npm run build   # tsc -p tsconfig.build.json, strict
npm test        # build, then node --test test/*.test.mjs
```

The suite asserts bytes, strings, numbers and thrown errors — MIDI header bytes
and tempo meta-events, note-on/note-off counts and delta times parsed back out
of the emitted file, every MIDI number round-tripped through `midiNumberToNote`,
header parsing against all four real glyph tunes, ABC transcription against
those same tunes' `notes` arrays, every onset of a 240-note tune against an
independently computed millisecond, every `tempoName` boundary, `nextGlyph`
wraparound both ways, a full cosmology swap and restore, and `X:` renumbering.
One test walks the built output and fails if any DOM global or unexpected import
appears in it. Another registers a resolver hook that makes `midi-writer-js`
unreachable, imports the whole package anyway, and fails if evaluating it needed
the CommonJS dependency.
