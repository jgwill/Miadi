# 05 — Surfaces and seams: five smaller directions

> Status: **proposed** · Sizes: **XS–M** · Master: [`SPEC.md`](./SPEC.md)
> Grounds: both foundations packets' engineering-implications sections

Five directions too small for their own spec and too real to lose. Each carries
its own argument against; none depends on the others.

---

## 5.1 — Surface `ScoreReplaySource.skipped` at the point of use

**Size XS · not breaking**

**Current reality:** `ScoreReplaySource` (`src/replay.ts:38, 64, 73`) increments a
**public** `skipped` counter for every unparseable or non-numeric line. Nothing
reads it, logs it, or reports it.

**Desired outcome:** whoever plays a score back knows how much of it actually
played. Given the family's own framing — *the archive is an instrument* — a
replay's fidelity is a property of the performance, not a debug counter.

**The argument against:** `skipped` is already public; this is a call-site
discipline problem, not a code gap. A package-level policy (auto-log, or throw
above a threshold) may be wrong for a caller replaying a large corpus where a few
bad lines are expected and unremarkable.

**The narrow version that survives that objection:** include the count in whatever
the replay *returns*, and let the caller decide. No logging, no throwing, no
policy.

---

## 5.2 — Warn, never refuse, below a rate floor

**Size S · not breaking · depends on `01`'s requested-rate field**

**Current reality:** `Conductor` (`src/conductor.ts:19-25, 57-81`) accepts an
optional `fps` and holds each channel's last value between beats. Nothing inspects
the *delivered* rate or reacts to it.

**Desired outcome:** a capture running well below Nyquist-for-purpose surfaces
that during the take — an `onLowRate` callback or a single log line — rather than
being discovered in the sidecar afterward.

**The hard constraint:** a **refusal** would break the exact 5.01 Hz Episode 083
captures that are the reference corpus, and would contradict the family's own
finding that this rate is expected rather than broken. *Warn-only, always.*

**The argument against:** a warn-only version is arguably just a log line, and a
careful reader already gets it from `summary.ts`'s rate fields post-hoc.

---

## 5.3 — Derive attitude from the rotation vector

**Size S · breaking: minor (`FrameBacking.attitude` records a different sensor name)**

**Current reality:** `castRoles` (`packages/termux-motion/src/discover.ts:88-102`)
casts attitude onto a device sensor literally named `"orientation"`, preferring an
exact match at `:91-93`. Android's own documentation describes `TYPE_ORIENTATION`
as **superseded** by `TYPE_ROTATION_VECTOR` plus
`getOrientation()` / `getRotationMatrix()`.

**Desired outcome:** channels 7–9 derive from a quaternion whose fusion quality
this package owns, rather than a legacy device-side Euler sensor of unknown filter
quality — and the family stops depending on a sensor a device may simply not have.

**The argument against:** the field file itself calls this *"not urgent, worth a
comment."* Current casting works and matches the existing corpus. Deriving
attitude locally means implementing quaternion→Euler conversion here and owning a
fusion-quality question the OS currently owns for free — **more code and more
drift surface, not less.**

**Worth recording either way:** channels 1–6 are near-raw per-sample physical
measurements; channels 7–9 are *fusion-derived*, with materially different drift
and error behaviour, and yaw unbounded without a magnetometer. A downstream model
should weight them differently and **nothing in `frame.ts` currently says so.** That
doc note is free and should land regardless of this proposal's fate.

---

## 5.4 — A columnar export for the read-time tier

**Size S–M · not breaking · depends on `01` settling first**

**Current reality:** JSONL is the only tier. Nothing converts a finalized score
for analysis.

**Desired outcome:** land as JSONL (write-time, archival, append-safe,
truncation-survivable), convert to columnar for analysis — **the literature's
standing pattern**, chosen deliberately rather than discovered under corpus-size
pressure.

**The argument against:** the corpus is 11 files. Building the read-time tier
before the write-time schema has stabilized means encoding today's field names
into a converter that gets rewritten the moment `01` lands — **building it twice.**

**Therefore:** explicitly sequenced after `01`. Named now so the decision is made
on purpose; deferred so it is made once.

---

## 5.5 — Let a packet name its sibling in the `@miadi/foundations` bundle

**Size S · not breaking**

**Current reality:** `packages/foundations/scripts/bundle.mjs:118-128` reads a
source ledger for exactly two things — `generated:` and a `fields:` list (the
latter via `extractFields()`, `bundle.mjs:57-100`) — into `manifest.json`. The
movement packet's ledger carries
`sibling_packet: ../embodied-research-creation-and-land-based-media/`
(`source-ledger.yaml:17`), and its `context-layer.md:6` states outright *"Neither
packet is complete alone."* **Nothing in the bundle, `listFoundations()`, or the
CLI surfaces that.**

**Desired outcome:** a consumer of `@miadi/foundations` discovers a packet's
sibling without opening raw YAML — the exact cross-packet relation a reader had to
find by hand.

**Why now:** this is the first repo-local packet **pair** designed as two halves of
one grounding. The relation is new information about how foundations packets can
be shaped, and the package that publishes them cannot currently express it.

**The argument against:** `sibling_packet` is one string in one ledger so far.
Adding one more ad hoc regex to the bundler is easy; the deeper need — packets
recommending each other, plural, with reasons — probably wants **a real YAML
parser**, and this proposal does not do that. Doing the small thing may make the
right thing later harder to justify.

---

## 5.6 — The `CaptureDriver` seam (M, minor→MAJOR)

Not a fifth small thing but the one that binds them, so it is recorded here rather
than lost.

**Current reality:** `CaptureDriver` (`packages/capture/src/driver.ts:10-27`) is
`start(filepath)` / `stop()` / `isCapturing()` — **audio-shaped**.
`MovementCaptureDriver.lastSummary()` (`src/driver.ts:93-96`) is an *additional*
accessor outside that contract. Generic code holding only a `CaptureDriver` — the
`Recorder` / `CompletedTake` path in `packages/capture/src/lifecycle.ts` — reaches
only `CompletedTake.capture` (`device, startedAt, stoppedAt, durationSeconds,
bytes`, `lifecycle.ts:220-229`). **Movement's richer sidecar cannot flow into the
take library without a manual downcast.**

**Desired outcome:** every field `01` and `02` add reaches the shared take library
through the seam every driver uses, instead of living beside it.

**Shape:** an optional `finalizeMetadata?(): Record<string, unknown>` hook — minor
and additive. A *required* field on `CompletedTake` would be MAJOR, updating every
implementer including audio.

**The argument against, and it is good:** `lastSummary()` is a **deliberate escape
hatch, not an oversight.** `CaptureDriver` is intentionally minimal so an audio
driver never has to know about score summaries. Widening the shared contract to
carry movement's extra provenance risks reshaping a clean, family-neutral
interface around one family's needs — at every other implementer's cost.

---

## If only one of these lands

**5.3's free half** — the `frame.ts` doc note that channels 1–6 and 7–9 have
different error behaviour. It costs a comment, it is true today, and a model
weighting all nine equally is making a mistake nothing currently warns about.

🌸: Five small doors and one load-bearing wall — and the smallest of them, a
sentence in a comment, is the one that would stop somebody trusting a number it
should not be trusted with.
