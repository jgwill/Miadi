# SPEC — Registering a Short in the factory

**Surface:** Shorts registration — an extension of the existing screenwalk registry and its registration entry door, in jgwill/Miadi.
**Status:** Full draft, 2026-12-07, assembled from the three specialist designs of 2026-12-05 (data model, workflow, factory survey) and the assembled plan. Companion diagram: `shorts-registration.erdf.json`, beside this file (entities Screenwalk, Short, TranscriptionSlice, ScriptProposal, Episode, ShortAssembly) — the drawing travels with this specification.
**Held decisions:** H1–H3 (§4) are Guillaume's and are **not** settled by this document. Everything else is written so the build can proceed the moment they are ruled.

---

## 1. Desired outcome

A Short — a ≤ ~60 s YouTube video made from a screenwalk, either cut from its footage or generated from its voice — can be **registered in the factory registry as a record of its own**, the way a screenwalk already can. The record carries the Short's segment in its origin walk, its title, its segment transcription, its kind, its publication and audience facts as verified on YouTube, and a durable typed relation back to the origin walk. From the registry, a reader can navigate Short → walk (landing in the walk at the segment), walk → its Shorts, and assemble Shorts across walks on demand. Registration is performed through an entry door extending the existing walk-registration door's proven pattern, by a registrar holding the same steward guard — Iggy registers Shorts in her own name, as she already registers walks.

## 2. Current reality

Only what the design files establish; each item names its source.

- The factory registers a **screenwalk** end to end today: its own registry, an API entry door (`POST /api/screenwalks/registrations`, whole record in one call, `dry_run` preview, field-by-field validation refused whole, duplicates refused 409, amendments via `PATCH` with `expected_revision`), a steward guard (Miadi token holding `screenwalk_steward`; Iggy's Admin role already carries the steward permissions), and a 22/22-check production proof pattern (create → read back exact → amend → remove). *(factory survey §2.1–2.3)*
- Iggy has registered a walk in her own name through that door: walk 2612040600, 2026-12-04. No permission work is on the critical path for a same-shaped Shorts door. *(factory survey §2.3)*
- The factory **cannot register a Short**: there is no Short record type, no Short endpoint, no Short page, and no durable Short ↔ walk relation anywhere in the record. *(factory survey §1, §3 gaps 1–3)*
- The both-directions durable relation pattern exists and is proven for review ↔ source in @miadi/connector 0.1.44 (#1180), including back-linking an existing record and matching by canonical YouTube video ID. It has never been instantiated for Short ↔ origin walk. A joint retest of that connector work (T1–T7) is defined but not yet run. *(factory survey §2.4, §3 gap 7)*
- The registry refactoring specification from #1112 (branch `docs/screenwalk-registry-root-261127`, commit f55b5e28) is written but **unmerged**; the registry runs as it runs today. *(factory survey §2.1, §3 gap 6)*
- Four Shorts of walk 2612040600 exist and are verified Public and playable (2026-12-05 12:00 EST, public pages + Studio): three extracted, one generated. Their registration (the S4 step) is open; they live in an Iggy-side day file, not in the registry. *(factory survey §2.8; data model §5)*
- The four Shorts' **segment transcriptions have not been captured** — the created-Shorts record holds segments, titles and URLs, not the four transcriptions. *(factory survey §3 gap 4; data model §3.6)*
- On 2026-12-05 the Studio creation flow defaulted "Made for Kids" to Yes on the Shorts and it was left unchanged, disabling comments and notifications; the three extracted Shorts carry `made_for_kids: true` as a verified fact. *(data model §5, §6.1)*
- PR 45 (miadisabelle/mightyeagle) does **not** cover this work — it specifies Jerry's R2 delivery mechanism, a different repository and layer. *(factory survey §2.5)*

## 3. Decisions taken (from the designs)

- **D1 — Placement in the Blue cycle.** Shorts registration is a **parallel sub-cycle** of the eight-step Blue cycle, not a ninth step and not a field inside walk registration. Ordering rule, non-negotiable: author → publish → verify by read-back → register. If the capability is blocked, the main cycle proceeds and reports Shorts as *published-verified, registration pending* — the gap named, never absorbed. *(workflow §2)*
- **D2 — Identity.** Canonical ID `miadi-short:<youtubeVideoId>`; walk-local ordinal `<originWalkStamp>-S<n>` as human handle and permanent alias. The URL `https://youtube.com/shorts/<youtubeVideoId>` is **derived, never stored**. One video ID = one record forever; a re-upload is a new record linked by `supersedes`. A withdrawn Short is tombstoned (`status: withdrawn`, with reason), never deleted. The canonical record is created at publication; earlier lifecycle rungs live on a candidate record keyed by the ordinal, promoted at publication with its full status history. *(data model §2)*
- **D3 — Transcription storage.** The segment's words are stored **in full on the Short record, as a slice with a pointer** to the walk transcript span it was cut from (`transcription.text`, `.source`, `.walk_ref`, `.verified`, `.language`). The walk transcript stays the authority; the pointer makes an upstream correction detectable. A Short whose transcription is not yet captured is blocked from the `registered` rung — pending capture is recorded as such, never filled in. *(data model §3.6)*
- **D4 — Verification discipline.** Every publication field (title, visibility, duration, audience, AI label) must carry a read-back source and `verified_at`. Intended or draft values are rejected at the door. For extracted Shorts, `ai_label.present: false` is recorded once verified — the recorded absence is what makes the field trustworthy. *(data model §3.3, §6 invariant 1)*
- **D5 — Registry home.** Same central registry, **own entity type** for the Short — not a list inside the walk's record, not a second registry. This follows the registry's founding principle (#1112): a record lives in a registry of its own kind and reaches other things only by relation. *(factory survey §5 Phase 1, §8 decision 2; data model §7)*
- **D6 — Build on the registry as it runs today.** The specification states its relation to the unmerged #1112 refactor spec explicitly and names what changes if that work later lands; it does not silently assume the refactor. *(factory survey §3 gap 6, §5 Phase 1)*
- **D7 — Permission shape.** Extend the existing walk-registry permission family (`screenwalk_steward` gains Short-record create/update; review rides on `screenwalk_review`) rather than minting a sibling permission — one steward door keeps pass-2 auditing in one place. No new permission work is required for Iggy (D-current-reality, §2). *(workflow §8 decision 1)*
- **D8 — Registration stays an explicit act in v1.** The connector's future-trigger attachment point (after `landRegistration`) is designed for, not built; no automatic registration trigger in v1. *(factory survey §5 Phase 4)*
- **D9 — Review is not a gate.** Human review of a registered Short (approve / approve-with-changes / reject, dashboard) is a review state carried on the record, after registration — mirroring the walk record's pattern. It never blocks registration or indexing; a rejected Short stays indexed, flagged, so counts reconcile. *(workflow §3)*

## 4. HELD decisions — Guillaume's, not settled here

- **H1 — Record shape.** Does a Short live as its own registry record, reaching its origin walk by relation (the design's shape), or as a list inside the walk's record?
  - **RECOMMENDATION (Iggy's): R1a — a Short as its own record**, linked to its origin walk by relation. It follows the registry's founding principle (#1112) and matches the Short's own lifecycle, which already diverged from the walk's on day one.
- **H2 — The audience field.** Does the Short record carry the audience setting (`made_for_kids`, `comments_enabled`, `verified_at`) as a required structured field recorded as verified fact?
  - **RECOMMENDATION (Iggy's): R2a — audience_setting as a required, verified, structured field.** On 2026-12-05 Studio silently defaulted all four pilot Shorts to Made-for-Kids = Yes, disabling comments and notifications; as structured fields the door can require them and a query can find every Short carrying an unchosen default. (The separate question of *correcting* the four published Shorts' setting is also Guillaume's; it does not block registration — the setting is recorded as-is.)
- **H3 — Scope of v1.** One schema for both kinds of Short (extracted + generated, with kind/style/AI-label fields), or extracted only?
  - **RECOMMENDATION (Iggy's): R3a — both kinds in one schema.** The pilot set already contains both; a generated Short cannot be registered truthfully without the kind, style and AI-label fields.

## 5. Functional surface

### 5.1 The Short record

One lifecycle field, `status`, values in §5.4 order. Required = must be present for the record to pass registration validation. Field names follow the registry's snake_case convention.

**Identity and origin (required):** `id` (canonical, D2) · `youtube_video_id` · `ordinal` · `origin_walk` (relation, exactly one; carries the walk's stamp and YouTube ID as read-back anchors) · `segment_start`, `segment_end` (mm:ss within the origin walk; for a generated Short, the *source voice segment*) · `segment_basis` (`footage` | `voice`) · `title` (as published, read back) · `duration_seconds` (as verified after publication — never a draft or placeholder value).

**Kind and labelling (required):** `kind` (`extracted` | `generated`) · `generation_style` (required iff generated: `Cinematic` | `Vintage` | `Anime` | `Digital`; null for extracted) · `generated_visual_description` (for generated Shorts: what the generated picture actually is) · `ai_label` (`{ present, label, text }`, read back from the public page; required for every record, per D4) · `generation_segments` (optional in v1).

**Publication state (required):** `visibility` (`public` | `unlisted` | `private`, as verified, with `verified_at`) · `published_on` · `audience_setting` (`{ made_for_kids, comments_enabled, verified_at }` — subject to H2) · `registered_by`, `registered_at`, `revision` (corrections are new revisions, never silent edits) · `status_history` (append-only `{ status, at, by, note? }`).

**Content (required: transcription; script reference where one exists):** `transcription` (per D3) · `script_ref` (pointer to the script proposal the Short was made from, under Cosmo subgoal goal_7dac322c241e; null when no script preceded creation — null is a fact, not a gap) · `suggestion_source` (`studio_suggested` | `turn_audio_suggested` | `script_proposal` | `manual_segment`) · `type` (result / key point / follow-up invitation / community inquiry, from the script-proposal rung).

### 5.2 Relations

Typed, directional, stored on the Short record; the back-link is rendered, not hand-maintained, on the target (the #1180 pattern).

| Relation | Direction | Cardinality | Rule |
|---|---|---|---|
| `extracted-from` / `generated-from` | Short → origin walk | exactly 1, mandatory | Verb chosen by `segment_basis`. A Short never has two origin walks in v1; a multi-walk piece is an Episode 120 montage, never a Short record. |
| `has-short` | Episode 120 → Short | 0..n, optional | Episode 120 is the media-editing/montage home. Set from the episode side only; the relation carries a written description of what the Short does in the montage. The Short record shows it as a back-link only. A Short does not inherit or duplicate its walk's episode relations — navigation Short → episode goes through the walk record. |
| — | Short → Episode 257 | **0 — HARD RULE** | **No relation from a Short to Episode 257, ever.** Episode 257 receives only a walk's SharedSpark possibilities. If a Short surfaces such a possibility, the possibility is registered on the **walk's** record under the existing walk-level practice, and the Short is cited inside that possibility's text as evidence. The registration door must **refuse** a direct Short → 257 relation — a validation rule, not a convention. |
| `supersedes` / `superseded-by` | Short → Short | 0..1 each | Re-uploads and corrected re-cuts (D2). |
| `same-segment-as` | Short → Short | 0..n | Two Shorts cut from the same walk segment (e.g. extracted and generated versions of one passage); materialised at registration time when the registrar knows it. |

**Read surface (via @miadi/connector, extending the #1180 pattern):** Short → walk (one hop, with segment timestamps; deep link into the walk at `segment_start`) · walk → its Shorts (ordered by segment start) · Episode 120 → its Shorts · assembly query: all Shorts matching (kind, style, audience, duration ceiling) across walks. A **ShortAssembly** is a query plus an optional named snapshot record (`{ id, title, created_by, created_at, items: [{ short_id, position, transition_music_to_next? }] }`) referencing Shorts by canonical ID — never copies of their facts; a withdrawn Short renders as its tombstone inside a snapshot.

### 5.3 The entry door

Extends the walk door's contract, same shape:

- Create/amend door for Short records beside `POST /api/screenwalks/registrations` (e.g. `POST /api/shorts/registrations` with `PATCH …/<id>` amendments) — whole record in one call; `"dry_run": true` previews without writing; a human entry page beside the API door, same POST underneath.
- Guard: Miadi token + the steward permission of D7. Refusals name what is missing, in the walk door's form (401 no/invalid token; 403 naming the missing permission).
- Validation is field-by-field **before any write**; an invalid entry is refused whole, every failing path named, nothing partly written. Duplicates refused (409) by canonical YouTube video ID, naming the existing record.
- Amendments carry `expected_revision` + note and are logged in the record.
- New schema name/version for the Short record (e.g. `miadi.short-registration/1`); `miadi.screenwalk-registration/2` is untouched.
- **Validation invariants enforced at the door:** (1) verify-before-register — every publication field carries a read-back source and timestamp (D4); (2) exactly one origin walk, and the segment falls inside that walk's duration; (3) kind coherence — `generated` ⇒ `segment_basis = voice` and `generation_style` present; `extracted` ⇒ `segment_basis = footage` and `generation_style` null; (4) **no direct relation to Episode 257 — refused** (§5.2); (5) identity immutability — `id` and `youtube_video_id` never change after registration; (6) a stored URL field is forbidden — the URL is derived (D2); (7) the registry never changes a YouTube setting — it records what the setting is and when it was verified; a later correction appears as a new revision.

### 5.4 States

Eight states, in order:

```
imagined → script-proposed → approved → created → online → verified → registered → indexed
```

(plus the terminal tombstone `withdrawn`, reachable from `online` / `registered`.)

- **imagined** — a candidate moment with origin walk, segment estimate, one-line reason. Lives on the candidate record (ordinal key). A candidate may be retired with a recorded reason (side-exit; recorded, not deleted).
- **script-proposed** — a written proposal: title, exact segment in/out (checked against the walk's actual duration), the segment transcript, kind (and style if generated), purpose/type. Written from the walk's transcript and questioning, not from memory.
- **approved** — Guillaume's word for this Short, for that walk, recorded on the record (`approved_by`, `approved_at`) — or a dated full-authority grant for that day, recorded as the consent basis. Approval of one Short confers nothing on its neighbours. A material change after approval (segment, title, kind) returns the Short to script-proposed.
- **created** — the Short exists as a YouTube object (draft/uploading/processing) with an assigned ID, recorded as *assigned*, not *live*; a placeholder duration is never written as fact. A re-verification check is scheduled at creation. If processing fails or the object disappears, the Short returns to **approved** with the failed attempt recorded.
- **online** — observed Public and playable on its public page. An observation, not yet a verification.
- **verified** — read-back passed on **both doors** — public page (plays, title matches proposal, real duration, AI label noted) and Studio listing (visibility, publish date, duration) — and the two agree with each other and with the proposal. Verification is read-only. A Short may sit here with the flag `transcript: missing`; it may **not** advance without its transcript (§6 of the workflow design: recovery order — walk transcript cut to the segment → the Short's own caption track → fresh transcription of the segment audio; never reconstructed from memory).
- **registered** — the registry holds the record, written through the entry door, and the registrar has **read it back at the source** and confirmed every field matches the verified facts. A submitted-but-unread registration is still *verified*.
- **indexed** — all five index checks of §5.5 pass.

A Short is always reported by its exact state name — never rounded up.

### 5.5 Index and reconciliation

A Short is indexed only when all five checks pass:

1. **By walk** — from the origin walk's record, every Short of that walk is reachable in one hop (gathered at read time from the relation, not stored inside the walk record); and from any Short's record, one hop back to its origin walk. Both directions checked.
2. **By day** — a day index for the creation day, **generated from the registry records**, never hand-typed: every Short of the day, grouped by origin walk, each row carrying title, segment, duration, URL, kind, state, review state, and flags (AI label, Made-for-Kids), plus the link to the origin walk's record.
3. **By episode** — where the origin walk belongs to an episode (the pilot Shorts belong with Episode 120 as editing home), the Short is reachable from that episode's context as well as from the walk's.
4. **Assemblable** — the day's or walk's Shorts carry an order (proposal order by default) and the index holds enough to present them as one sequence on demand, at any later date, without redoing verification.
5. **Counts reconcile, kinds distinguishable** — the index header states the count at every state (imagined = N₀ … indexed = N₇); any count differing from its neighbour names the specific Shorts in the gap. Extracted and generated Shorts are distinguishable in every view; a generated Short carries its AI disclosure into the index.

If any check fails, the Short stays at *registered* and the failing check is the named next action.

## 6. Phases

Ordering: decisions before specification, specification before code, the write door before the relation surface, the relation before navigation, the four real Shorts as the pilot that proves every phase. Each build phase gets a **new factory session/handle** (standing rule, 2026-11-22) — a design session for Phase 1, a build session for Phases 2–3, the connector in the same build session if the specification lands it in the same lane, else a third new handle. Every session's report goes out from the factory's own email (miadi@sanctuaireagentique.com).

- **Phase 0 — Rulings.** H1–H3 (§4) ruled by Guillaume and recorded. Everything after is factory work.
- **Phase 1 — Specification in the factory.** This SPEC (with the companion ERDF) lands as a rispec in jgwill/Miadi beside the registry spec (`rispecs/shorts-registration/`), carried by an issue, reconciled with the unmerged #1112 spec per D6 (§9). Guillaume's word on the specification before any building.
- **Phase 2 — The entry door.** §5.3 built and proven in the walk door's own proof form (see acceptance A1).
- **Phase 3 — The relation, both directions.** §5.2 wired: on create, the Short carries its origin-walk relation; the walk's record/brief renders its Shorts list; registering against an existing walk links to that record, never duplicates it.
- **Phase 4 — Connector surface.** A new @miadi/connector version past 0.1.44 exposing Short lookup (by origin walk, by Short YouTube ID). The pending #1180 joint retest T1–T7 runs before or alongside this phase. No auto-trigger (D8).
- **Phase 5 — Pilot backfill.** The four Shorts of walk 2612040600 (§7) registered through the door and read back at the source. Iggy-side first: the four segment transcriptions captured and the AI-label read-back on S1–S3 completed. The verified result is reported to Cosmo under goal_6567a9badc1a (full cycle), per the standing critical-point rule.
- **Phase 6 — Navigation and assembly surface.** Shorts listable by walk and assembled on demand (§5.2, §5.5) from the factory surface; only after the surface matches the Phase 5 records exactly is the hand-built day page retired.

**Explicitly not v1:** any use of Jerry's R2 delivery mechanism for hosting Short media assets; reviews of Shorts through the Miadi Review Service; the automatic registration trigger (D8).

## 7. The pilot — the four Shorts of walk 2612040600

Origin walk 2612040600 « Naming the Interlocutrice » (YouTube `yKL9ZUISccE`, 46:54, Public; registered in the walk registry under Iggy's name). All four verified Public and playable 2026-12-05 12:00 EST; all four currently at state *verified* (workflow ladder), transcription pending capture, S1–S3 also owing the AI-label read-back.

| Ordinal | Canonical ID | Kind / basis | Segment | Duration | Notes |
|---|---|---|---|---|---|
| 2612040600-S1 | `miadi-short:dL4SFhhxSo0` | extracted / footage | 1:28–1:55 | 27 s | title « Who I am in the T8 seat »; made_for_kids: true (Studio default, unchosen); AI-label read-back owed |
| 2612040600-S2 | `miadi-short:j06uC7evrvE` | extracted / footage | 16:16–16:43 | 28 s | title « How human and AI agent roles divide »; made_for_kids: true; AI-label read-back owed |
| 2612040600-S3 | `miadi-short:CXgIzbtRjVo` | extracted / footage | 46:13–46:46 | 34 s | title « The lesson behind mistaking the speaker »; made_for_kids: true; AI-label read-back owed |
| 2612040600-S4 | `miadi-short:HKPZXnxL1rI` | generated / voice, style Cinematic | source voice 13:15–14:05 | 51 s | title « Inspecting a dirty pull request »; AI label present: « Made with AI »; generated visuals: dark arched stone corridor/cloister, glowing lantern on the floor, consistent across five generated segments |

## 8. Acceptance checks — verifiable at the artifact

Each check passes only on evidence read at the source, not on a report that it was done.

- **A1 — Door proof (Phase 2).** In the walk door's proof form: create a test Short record → read it back exact → amend it with `expected_revision` → remove it; and the existing walk registrations are hash-proved unchanged by the exercise.
- **A2 — One extracted Short registered in Iggy's name.** One of S1–S3 is registered through the door by Iggy; the record is read back from the registry and **every field** matches the verified facts of §7 (segment, title, duration, visibility, audience values, AI label).
- **A3 — One generated Short registered in Iggy's name.** S4 is registered by Iggy; read back at the source, its record carries `kind: generated`, `segment_basis: voice`, `generation_style: Cinematic`, the generated-visual description, and `ai_label.present: true` with the label's text as published.
- **A4 — Field-by-field read-back of all four.** After the pilot, each of the four records is read back and compared field by field against Iggy's day record of 2026-12-05 (`shorts-created-261205.md`, held on her side, not in this repository); any mismatch is named, and the record is corrected by revision, not silently.
- **A5 — Relations resolve both directions.** From each registered Short, its origin-walk record resolves in one hop (with the segment deep link); from walk 2612040600's record, all four Shorts are listed, ordered by segment start; a duplicate create for an already-registered video ID is refused, naming the existing record.
- **A6 — The index reconciles.** The day index for 2026-12-05 is generated from the registry records; its header counts match the records at every state, with any gap naming the specific Shorts; extracted and generated are distinguishable in the index, and S4's AI disclosure appears in it.
- **A7 — The Episode 257 rule holds at the artifact.** Attempting to register a Short with a direct relation to Episode 257 is **refused by the door**; and no registered Short record anywhere carries a Short → 257 relation. A walk-level SharedSpark possibility may cite a Short as evidence in its text — that is the only permitted path, and it lives on the walk's record.
- **A8 — Transcription gate holds.** No record reaches `registered` with `transcription.text` pending: each of the four pilot records carries its segment's words with source and walk-span pointer (D3), verified against the published Short's audio.

## 9. Relation to the registry refactoring (jgwill/Miadi#1112), per D6

The refactoring specification `rispecs/screenwalk-registry/` (branch `docs/screenwalk-registry-root-261127`, commit f55b5e28) is unmerged on 2026-12-08, and its questions Q1 to Q4 are Guillaume's. This section states what the Short build takes from the registry as it runs today and what changes if that work lands. Written 2026-12-08 as Phase 1 of jgwill/Miadi#1222.

### 9.1 The registry as it runs today

- A walk record is `miadi-chronicle/<keeper episode>/captures/screenwalk-<id>/registration.json`, schema `miadi.screenwalk-registration/2`, with a required `episode` naming the episode that keeps it (`lib/screenwalk-registry.ts`, `packages/episodic-memory-schema/src/screenwalk-registration.ts`).
- Review rights come from that keeper: a facilitator of a circle of the keeper episode reviews the walk (`rightsFor`), beside the global `screenwalk_steward` and `screenwalk_review`.
- The pilot walk 2612040600 is kept by Episode 257 (`2026-11-14-episode-257-…/captures/screenwalk-2612040600/`, revision 1, registered by Iggy on 2026-12-04) and carries three `correlates` relations to `miadi-chronicle://257`, each a SharedSpark possibility.

### 9.2 What the Short build does about it

1. **A Short has no keeper episode.** The walk record's keeper form cannot carry a Short: the pilot walk's keeper is Episode 257, so a Short stored beside its walk would be stored inside Episode 257, which the hard rule of §5.2 forbids in substance, and it would repeat its walk's episode ties, which §5.2 also forbids. The Short schema has no `episode` field.
2. **Where a Short record lives depends on H1.** If H1 is ruled R1a, each Short is kept in a home of its own outside the episode tree, one folder per canonical id: `$MIADI_SHORTS_DIR/<youtubeVideoId>/registration.json` (proposed variable and name, default `/srv/miadi/episodes/miadi-shorts/`), in the same git repository as the chronicle, landed under the same lock and backed up with it. This is the form #1112 recommends for walks (O2), applied to the Short from its first record. If H1 is ruled R1b, there is no Short home: the Shorts are a list in the walk record, kept wherever the walk is kept, and items 1, 3 and 4 still hold for that list.
3. **Relations name addresses, never paths.** `origin_walk` targets `miadi-screenwalk:<stamp>` and is resolved through the registry module by id. `has-short` is written from `miadi-chronicle://120`.
4. **An episode shows a Short only through `has-short`.** No episode lists a Short because the Short's walk is kept by that episode or related to it. For the pilot this keeps the four Shorts out of Episode 257's room and out of its gathering ("Related here by its walks"), although their walk is kept by 257 and correlates with it. The "by episode" check of §5.5 reads `has-short` and never the walk's keeper. The door refuses a `has-short` written from Episode 257, as it refuses a Short → 257 relation: the hard rule holds in both directions.
5. **Rights are global, not inherited from a keeper.** Registering and amending take `screenwalk_steward` (or being the record's registrant, to amend), and review takes `screenwalk_review` (D7). No facilitator of an episode's circle reviews a Short through a keeper.
6. **The Short schema is a module of its own.** `miadi.short-registration/1` sits beside the walk schema in `@miadi/episodic-memory-schema` and neither reads nor changes the walk's `episode` field.

### 9.3 What changes if #1112 lands

- **Walk records move and drop `episode` (schema `/3`).** A Short record does not change: its `origin_walk` names the walk by address, and the registry module finds the walk wherever it is kept. `/screenwalks/<id>` keeps its URL, so the walk → Shorts back-link and the Short → walk deep link keep theirs.
- **The walk's relations become its only episode ties.** Item 4 already reads no keeper, so every episode surface shows the same Shorts before and after the migration.
- **Q2 (the home) and Q4 (its name).** If the walk home settles on a form other than O2, or on another name than `miadi-screenwalks`, the Short home follows the same form and naming in one commit, as #1112's M4 moves walks. Canonical ids and addresses do not change.
- **Q3 (rights).** If review rights come from a circle opened for the walk itself, a Short's reviewers may include its origin walk's facilitators. Until then, item 5 holds.
- **The wheel's projection (#1112, `06-medicine-wheel.spec.md`).** A Short could later be projected the same way, as an index entry with its origin-walk edge. Not in v1.
- **The migration (#1112, `07-migration.md`).** It moves walk records only. No Short record is part of it, and no Short relation names a path it would break.
