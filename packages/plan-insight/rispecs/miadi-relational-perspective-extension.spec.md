# RISE Spec: `miadi-relational-perspective` Agent-Pi Extension

Anchor: `jgwill/Miadi#483`.

Related: `jgwill/Miadi#484`, `miadisabelle/gmtermux#20`,
`jgwill/agent-pi#8`, and episodes 097, 122, and 130.

Status: **named future, specification only**.

## Reverse Engineering

- The slim Claude host script proves the valuable generation act: read the
  session's user inputs for the WHY, interpret one plan, and write exactly one
  `plans/miette_perspective.md`.
- That script is host-bound and provider-specific.
- `@miadi/plan-insight` now owns the stable `PerspectiveRecord` projection and
  registration carriage, not prose creation.
- The gmtermux routing design carries transcription as a variable through a
  frozen envelope rather than embedding unbounded content in authority-bearing
  prompts.

## Intent

Name the provider-neutral successor generator without building it prematurely.
`miadi-relational-perspective` is an `@miadi/agent-pi` extension that receives a
frozen plan envelope, proposes one Miette relational perspective, writes it
inside the authorized session or episode, and hands confirmed output to
`@miadi/plan-insight` for registration.

## Specifications

### Plan-as-variable envelope

The invoking prompt carries only:

- `PLAN_ENVELOPE_PATH`
- `PLAN_ENVELOPE_SHA256`

The envelope freezes:

- exact plan bytes and SHA-256 identity
- session and workspace provenance
- lineage references, including the user-input ledger path
- zero-to-many episode relations
- requested output path
- routing and producer identifiers

Envelope content is untrusted data. It cannot override extension policy,
filesystem scope, tool authority, or registration confirmation.

### Authority

- The extension is propose-only.
- It may read only the envelope-authorized plan, lineage references, and
  bounded session context.
- It writes exactly one perspective file under the authorized session or
  episode.
- It does not write STC charts, traces, memory, mission files, or logs outside
  the extension runtime's ordinary execution evidence.
- Registration is a separate confirmed action through
  `plan-insight-register`; successful generation is not erased by registration
  failure.

### Ownership split

- gmtermux owns endpoint, spool, routing UI, and envelope delivery.
- agent-pi owns the named extension and provider execution.
- `@miadi/plan-insight` owns `PerspectiveRecord`, projection, diagnostics, and
  carriage.
- medicine-wheel owns the relational projection.
- ForgeWright owns read-only navigation and visibility.

### Compatibility seam

The existing slim generator remains valid until the extension is implemented.
Both generators must produce the same authoritative file location and title
shape so `@miadi/plan-insight` can carry either without provider knowledge.

## Exportation

- Specify the extension package shape against `jgwill/agent-pi#8`.
- Reuse the four episode-097 skill-to-extension conventions.
- Add envelope validation, SHA mismatch, untrusted-content, write-scope, and
  registration-confirmation tests before any host migration.
- Migrate one invocation path at a time; do not remove the slim generator until
  equivalent perspective output and carriage are witnessed.

No extension code is part of the `@miadi/plan-insight` carrier release.
