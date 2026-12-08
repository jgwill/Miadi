# Expressive take receipt

The expressive take receipt enables several capture and creative systems to
recognize one embodied performance while recordings and participant words stay
outside the receipt.

## Desired outcome

A verified take can travel from field capture to composition and a film
timeline guide through portable references, measurements and deterministic
lifecycle events. Any system can re-implement the adapter from this document
without seeing the original code.

## Current reality

The capture, movement-score, episode, composition and film-timeline identities
are separate. A handoff can omit clock drift, requested-versus-observed rates,
partial channel state, consent/custody references or the exact timeline guide.

## Creative Advancement Scenarios

**Creative Advancement Scenario: One offline field take returns intact**

**User Intent:** Keep an embodied take available to the film after capturing it
without network access.
**Current Reality:** Devices can record locally while the event path is absent.
**Natural Progression Steps:**
  1. The field practice creates a `started` receipt before recording.
  2. Each device records locally and returns portable identities and hashes.
  3. The receipt becomes `completed` with measured rates, drift and channel
     states.
  4. Deterministic events are delivered later; duplicates replay once.
**Achieved Outcome:** Another host reconstructs the same completed receipt
without receiving raw media.
**Supporting Features:** portable references, sha256 digests, revisioned events,
idempotent replay.

**Creative Advancement Scenario: A partial take still becomes useful music**

**User Intent:** Let the composer hear what the surviving channels make
possible without pretending the capture was complete.
**Current Reality:** One sensor stream paused while voice and some movement data
survived.
**Natural Progression Steps:**
  1. Each channel receives its own state: complete, partial, missing or failed.
  2. Requested and observed rates remain side by side.
  3. Machine-readable issue codes name the interruption without participant
     words.
  4. A completed receipt remains valid when at least one channel is complete or
     partial.
**Achieved Outcome:** The composer receives truthful evidence and chooses
whether it is artistically useful.
**Supporting Features:** per-channel state, rate pairs, issue codes, hashes.

**Creative Advancement Scenario: A human-chosen cue reaches the timeline**

**User Intent:** Place the composer's first pass against the picture while
keeping authorship and editorial choice visible.
**Current Reality:** The completed take has no composition or timeline
placement.
**Natural Progression Steps:**
  1. A creator/composer produces or selects a composition in its own domain.
  2. An editor/director accepts a timeline guide.
  3. The completed receipt advances to `linked` with one composition reference
     and at least one timeline guide.
**Achieved Outcome:** The film has a traceable cue placement without the adapter
editing music or picture.
**Supporting Features:** composition reference, timeline guide, terminal linked
state.

**Creative Advancement Scenario: Unsafe carriage stops at the boundary**

**User Intent:** Share the receipt without leaking recordings, participant
speech, secrets or host paths.
**Current Reality:** Arbitrary JSON could contain bytes, transcripts, data URLs,
credentials or traversal paths.
**Natural Progression Steps:**
  1. The adapter accepts only the fields and reference kinds defined here.
  2. It rejects embedded byte arrays, payload/content/transcript fields,
     participant-word fields, data/blob/file URLs and credential-bearing refs.
  3. It rejects absolute paths, Windows drive paths and `..` traversal.
**Achieved Outcome:** The receipt contains identities and measured facts only.
**Supporting Features:** exact-key validation and safe-reference validation.

## Data

### ExpressiveTakeManifest

The manifest has schema id `miadi.expressive-take.v1` and these fields:

- `id`: portable identifier, stable for the performance take.
- `revision`: positive integer beginning at one.
- `status`: `started | completed | held | linked | failed`.
- `episodeRef`: an `episode` reference.
- `deviceProfileRef`: a `device-profile` reference.
- `consentRef`: a `consent` reference, never the participant's words.
- `custodyRef`: a `custody` reference, never the media.
- `timebase`: clock reference, clock kind, start/end timestamps, requested and
  observed rates, and signed drift in milliseconds.
- `markers`: optional scene, cue and slate identifiers.
- `channels`: one or more channel receipts.
- `compositionRef`: present in the linked state.
- `timelineGuides`: present and non-empty in the linked state.
- `failure`: code plus optional device-receipt reference, present only in the
  failed state.
- `updatedAt`: timestamp of this lifecycle revision.

Unknown fields are invalid. The manifest is JSON-safe and carries no executable
behavior.

### ExpressiveReference

A reference has `kind`, `ref` and optional lowercase 64-character `sha256`.
Kinds are artifact, clock, composition, consent, custody, device-profile,
device-receipt, episode, movement-score, take and timeline.

`ref` is an opaque portable identifier or scheme reference. It is never an
absolute filesystem path. It contains no traversal segment, local-file/data URL,
embedded credentials or secret query parameter.

### ExpressiveChannel

A channel has a portable `id`, a machine-readable `kind`, a state, one or more
artifact/device-receipt/movement-score/take references, optional requested and
observed rates, and optional machine-readable issue codes. At least one channel
is required. Channel ids and references are unique within the manifest.

### TimelineGuide

A guide has an id, a `timeline` reference, non-negative start seconds, optional
positive duration seconds and optional track identifier. It carries a placement
chosen elsewhere; it does not choose one.

## Lifecycle behavior

The allowed transitions are:

- `started → completed | held | failed`
- `held → started | completed | failed`
- `completed → held | linked | failed`
- `linked` and `failed` are terminal.

A completed or linked receipt has an end time and at least one complete or
partial channel. A linked receipt has a composition reference and at least one
timeline guide. A failed receipt has a failure code.

Every transition increments `revision` and changes `updatedAt`. Repeating the
same status, timestamp and no patch is idempotent; a repeat that tries to change
the receipt is refused.

## Event behavior

Each revision emits `miadi.expressive-take.event.v1` with:

- `eventId = <take id>:r<revision>:<status>`;
- `type = miadi.expressive-take.<status>`;
- take id, revision and timestamp;
- the validated manifest snapshot.

Replay accepts unordered deliveries and exact duplicates. It requires revision
one to be `started`, requires every subsequent revision with no gap, verifies
each event id and transition, and returns the latest manifest. A conflicting
duplicate, missing revision, mixed take id or invalid transition is refused.

## Acceptance

An implementation conforms when automated checks prove:

1. offline events replay with exact duplicates once;
2. requested and observed rates and signed drift survive;
3. partial channels can complete a take;
4. hashes and all domain identities survive unchanged;
5. linking requires a completed take, composition and timeline guide;
6. traversal, absolute paths, local-file/data URLs and secret-bearing refs are
   refused;
7. embedded bytes, raw-media fields and participant-word fields are refused;
8. the adapter records, copies, transcribes, composes and edits nothing.
