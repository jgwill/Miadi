# ceremony-type — RISE Specification

**Domain:** `rispecs/medicine-wheel/ceremony/`
**Home issue:** jgwill/Miadi#647 · **Episode:** miadi-chronicle://349
**Decision:** `ceremony-type-owner` on episode 349 was answered 2026-09-18 by delegation ("it is your job to actually analyze and do what is best for us"). Decided the same day, below.
**Kin context:** `ceremony.md`, `ceremonial-diary.md` (Guillaume's observations, 2026-09-17)
**Last measured:** 2026-09-18 (the chronicle wheel holds 410 ceremonies; Miadi's local store 52; overlap 0)

## Intent

One declaration of what a ceremony is, owned by one package, consumed by every
surface that writes one: Miadi's ceremony pages and routes, the medicine-wheel
app and MCP, gmtermux's episode-bound notes. A second surface never gets to
decide the shape again.

## Desired State

- A ceremony record has one shape and one id grammar wherever it is written.
- The two other shapes that exist today are either mapped onto it (a field-level
  transform that loses nothing the surface needs) or declared a distinct kind
  with a named relation to a ceremony (`event inside`, `session of`).
- The package that owns the type publishes it; Miadi imports it and declares no
  local ceremony type of its own.

## Current Reality (measured)

Three definitions of a ceremony exist. None is derived from another.

### Shape A — `@medicine-wheel/ontology-core` `CeremonyLog` (0.13.0)

`src/ontology-core/src/types.ts:194`. This is the shape the chronicle wheel
serves (`GET /api/ceremonies`), the shape 51 of 52 records in Miadi's
`.mw/store/ceremonies.jsonl` carry, and the shape `@medicine-wheel/storage-provider`
reads and writes (`logCeremony`, `getCeremony`, `getCeremoniesTimeline`,
`getCeremoniesByDirection`, `getCeremoniesByType`, `getAllCeremonies`).

| field | type | note |
|---|---|---|
| `id` | string | `ceremony:<ms>:<rand>` — minted by the MW MCP (`mcp/src/tools/ceremony-lifecycle.ts:96`) and, since jgwill/Miadi#647, by Miadi's `POST /api/ceremony/list` |
| `type` | `smudging \| talking_circle \| spirit_feeding \| opening \| closing` | |
| `direction` | `east \| south \| west \| north` | |
| `participants` | string[] | names or node ids; not authenticated identities |
| `medicines_used` | string[] | |
| `intentions` | string[] | |
| `timestamp` | ISO 8601 | |
| `research_context?` | string | free text; a closing carries the opening's id here |
| `relations_honored?` | string[] | added since 0.6.1 |
| `ocap?` | `OcapFlags` | added since 0.6.1 |

`@medicine-wheel/data-store` (`src/data-store/src/store.ts:35`) declares a
second `CeremonyLog` without the last two fields. Same package suite, two
declarations: the owner question exists upstream too.

Lifecycle beside the type: `@medicine-wheel/ceremony-protocol` (0.13.0) declares
phases `opening → council → integration → closure` (East → South → West → North),
`nextPhase`, `getPhaseFraming`, `enforceCeremonyGate`, and governance over
protected paths. Miadi imports none of it.

### Shape B — Miadi `types/ceremony.ts` `CeremonyData`

265 lines, consumed by `app/api/ceremony/{commit,pr,issue,archive,tension}` and
`lib/ceremonial-spiral.ts` (the Redis-backed spiral). Not a ceremony in Shape A's
sense: it is a **GitHub event wrapped in ceremonial framing**.

| field | type | note |
|---|---|---|
| `id` | string | |
| `type` | `issue \| commit \| pr \| merge` | a GitHub event kind |
| `phase` | `miigwechiwendam \| nindokendaan \| ningwaab \| nindoodam \| migwech` | five Anishinaabe-named phases |
| `participants` | `{name, role, perspective: indigenous\|western\|both}[]` | richer than Shape A's string[] |
| `relationshipImpacts` | string[] | |
| `consensusStatus?` | `{phase: Review\|Dialogue\|Synthesis\|Agreement, reached, participantCount, viewpoints[]}` | |
| `structuralTension?` | `{currentState, desiredState, gapPercentage, nextSteps[]}` | |
| `spiralKey` | string | Redis key |
| `timestamp` | Date | |

Plus request/response types for issue creation, commit ceremony, PR creation,
consensus update, tension chart, archive, reciprocal contribution.

### Shape C — STPB `lib/ceremony/types.ts` (Vulnerability Ceremony)

`jgwill/StorytellingPlatformBlueprint2510`, 234 lines. A **session one person
walks through**, bound to an authenticated `user_id`.

| field | type | note |
|---|---|---|
| `CeremonySession.id`, `user_id` | string | identity is a first-class field |
| `status` | `initiated \| in_progress \| completed \| abandoned` | |
| `current_stage` | `preparation \| moment \| integration \| transmission` | four movements |
| `<stage>_completed_at` | timestamps per stage | |
| `intention` | string | set in preparation |
| `story_beats_created`, `commitments_made` | string[] | |
| `transmission_shared` | boolean | consent to share |
| `ceremony_type` | `vulnerability \| renewal \| seasonal` | |
| `EmeraldRing` | seven relational commitments | `CeremonialCommitment`, `CommitmentEvidence` |
| `SacredContainerConfig` | pacing, silence, anti-commodification, privacy defaults | |
| `CeremonyProgress`, `CeremonyCompletion` | derived state | |

## Where the three meet

| concern | A (ontology-core) | B (Miadi CeremonyData) | C (STPB session) |
|---|---|---|---|
| what it records | that a ceremony occurred | a GitHub event, ceremonially framed | one person's passage through four movements |
| phases | protocol package: opening/council/integration/closure | five Anishinaabe-named phases | preparation/moment/integration/transmission |
| who | `participants: string[]` | `{name, role, perspective}[]` | `user_id` + role system in `lib/types/roles.ts` |
| intention | `intentions[]` | request `ceremonialContext.intention` | `intention` |
| consent / governance | `ocap?`, protocol gate | `communityConsensusRequired` | `transmission_shared`, `SacredContainerConfig` |
| store | `.mw/store` jsonl or the chronicle wheel | Upstash Redis (`ceremonial-spiral`) | STPB database |
| episode binding | none in the type; gmtermux binds by folder | none | none |

Two mappings are visible in the table and neither is decided here:

- **B onto A:** a `CeremonyData` is an *event inside* a ceremony (Shape A) —
  its `type` becomes an event kind on a relation, its consensus and tension
  become records related to the ceremony rather than fields of it.
- **C beside A:** a `CeremonySession` is a *session of* a ceremony walked by one
  identified person — its four movements align one-to-one with
  ceremony-protocol's four phases (preparation≈opening, moment≈council,
  integration≈integration, transmission≈closure); its `user_id` is the field
  Shape A lacks and jgwill/Miadi#318 specifies.

## Structural Tension

Three surfaces each answered "what is a ceremony" for their own need and each
answer is still load-bearing where it was written. The desired state is one
answer that all three can import. The tension resolves when the owner is
named (`ceremony-type-owner`) and the other two shapes are mapped or related
rather than left parallel.

## Decision (2026-09-18)

**`@medicine-wheel/ontology-core` owns the ceremony type (`CeremonyLog`).** The
reasons are all measured, none aesthetic:

1. It is the shape the chronicle wheel serves and stores (410 records), the shape
   `@medicine-wheel/storage-provider` reads and writes, the shape the MW MCP mints,
   and the shape gmtermux normalizes. Every writer that matters already agrees.
2. The `ceremony-store` decision (same day) names the chronicle wheel at
   `MIADI_CHRONICLE_MW_URL` as Miadi's ceremony store. The store's type is the type.
3. Shape B is not a ceremony; it is a GitHub event with ceremonial framing, backed
   by the Upstash spiral that jgwill/Miadi#508 retires. It becomes *events inside*
   a ceremony, related by id, not a second ceremony type.
4. Shape C carries what A lacks (an identified person, movements with timestamps,
   consent to share). It stays a *session of* a ceremony, related by id, and is
   the shape the `portal-path` work will grow toward once jgwill/Miadi#318's
   authentication exists.

**Id grammar (measured, not decided here):** the wheel's HTTP `POST /api/ceremonies`
mints `crypto.randomUUID()`; the MW MCP mints `ceremony:<ms>:<rand>`. Both live
in the store today. gmtermux accepts only the UUID form (`assertCeremonyId`,
`store.js`). Miadi therefore passes no id and lets the store mint. Unifying the
two grammars is upstream work, filed with the `data-store` duplicate.

**Upstream revision to file in jgwill/medicine-wheel:** retire the duplicate
`CeremonyLog` in `src/data-store/src/store.ts:35` in favour of ontology-core's;
one id grammar for the MCP and the HTTP door; an `episode_path` field (or a typed
`research_context`) so the episode binding stops living inside a JSON string.

## Path

1. ontology-core already publishes the type (0.13.0, consumed by Miadi since
   jgwill/Miadi `6b951da9`); the `data-store` duplicate is retired upstream.
2. Miadi deletes `types/ceremony.ts`'s ceremony definition and imports the
   owner's; the GitHub-event surfaces adopt the *event inside* mapping.
3. The STPB session shape is registered as a related kind, or absorbed, per the
   `portal-path` decision.
4. `participants` gains an identity form once jgwill/Miadi#318's authentication
   exists; until then it stays `string[]`.

## Grounding

Wilson (2008), *Research Is Ceremony*, via
`foundations/ritual-design-indigenous-research-paradigms/field.md` (stub,
handle with care). The type records *that* ceremony occurred; how one is
conducted stays in protocol and in the people conducting it, not in a field.
