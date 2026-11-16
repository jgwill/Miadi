# Reverse-engineer — existing expressive capture surfaces

## Observed creative intent

The existing system keeps capture, movement, composition and episode
association as distinct domains. A take becomes durable before it belongs to a
composition or episode. Movement can be recorded as a time-valued score. A
musical composition can attach finished takes without becoming a recorder.

These separations preserve three beloved qualities:

1. an artistic act does not become “composition” merely because it was
   recorded;
2. a finished recording can be associated later without changing what was
   captured;
3. movement, voice and music can remain distinct while sharing one performance
   moment.

## Observed surfaces

| Surface | What was observed | What this specification preserves |
|---|---|---|
| Capture lifecycle | A take has a lifecycle, durable provenance and sha256 measurement | Refer to the take and digest; do not copy bytes |
| Episode association | Association is a separate ceremony and rejects unsafe paths | Carry an episode identity and portable refs |
| Movement score | Requested and real observed rates can diverge; partial streams still carry evidence | Record both rates, drift and channel state |
| Musical composition | A composition owns musical choices and attachments, not capture | Link an accepted composition without revising it |
| Film timeline practice | Editor and composer use guides to place a first pass | Carry guides as proposals/placements, never choose them |
| Episode 044 teaching | Claims distinguish observation, analogy, proposal and desired future; a useful result names its exit event and keeper | Label sources and make lifecycle events explicit |

## Current observable boundary

No existing surface holds one additive receipt joining episode, device and clock
profile, consent and custody references, measured channels, a composition link
and a timeline guide. Each of those identities exists or is proposed in its own
domain. No new recorder is needed.

## Claim discipline

- **Observed:** the package and episode surfaces named in the source ledger.
- **Analogy:** the expressive receipt is like a field slate or App Workspace
  index because it points without containing the performance.
- **Proposal:** the `miadi.expressive-take.v1` schema and five lifecycle events.
- **Desired future:** one Episode 120 field take becomes one accepted cue and
  timeline placement after separate human judgments.
