# @miadi/episode-capture

File a recorded take into a chronicle episode as a durable bundle.

In the Miadi stack, this is where evidence joins the record. `@miadi/capture` keeps a take
whole in its library and belongs it to nothing; this package copies it into an episode folder
with its transcription and a descriptor, measuring every file as it lands. Registration with a
registry happens later, by someone else, and the bundle is valid without it.

Works with:

- `@miadi/capture`: the take and its provenance.
- `@miadi/transcription`: parses the transcription sidecar stored beside it.
- `@miadi/episode-vessel`: lists the `captures/` folder of an episode but never edits it.
- `@miadi/inquiry-weave`: walks the chronicle to find where a take was filed.

```
captures/260825114010/
  capture.json                        miadi.episode-capture.v1
  260825114010.m4a                    copied, digest measured as it landed
  transcription.json                  the sidecar, verbatim
  transcription_260825114010_FR.txt
  transcription_260825114010_EN.txt
```

## Use

```ts
import { storeCaptureBundle, verifyBundle, readBundle } from "@miadi/episode-capture"

const stored = await storeCaptureBundle(
  { dir: episodeDir, path: "2026-08-25-episode-339-…", number: 339, title: "…" },
  takePath,
  "260825114010.m4a",
  {
    inbox: "Recordings-episodes",
    sidecar,                                   // parsed by @miadi/transcription
    outputs: [
      { language: "fr", label: "French transcription", content: fr },
      { language: "en", label: "English translation",  content: en },
    ],
  },
)

stored.artifacts   // ArtifactReference[] — hand these to a registry, or don't
```

It is requireable as well as importable, so a phone, an HTTP service and a hermetic test perform one ceremony rather than three.

## The order is the guarantee

1. the audio is copied into the bundle and **measured as it is written**, so the digest describes what landed rather than what the source claimed;
2. the sidecar and each output are written atomically beside it;
3. only then is `capture.json` written — a descriptor never names a file that is not already on disk;
4. registration is a later call by someone else, and the descriptor reads `pending` until it happens.

A phone with no signal writes a complete, valid bundle. This library has no network and no registry client.

## What it holds to

- **Copied, never moved.** The take stays in its library, so `@miadi/capture`'s promise that deleting a take never reaches the copies an association made stays true.
- **Every recorded path is relative to the episode.** An absolute path is true on one device and resolvable on no other host. An absolute or traversing filename is refused, and containment is checked against the resolved episode root.
- **Re-storing updates, never duplicates.** `storedAt` is preserved and any registration already earned is carried forward. Re-binding the same take is a correction, not a second capture.
- **An id the registry minted is permanent.** `priorRecordId` returns what a re-registration must offer back rather than minting a second identity for the same bytes.

## Checking and undoing a bundle

| | |
|---|---|
| `verifyBundle` | re-hash and report `ok` / `missing` / `modified` / `unhashed` per file. A hash written and never checked is decoration. |
| `unbindBundle` | a take bound to the wrong episode is otherwise unrecoverable except by hand. Refuses a registered bundle unless forced. |
| `unhashed` as a distinct verdict | a file whose digest was never recorded has not been verified; reporting it `ok` would be a claim nobody measured. |

## Reading an episode's takes

`readEpisodeTakes(episodeDir, options)` is the view a room shows: each take, newest
first, with its audio (`present` or not, its size, type and `durationSeconds`) and
each transcript (its `text`, or `missing`: `absent`, `unreadable` or `too-large`).

```js
const takes = await readEpisodeTakes(episodeDir, {
  resolve: (relativePath) => vesselPathOrUndefined(relativePath),   // default: this package's containment
  durationOf: (path) => probeDurationSeconds(path),                 // only when capture.json has none
})
```

The default `resolve` follows no symlink at any segment and never leaves the
episode. Bundles that are not takes (a screenwalk's `capture.json`, a corrupt one)
are skipped.

`storeCaptureBundle(…, { durationSeconds })` records how long the audio plays,
measured from the file. A take stored again with the same bytes keeps the
duration it had.

`storeCaptureBundle(…, { ceremony: { id, participation_id? } })` writes the ceremony the take
was recorded for beside its episode. A take stored again without one keeps the one it had.

## Compatibility

Bundles match the format the earlier Pixel Recorder wrote, key for key, including each
transcript's sha256. A test reproduces real bundles to hold that.

## Scope

One episode. Walking the chronicle root to find where a take was assigned is enumeration, and that belongs to `@miadi/inquiry-weave`.
