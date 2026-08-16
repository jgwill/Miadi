# 02 — Consent as a structure, checkable at replay

> Status: **proposed** · Size: **L** (schema) + **M** (enforcement) · Breaking: **no** now; **MAJOR** if the default ever flips to require-consent
> Master: [`SPEC.md`](./SPEC.md) §3.3 · Grounds: `foundations/embodied-research-creation-and-land-based-media/performance-documentation-liveness-and-the-captured-body.md` and that packet's `synthesis.md`

---

## Desired outcome

**A person who was recorded can withdraw permission afterward, and the archive
stops playing them.**

Not: a consent form was signed. Not: a field says `consented: true`. The outcome
is that **revocation reaches the replay**, because in this family the replay is
where the exposure actually lives.

## Current reality

- The JSONL line (`src/score.ts:71-80`) carries `t`, `wall_time`, `sender`, `bytes`, `address`, `types`, `values`, `backing` — **zero consent, identity, or usage-scope fields.**
- `SummaryMeta` / `ScoreSummary` (`src/summary.ts`) carry technical and positional provenance only.
- `MovementCaptureDriver.start()` (`src/driver.ts:45-79`) begins recording **unconditionally**.
- `ScoreReplaySource.start()` (`src/replay.ts:51-121`) reads a `.jsonl` and emits **every frame unconditionally**.
- The project's stated ethic, in its own proposal text: *"consent and provenance are recorded at every ingest; the record of who contributed what travels with the artefact."*

That last line has no referent in the code. It is the family's strongest ethical
claim and its least implemented one.

## The structural tension

**Because `ScoreReplaySource` can re-perform a take indefinitely, consent given
once at capture is spent every time the archive plays.** A consent that cannot be
revoked at replay time is not consent to a system that replays — it is consent to
a system that records, granted to a system that does more than that.

The exposure is not hypothetical. The gait-biometric literature shows individuals
are re-identifiable from accelerometer traces, and movement supports inference
about age, health and state. This family's channels are IMU-only — no GPS, no
audio — which materially limits it. **"Limits" is not "none,"** and the honest
sentence names both.

And a second exposure the schema alone cannot reach: **a body walking on land is
rarely alone.** Autoethnography's relational-ethics problem applies directly — you
cannot consent on behalf of the others who appear in your own story.

## Action steps

### Phase 1 — the record (additive, blocks nothing)

Six fields, from the foundations, carried on the take:

1. **performer identity or stable pseudonym**
2. **consent-receipt reference** — Kantara-shaped: principal, controller, purpose, timestamp (the Consent Receipt specification is referenced by ISO/IEC 29184:2020)
3. **scope of granted use** — `recording` / `replay` / `re-performance-by-others` / `public-exhibition` / `re-identification-research`, as **discrete flags, not free text**
4. **revocation state** — dynamic-consent model, resolvable *at read time*
5. **machine-checkable usage policy** — ODRL-style permission / prohibition / duty
6. **companion presence disclosure** — who or what else may have been captured incidentally

Placement is a real choice: a module inside `@miadi/movement-conductor`, or a
separate `@miadi/movement-consent` that the capture and audio families could both
use. **The second is better if a second family ever needs it and worse if none
does.**

### Phase 2 — the check (the part that matters)

`ScoreReplaySource.start()` and `MovementCaptureDriver.start()` gain a consent
resolution step. Opt-in first — a `consent` option that, when supplied, is
enforced; absent, behaviour is unchanged.

**The refusal path is the actual deliverable.** A source that can decline to play
is a different contract from one that always plays, and every consumer must handle
it. Specify the refusal shape before the fields.

### Phase 3 — the default (deferred, and the only MAJOR step)

Flipping to require-consent-by-default breaks every existing caller of
`ScoreReplaySource.start()` / `driver.start()` without a consent record —
including the entire Episode 083 corpus. **Not proposed here.** Named so the
version boundary is visible from the beginning rather than discovered at it.

## The argument against

**The single body performing so far is the developer, captured by their own
device, for engineering test purposes.** Building a Kantara/ODRL-shaped
consent-receipt system before any second body, external subject, or public
exhibition exists is process ahead of need — and risks compliance theatre for a
corpus of one consenting self.

And the sharpest form: **the hard problem is not solved by a schema field at all.**
Companions and bystanders on land cannot be enumerated by the person wearing the
phone, and a `companion_presence` field records an assertion, not a fact. The
structure could produce a false sense that the ethical question has been handled.

Also real: Phase 2 puts an I/O read and a policy check on a hot path that
currently has none, and introduces a new failure mode — a missing or corrupt
consent file blocking an otherwise-fine replay.

## The counter, stated fairly

A consent structure that only matters when the subject is someone else **is a
consent structure that will not exist when it is needed.** The moment a second
performer appears is the moment it is too late to design this calmly, and the
existing corpus would already be outside it.

Waiting also has a compounding cost the other proposals do not: every time
`ScoreReplaySource` plays an existing take, it spends a permission nobody can
currently withdraw.

## Live legal position, verified 2026-08-16

Bill C-27 died on prorogation January 2025; Bill C-36 (PPCDA) was introduced
15 June 2026; **PIPEDA remains operative**. Québec's Law 25 applies. TCPS 2's
Panel on Research Ethics interpretation holds that **self-study still requires REB
review** — directly relevant, since the researcher here is also the moving body.

These decay. Re-check before any of them is cited outward.

## Decision

Held. **Phase 1 is cheap and additive; Phase 2 is the one that changes what the
system is.** The packet's "if only three land" ranks this second, on the reasoning
that waiting compounds. The strongest counter-argument — that a schema cannot
solve the bystander problem — is true and does not argue against the fields; it
argues against *believing the fields finished the job*.

🌸: The archive can play a walk from two months ago as easily as breathing. This
spec is about making sure it can also be asked, gently, to stop.
