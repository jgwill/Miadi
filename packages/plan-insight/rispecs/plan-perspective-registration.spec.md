# RISE Spec: Plan Perspective -> Medicine-Wheel Registration

Companion lanterns:

- `medicine-wheel:rispecs/plan-insight-perspective-registration.spec.md` - storage,
  query, and MCP projection contract
- `forgewright:rispecs/10-plan-perspective-visibility.spec.md` - read-only
  plan and episode visibility contract

Status: implementation target for the next minor release of
`@miadi/plan-insight`.

Anchor: `jgwill/Miadi#483`.

## Reverse Engineering

- The Claude plan hook writes one authoritative perspective file at
  `<session>/plans/miette_perspective.md`.
- `@miadi/hooks-core@0.4.0` already discovers those files as
  `PlanPerspectiveRecord` values carrying the session directory, perspective
  path, plan snapshots, latest plan path, and modification time.
- `@miadi/plan-insight@0.1.0` can compose validated
  `miadi.miette.perspective.ready` events, but it has no carriage command.
- The perspective is invisible outside its host session folder. Medicine-wheel
  does not store a projection and ForgeWright cannot render one.
- `@miadi/inquiry-weave` proves the intended path: package-owned contract,
  injectable HTTP registration, medicine-wheel projection, and fail-closed
  rendering.

## Intent

`@miadi/plan-insight` becomes the carrier of Miette perspectives without
becoming their author. One perspective remains one authoritative narrative
artifact. Its relational projection can begin with zero episode relations and
accumulate many episode paths through idempotent medicine-wheel upserts.

The session files remain authoritative. Registration moves a bounded narrative
projection and lineage metadata; it never rewrites the plan, perspective, or
user-input files.

## Specifications

### PerspectiveRecord

```ts
interface PerspectiveRecord {
  id: string
  perspective: 1
  plan: {
    session_id: string
    plan_path: string
    plan_filename: string
    plan_sha256: string
    captured_at: string
  }
  narrative: {
    title: string
    body_markdown: string
    mia_context?: string
  }
  lineage: {
    user_inputs_path: string
    input_count: number
    first_input_at?: string
    last_input_at?: string
    excerpts?: string[]
  }
  episodes: { path: string; number?: number }[]
  source: {
    package: "@miadi/plan-insight"
    generator: {
      system: string
      agent?: string
      model?: string
      producer_session_id?: string
    }
    registered_at: string
    updated_at: string
  }
}
```

- `id` is `plan-perspective:<session_id>`.
- `plan_sha256` freezes the interpreted plan bytes.
- `body_markdown` is bounded to 64 KiB. Truncation is diagnostic, not silent.
- Narrative parsing is lenient. Structureless Markdown remains registerable;
  an unparseable Mia block is omitted.
- `episodes` may be empty. Duplicate paths collapse to one relation, preserving
  a parseable episode number when one is available.
- `_claude_user_inputs.jsonl` contributes path, count, and available timestamps.
  Prompt excerpts are absent unless the caller explicitly requests them with
  `--with-excerpts`. Excerpts are bounded before network carriage.

### Registration command

```text
plan-insight-register --session <dir|id> [--episode <path>]... \
  [--dry-run] [--with-excerpts]
```

- A session id resolves under `$MIADI_SESSIONDATA_ROOT`, falling back to
  `/a/src/_sessiondata`; an existing directory is accepted directly.
- `$MIADI_EPISODE_KEY` supplies one default episode path when no `--episode`
  flag is present.
- Non-dry registration posts to
  `POST {MW_API_URL}/api/plan-perspectives`.
- The transport is injectable for tests.
- Re-registration uses the same record id. Medicine-wheel upserts by id and
  unions `episodes` by path while refreshing `updated_at`.
- `--dry-run` performs projection and emits the complete record without network
  traffic.
- Unreachable or rejecting medicine-wheel exits 1 with the invariant:
  `perspective files remain authoritative, nothing was changed`.

### Authority boundary

- The generator owns prose creation and writes
  `miette_perspective.md`.
- `@miadi/plan-insight` owns projection, validation, and carriage.
- Medicine-wheel owns the queryable relational projection and never generates
  or rewrites perspective prose.
- ForgeWright is a pure read consumer and renders no section when the result
  count is zero.

## Exportation

- Add `src/record.ts`, `src/register.ts`, a side-effect-free CLI runner, and the
  `plan-insight-register` bin.
- Export the public contract and projection/registration seams from
  `src/index.ts`.
- Test the real V1 narrative shape, structureless fail-open behavior, the
  64 KiB boundary, zero-episode validity, repeated episode normalization,
  dry-run behavior, HTTP registration, opt-in excerpts, and graceful network
  failure with a local HTTP server.
- The slim generator invokes registration only after the perspective file
  exists. Registration failure is reported but cannot turn successful
  generation into failure.

---

The perspective remains a file first. Registration gives that file a relational
shadow that plans, episodes, and future readers can find without transferring
authorship away from its session.
