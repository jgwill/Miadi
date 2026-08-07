# Draft comment — jgwill/medicine-wheel#116

**Status:** draft, unsent. A human sends it.
**Target:** https://github.com/jgwill/medicine-wheel/issues/116
**Verified against:** `jgwill/medicine-wheel` `main` @ `d7ce7fd` (working tree, 2026-07-28)

---

Verification pass against `main` @ `d7ce7fd` before anyone builds Action Step 1. The
direction holds; three current-reality statements in **Context** have aged, and one
build constraint is not named anywhere in the issue.

### 1. The suite is 25 packages at `0.5.4`, not 20 at `0.5.0`

Root `package.json` declares 26 workspaces — 25 `@medicine-wheel/*` packages all at
`0.5.4`, plus `@medicine-wheel/mcp@4.5.4`. `0.5.4` shipped in `3021b27`
(2026-07-26 02:27 -0400), two days before this issue was filed.

This moves the version targets: Action Step 3 says `0.6.0` and Action Step 5 tags
`ontology-core@0.6.0` — both still read correctly as "the next minor", but from
`0.5.4`, not from `0.5.0`.

### 2. `port` falsifies the grep sentence; the conclusion survives

`systemd|.service|linger|PartOf|tenant` returns **zero hits** across the suite's own
source. Verified — that half of the claim holds exactly.

`port` does not. It appears in `src/data-store/src/connection.ts`:

- `:16-17` — `/** Override port for local Redis (default: 6381) */` / `port?: number;`
- `:58` — `{ socket: { host: string; port: number } }`
- `:87` — `parseInt(process.env.REDIS_PORT || '6381')`

That is a Redis client option, not an infrastructure concept — so the thesis is intact
and only the sentence needs editing: drop `|port` from the grep. Worth being exact
about, because `detectPortConflicts` is the deliverable, and "the word `port` appears
nowhere" is the kind of premise a reviewer will check first.

### 3. `ConsentState` is understated — it is a live name collision, not only a concept split

The issue says "defined twice: 7 states in `consent-lifecycle`, 4 in `ontology-core`."
Both counts are right. What is missing is that **both packages export a symbol with the
same name**, and it is the Zod schema:

| package | 7-state | 4-state |
|---|---|---|
| `consent-lifecycle` | `export type ConsentState` — `src/consent-lifecycle/src/types.ts:15` | — |
| `consent-lifecycle` | `export const ConsentStateSchema` — `src/consent-lifecycle/src/schemas.ts:12` | — |
| `ontology-core` | — | `export const ConsentStateSchema` — `src/ontology-core/src/schemas.ts:41`, re-exported at `src/ontology-core/src/index.ts:128` |
| `ontology-core` | — | inline field union `consent_state?: 'active' \| 'withdrawn' \| 'expired' \| 'pending'` on `OcapFlags` — `src/ontology-core/src/types.ts:93` |

Two refinements follow:

- `ontology-core` exports **no** named `ConsentState` type at all. Its 4 states live only
  as an inline union on one `OcapFlags` field and as the Zod enum. So "pick one
  deliberately" is not symmetric — one side is a public type, the other is a field
  constraint plus a schema.
- `consent-lifecycle` already depends on `@medicine-wheel/ontology-core@^0.5.4`. Any
  consumer importing from both surfaces gets two exports named `ConsentStateSchema`
  that disagree on their enum. That is the concrete failure, and it is what Action
  Step 3 should name.

Since Action Step 2 makes the root-step authorization a `ConsentRecord` with scope
`platform-operations`, `0.2.0` inherits whichever definition wins. Sequencing Action
Step 3 before `0.2.0` — as the issue already says — is right.

### 4. `KINSHIP_EDGE_TYPES` — confirmed

`src/ontology-core/src/kinship.ts:40`. Action Step 5's `part-of` / `ordered-after` /
`binds-port` land in a registry that already carries `symmetry` / `inverse` /
`defaultObligations` per edge, and whose docblock states it is consumed by Cypher
generation. Additive widening, minor not patch — as written.

### 5. `eury-model.ts` — unverifiable from this repo

No file of that name exists anywhere under `/opt/eury`; that path holds only
`foundations/`, `rispecs/`, and `README.md`. Both the Context claim (infrastructure
leaking into `metadata: Record<string, unknown>`) and Action Step 4 (inverted
`DIRECTION_INFO`) rest on it. It is an app file in `jgwill/eury`, and Action Step 4
already scopes it there — noting it so no one tries to confirm it here and concludes
the issue is wrong.

### 6. The constraint the issue does not name: the workspaces array is topological, and it lives in two files

Root `package.json` carries a `"//workspaces"` key stating the law verbatim:

> TOPOLOGICAL ORDER — do not alphabetize. `npm run <script> --workspaces` executes in
> THIS array's order, not in dependency order: a package listed before a package it
> imports builds first and fails TS2307 on any tree without a stale `dist/`. Roots
> first (ontology-core, creative-orientation, session-reader), then their dependents,
> mcp last. A new package goes after everything it imports.

So `src/infra` goes **after** `src/ontology-core` and **before** `mcp`.

`pnpm-workspace.yaml` must be edited too — and it is deliberately **alphabetical**, by
its own header comment ("pnpm resolves build order from the dependency graph... Adding
a package means editing BOTH files"). `4eb3ead` made the two lists match exactly at 26
entries; adding to one and not the other breaks that parity.

One honest qualification on the failure mode. `build:packages` is
`npm run build -w src/ontology-core -w src/creative-orientation && npm run build --workspaces --if-present`
— that prelude builds `ontology-core`'s `dist/` before the array walk begins. An `infra`
that depends *only* on `ontology-core` + `zod`, exactly as Action Step 1 specifies,
would therefore survive a mis-ordered entry through `build:packages` and
`prepublishOnly`. The TS2307 becomes real when either happens: `infra` gains a second
in-suite dependency (`ceremony-protocol`, `consent-lifecycle` for `0.2.0`), or
`npm run build --workspaces` is invoked directly without the prelude. Follow the law
rather than the prelude — the exemption is accidental and expires at `0.2.0`.

Also mechanical: `release.yml:136` asserts the pack count as
`require("./package.json").workspaces.length + 1`. It derives from the manifest, so it
self-adjusts — the gate will simply expect 27 tarballs.

---

### Not verified

`chart_1785282789813` — cited in the triage as the master chart linked to this issue
(due 2026-08-05, five action steps). The id resolves in no store reachable from here:
not on the chronicle medicine wheel at `127.0.0.1:8040`, not in
`/a/src/Miadi-18/.mw/store/charts.jsonl`, not in Miadi memory. It appears only as a
string in the triage text. Whoever holds that chart should confirm it persisted.

---

## Sending

```bash
gh issue comment 116 --repo jgwill/medicine-wheel --body-file \
  /a/src/Miadi-18/.stc/drafts/medicine-wheel-116.md
```

⚠️ That command posts the whole file including this header and the *Not verified*
section. Trim to the body between the `---` rules first, or paste it in the web UI.
