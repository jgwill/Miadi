# 10 Two copies, and how a companion is accepted

> Part of [`SPEC.md`](./SPEC.md). What its authors keep, what a reader receives, where each file is read and written, and what this side compares before a companion becomes `Rendered` or `Offered`. Shapes: [`companion.schema.json`](./companion.schema.json) here, the receipt and the audience answer in `rise://jgwill/miadi-orchestration-kit/rispecs/film-companion-toolchain/08-distribution-and-handoff.spec.md`.

## Creative intent

A reader holds only what they may read. Its authors keep everything they wrote. Two people who build and accept a companion on different machines compare the same digests and reach the same answer.

## Two forms

| | the authors' manifest | the reader's form |
|---|---|---|
| file | `companion.json` | `companion.reader.json` |
| schema | `miadi.film-companion/1` | `miadi.film-companion-reader/1` |
| written by | people and agents | the build, for one audience |
| holds | everything, with the addresses of the approval and the consent, and each source's audience | what that audience may read |
| bytes | as its authors saved it | its RFC 8785 form, so the digest of the file is the digest of its content |
| goes to | its authors and the accepting side | the reader, as a file and inside the page |

Every view a reader sees is computed from the reader's form: the page, the map, the text reading, the Twee, the track.

### How the reader's form is made

| | rule |
|---|---|
| **AF1** | A passage's `sources` are those its words and its claim rest on. If the audience may not open one of them, nothing is built: C11 refuses. When nobody answered, C11 is `not_taken`, the passage keeps them, and the build stays with its authors (OF1) |
| **AF2** | A passage's `further` lists what a reader could also open, and its words rest on none of it. An entry the audience may not open is left out. When nobody answered, an entry stays only if its source is `public`, or `community` in a `community` companion: every other one is left out. A `further` that becomes empty is removed |
| **AF3** | A source left out disappears whole: its entry, and its id in every `further`. Its title, its address and its `words` appear in no text, or LN7 refuses |
| **AF4** | `access` keeps the audience and loses `approval` and `consent`. A source loses its `audience`. `cues` loses its path and its format |
| **AF5** | Everything else is copied as it is. Two makers with the same manifest and the same audience answer obtain the same bytes |
| **AF6** | How many sources were left out is written in the receipt, which stays with the authors. The page does not say it |

What no rule can see is an author who writes, without listing it, something learned from a source the reader may not open. So the person who approves the audience reads the reader's form before they offer it (H4).

### Comparing two audiences

"May open" is asked for the audience as a whole: the answer is yes when everyone in it may open the thing.

| the companion is for | a source is open to it when |
|---|---|
| `public` | the source is `public` |
| `community` | the source is `community` or `public` |
| `named` | everyone named may open it. A `public` source always. For any other, the platform or the approval record says so |

Two `named` audiences are never taken as equal because the word is the same. No answer counts as no. The doors read for this work answer for the person who asks and for nobody else [S11] [S14], so until V15 finds one that answers for a list, the approval record says which other sources its people may open.

## Where files are read and written

| folder | holds | who writes there |
|---|---|---|
| **the film folder**, given with `--film` | the film, the cue file | nobody. The tools read it |
| **the work folder**, where `companion.json` is | the manifest being written, and `builds/<companion_version>/` | its authors and the build |
| `builds/<version>/authors/` | `companion.json` as it was built, `companion.twee`, `audience.json` when there is an answer, `receipt.json` | the build |
| `builds/<version>/reader/` | `companion.html`, `companion.reader.json`, `companion.vtt`, and the film when it was asked for | the build |

- `cues.path` is relative to the film folder, and never to the folder of the manifest. It is resolved with its links followed, and C12 refuses one that ends outside.
- `media_ref` is an address and not a path. On this machine it is the file of the same place in the film folder, or the file named with `--media`. Either is accepted by its digest (C1), so a copy fetched from another host serves as well.
- The film goes into `reader/` as `film.<extension>` when `--with-film` asks for it. Without it the page asks the reader for their file.
- The work folder is outside the episode until V13 passes. After V13 the folder of an accepted version can live at `<episode>/film/<film folder>/companion/<version>/`. The file door keeps all of it back, and the hosted page gives out `reader/` alone.
- A reader is given `reader/` and nothing else.

## Opening

**From a folder.** The page computes the SHA-256 of the whole film file before it plays (C1), then compares its length (C2). It says that it is checking, and the text reading is open meanwhile.

**On a hosted page.** A browser that receives a film by ranges cannot check it before playing. The route of H3 does: it keeps the SHA-256 of the stored file with its size and date of change, computes it again when either moved, and gives the page only while it equals `film.sha256`. The film's address on that page carries the digest, and answers "another version" when the stored file has another one. This is proposed, and nothing of it exists.

**At each opening of a hosted page** the route asks again whether this person may open the episode and the film. An offline copy cannot be called back, and the person who approves one is told so.

## The audience answer

`audience.json` is what `companion check` was told. The build reads it and asks nobody.

- It is bound by digest: it names the manifest and the film it was asked for, and a build of any other manifest refuses it. Its date alone proves nothing.
- It gives yes, no or unknown for the episode, the film and each source. It names no reader.
- A build refuses an answer older than 24 hours, a starting value. It is asked again before an offer (OF2).
- On a machine that cannot ask the platform there is no answer. A companion can still be built for its authors, C11 is written `not_taken`, and it cannot be offered (OF1).

## Accepting a build

The kit's side writes the receipt. This side compares, by itself, with the files it was given. The first line that fails is said with both values, and the companion stays `Checked`.

| | accepted when |
|---|---|
| **RA1** | the receipt, both forms, and the audience answer when there is one, are valid against their schemas |
| **RA2** | `authors/companion.json` has the digest `companion.manifest_sha256`, and its id, version, film and cues are those of the receipt |
| **RA3** | the reader's form, made again from that manifest and that answer, or by AF2 without one, has the digest `companion.reader_form_sha256`. So do `companion.reader.json` and the form inside the page |
| **RA4** | `outputs` lists the Twee and each file of `reader/` with its digest and size, and `reader/` holds nothing else |
| **RA5** | `authors/audience.json` has the digest `audience.answer_sha256`, and names this manifest, this film and this audience, when there is one. Without one, `answer_sha256` is `null` and C11 is `not_taken` |
| **RA6** | LN1 to LN8, C1 to C13 and PA1 to PA5 are each there once and `passed`. C11 alone may be `not_taken` |
| **RA7** | no test is `failed` |

All seven: the companion is `Rendered`. Its authors open it.

| | offered when, besides |
|---|---|
| **OF1** | C11 passed |
| **OF2** | the audience was asked again, and the reader's form made from the new answer is the same |
| **OF3** | T1 to T7 are `passed` or `not_applicable` in Chromium, Firefox and WebKit, on the film itself, and the half of T5 done with a screen reader was done by a person |
| **OF4** | `approval` and `consent` name their records, and the person who answers for the episode says yes (H4) |

- **What a receipt proves.** It is not signed. RA2 to RA5 are computed again from the files, so a page or a manifest put in place of another is found. The results of the checks and tests rest on whoever ran them, whom `built_by` and `host` name.
- **What ends it.** Another manifest, film, cue file, lock or audience answer is another build. When fewer people may open the episode, the film or a source than at the build, a companion not yet offered goes back to `Draft`. A hosted one that is offered stops opening for whoever lost access, its keeper is told, and a person withdraws it or offers a new version.
- **T4** needs a flag of an earlier film version. For a first companion it is run with the kit's fixture.

## The complete example

Invented data: a village seed library, the subject of the mockup.

| file | what it is |
|---|---|
| [`examples/companion.json`](./examples/companion.json) | a complete authors' manifest: three windows, nine phrases, seven concepts, six links. One claim has changed since the film, one has not, one was not looked at again. One source in `further` is not open to its audience |
| [`examples/cues/seed-library.json`](./examples/cues/seed-library.json) | the cue file it names |
| [`examples/companion.reader.json`](./examples/companion.reader.json) | the reader's form made from it, one source fewer |
| `examples/audience.json` and `examples/receipt.json` of the kit's family | the answer and the receipt for this manifest |

The digests of the manifest, the cue file, the reader's form and the audience answer are those of the files. The film, the Twee, the page, the track and the lock of the example do not exist, and their digests are invented. The mockup holds an earlier and shorter form of the same data, which is not checked against the schema. By its fields, the example's receipt is one of a `Rendered` companion. It cannot be `Offered`: nobody with a screen reader had tried it. The renderer it names says nothing about H7.

When `examples/companion.json` changes, the reader's form, the answer and the receipt are made again in the same change, on both sides.
