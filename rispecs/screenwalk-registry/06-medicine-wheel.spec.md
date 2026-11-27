# 06 — The Medicine Wheel: what exists, how the factory consumes it, what moves

Upstream of the factory is the Medicine Wheel, the service that supports filmmaking and capture. A screenwalk is a capture. This file answers Guillaume's point and Iggy's steering note (2026-11-27): does screenwalk registration belong as a Medicine Wheel capability, persisted through `@medicine-wheel/storage-provider`, with the factory's pages reading it through the client door, and Episode 257's gathering standing as a relation or projection?

Read at the source: jgwill/medicine-wheel at a6caae8 (0.27.18). The factory installs `^0.27.17`. The live wheel is ilex 8040.

## What exists, package by package

| Package | What it holds, at source | What it means for the registry |
|---|---|---|
| `@medicine-wheel/storage-provider` | Record families behind one interface, JSONL and Neon as equals. Among them a **capture registry**: `CaptureRecord` (`id, filename, kind, origin, uri, …, episode_path?, episode_number?, composition?, registered_at`), `registerCapture / getCapture / listCaptures`. Live on ilex: `GET /api/captures` answers 700 records (provider jsonl), from `@miadi/capture-service` and gmtermux. Its spec (`rispecs/capture-registry.spec.md`) states the belonging law: "0, 1, or 2 belongings, at most declared, never demanded … A take with neither belonging is an INBOX take." | P2 is already the wheel's law for captures. But the episode belonging is **one** field (`episode_path`), and `captureRecordId` makes `capture:<episode_path>:<filename>` the permanent id when a capture is episode-bound, an episode folder inside an identity (P1, P5). Records merge by upsert ("the incoming record wins wherever it speaks"). No family has a revision guard. "Records and URIs, never bytes." |
| the same spec, on authority | "The tension resolves by projection, not transfer of authority: the capture service keeps the bytes and the authoring semantics, Medicine Wheel becomes the serving index — the same resolution the inquiry-weave and plan-perspective registrations already established." | The wheel's own rule places a capture's authoring record with its maker and the wheel as its index. |
| `@medicine-wheel/ceremonial-diary` | Entries persist through storage-provider. `chronicle?: string`, "Entries without a chronicle reference remain fully valid". `projectEntryToWheel` draws `participant --authored--> entry --recorded_in--> chronicle:<episode-folder-name>`, fail-open. Came home from Miadi (jgwill/Miadi#506). | The two acts in order, already built: persist, then project. The relation is **one** episode, keyed by **folder name**, so the pattern as written fails P3 (many) and P5 (rename) for the projection. |
| `@medicine-wheel/perception-layer` | Types and a transform: a recording's transcript becomes typed `PerceptualEvent`s (ear, eye) with the agent as witness (`observedBy`), seeding a `ProductionGraphSeed` (a `recording` node, `shot / rush / scene` segments, `rush-of` and `witnessed-by` relations). It imports no storage provider. | Witnessing has a home there. Persistence does not. A screenwalk's transcript is an input it can take, and the registration's purpose lists (timeframed segments) correspond to its segments. |
| `@medicine-wheel/narrative-cluster` | "witnessed events → cinematic clusters → narrative beats → a Film Edit Brief (EDL markers with narrative annotations)". | Downstream of perception. The registration's `edit-cut` lists could feed it. Not part of this refactoring. |
| `@medicine-wheel/client` | The typed HTTP door to a running wheel: nodes, edges, ceremonies, beats, diary (`/api/diary`). `episodeNodeId(episodePath)` is folder-based. **No captures methods.** | The door the factory already uses (`lib/wheel.ts`). It would need `captures` (and a registration family) for O4. |
| `@medicine-wheel/ontology-core` | `RelationalEdge`, and a Relation extended with `RelationContext`, `OcapFlags` and `AccountabilityTracking`. `NodeType` is closed at eight. Production kinds ride `knowledge` nodes with `metadata.kind` (the media-plan precedent, jgwill/medicine-wheel#173). | A walk's projection would be a `knowledge` node with `metadata.kind: "screenwalk"`, and its relations edges with context. |

## How the factory consumes the wheel today

- Root `package.json` depends on 28 `@medicine-wheel/*` packages at `^0.27.17`.
- `lib/wheel.ts`: one `@medicine-wheel/client` per process on `MIADI_CHRONICLE_MW_URL` (ilex 8040), for nodes, edges, ceremonies, beats.
- `lib/mw-store.ts`: a local storage-provider (`<cwd>/.mw/store` unless `MW_DATA_DIR`) behind `/api/ceremonial-diary` and the GitHub ceremony routes.
- The screenwalk registry uses the wheel only for circles and their facilitators (rights). It writes nothing to the wheel.

## The answer

**Not as the record's authority, now. As its index and its relations, yes.** The evidence:

1. The wheel's capture-registry spec rules the wheel the serving index of captures, by projection, and leaves authority with the maker. The registration is the factory's authoring work (the Blue responsibility, T6).
2. Moving authority needs what no family has: a revision guard on both backends (`expected_revision`, 409), the kept-acts check (`keptActProblems`), the amendment log. Storage-provider merges by upsert.
3. The record's model (`screenwalk-registration.ts`, 2906 lines) would move into the wheel, which never imports `@miadi/*`. Testimony recordings would need a home outside the wheel, which keeps no bytes.
4. The patterns to copy carry the keeper's shape: one `episode_path`, one `chronicle`, ids and node ids built from folder names.
5. The client door has no captures methods yet.

So the diary pattern is most of the **projection**, and none of the **record**. Moving the record into the wheel is a major refactoring. Projecting it is small, and the ilex wheel already takes the first half (`POST /api/captures`).

## What moves, stays, or retires

| | What |
|---|---|
| **Stays in the factory** | Schema `/3` in `@miadi/episodic-memory-schema`, the entry door, the amend route, the pages, the landing, in the registry home of `03` |
| **New use of the wheel, no package change** | After each write, fail-open: one `CaptureRecord` per walk via `POST /api/captures`, sent with an explicit id `capture:miadi-screenwalk:<id>` (filename `screenwalk-<id>`, kind `video`, origin `captured`, uri the video URL, source `miadi-screenwalk-registry`, no `episode_path`), and one edge per episode relation through the client. The projection is recomputed from the record, so it never decides anything. |
| **Upstream issues, when O2 is chosen** (jgwill/medicine-wheel, issue first, then publish, bump, deploy, ilex upgrade: `skills/medicine-wheel-upstream-delivery`) | `client.captures` (register, get, list), so the factory stops calling `/api/captures` by hand. Episode node ids that survive a folder rename (keyed by number), which the diary projection needs as well. |
| **Retires in the factory** | Writing records or `screenwalk.json` into episode folders, the keeper filter of the gathering, the episode-scoped rights rule, the scan of every episode's `captures/` |
| **Retires in the wheel** | Nothing |

## If authority later moves to the wheel (O4)

The path, for a later cycle: a `screenwalk-registrations` family with a revision guard on JSONL and Neon, the model moved into a wheel package that Miadi re-exports, `/api/screenwalks` on the wheel, `client.screenwalks`, testimony bytes behind the capture service with `CaptureRecord` pointers, the delivery loop to ilex. Under O2 the record is one folder per id with one JSON file, which is the simplest thing to load into such a family.
