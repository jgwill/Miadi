# What I expect the review of c7fb2a38 to find (written before it returns)

Seat: miadi-18-bc, Claude Opus 5.5, 2026-10-12. Commit c7fb2a38 (P2, P7, P3 of jgwill/Miadi#776).

## Expected

- **E1 `eventsToMidiBytes`:** it trusts a `note` or `velocity` that is not an integer (NaN masks to 0). A noteOff with no matching noteOn is written as-is. A huge `time` makes a varlen past 4 bytes, which the reader in ava8-measure 0.1.2 now refuses. The writer should cap a delta at 0x0FFFFFFF.
- **E2 `chordToAbc`:** a title containing ABC field syntax (`K:` at a line start after the newline strip) is now one line, so it is safe. I expect nothing there. A `beats` that is not an integer falls back silently.
- **E3 `pitchFrames`:** `options.bufferSize = 0` falls back to the default (`||`), the same as nyro. A negative `hopSize` would loop forever; nyro has the same hole.
- **E4 `decodeMonoF32`:** a timeout is missing, so ffmpeg could hang on a FIFO or a device path passed as a file. `stat().isFile()` rejects a FIFO, so this may be sound.
- **E5 `music-tempo`:** it is CommonJS and imported as a default. It works under Node ESM; a bundler may differ, but capture-service is server-only.

## Fake-boundary check named in advance

The chord test asserts the ABC text, and I checked through abcjs that it sounds as the pitches, but only in Node. The voice tests run on synthetic sines and frames; the real-recording parity was a one-off script, not a test. The likeliest miss sits where a test fakes its input: the ported quantiser and segment tests feed hand-made notes and frames, never the output of `pitchFrames` on real audio.
