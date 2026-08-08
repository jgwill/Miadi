# RISE Spec: Doctor — the Debt Ledger for the Three-Identity Weave

Kin specs:
- `rispecs/medicine-wheel-registration.spec.md` — the registration `doctor` audits
- `medicine-wheel:rispecs/inquiry-weave-registration.spec.md` — the storage side

Status: **implemented** — `doctor` reads everything and changes nothing.

## Reverse Engineering (current reality)

- A weave can look whole on disk and be hollow in every way that matters: the
  artefact a vessel that never grew, its files never committed, commits never
  pushed, the sync stale, no issue anchored, the wheel never told. Each of these
  was being discovered one at a time, by hand, usually late.
- Measured 2026-08-08 on ep311: the episode-side inquiry copies carried files the
  vessels lacked (`resolution-the-factory-draws-itself.md`,
  `services-inventory-findings.md`) — humans wrote into the synced mirror,
  inverting the artefact→episode direction; a naive future sync could clobber them.
- Freshness classification already exists (`classifyFreshness`, sync.ts) and the
  wheel already answers `GET /api/inquiry-weaves` with per-record ids. Per-record
  GETs have been measured lying for edges (lineage-edge.ts), so the listing is the
  only trusted read.

## Intent

Every debt a weave carries becomes visible in one look. The ledger attests, it
never repairs: repair is human work, chosen per debt, and the command that names
the debts must be safe to run anywhere, any time, against anything.

## Specifications (desired state)

- `inquiry-weave doctor (--episode <ref> | --all) [--json]` — read-only: no POST,
  no write, ever.
- Per weave (episode `inquiry/weave.yaml` entry), the debts:
  `artefact-missing`, `vessel-only` (birth state `AGENTS.md`/`.weave.yaml` never
  grown; `.hch/` ignored as issue-tooling payload), `artefact-untracked`
  (`git ls-files` empty for the path, repo found via `rev-parse --show-toplevel`),
  `artefact-dirty` (`status --porcelain`, `.hch/` excluded), `artefact-unpushed`
  (`rev-list --count @{upstream}..HEAD -- <path>` > 0; no upstream → note, not
  debt), `episode-ahead` (episode copy holds files the vessel lacks, names only,
  `.hch/` ignored, filenames in the detail), `no-issue-anchor` (the consequence
  stated: cannot be voiced back, an issue-keyed surface cannot address it),
  `never-synced` / `sync-stale` (mapped from `classifyFreshness` — reused, never
  reimplemented), `unregistered` (wheel listing has no record for
  `inquiry-weave:<episode.path>:<artefact>`).
- A wheel that cannot be consulted degrades that check alone to `could-not-look`
  with the reason — the run never fails for it.
- Exit codes: `0` no debts; `1` debts found (`could-not-look` counts — a ledger
  that could not see cannot attest clean); `2` the chronicle root itself was
  unreadable, nothing was examined.
- Human voice: one block per weave, lowercase debt slugs, `debt: <kind> — <detail>`;
  a weave with no debts prints one `clean` line. `--json` emits
  `{weaves:[{id, episode, artefact, debts:[{kind, detail}]}]}` plus context fields
  (`chronicleRoot`, `mwUrl`, `wheelConsulted`, per-weave `notes`, `warnings`).
- Structural tension held: current reality = debts scattered and found late, one
  at a time; desired state = the whole ledger visible in one read-only look.
  `doctor` is the action step that resolves this tension — and hands the repairs
  to their owners.

## Exportation (implementation-ready notes)

- Implemented as `src/doctor.ts` with injectable seams: `GitRunner` for the
  subprocess reads, `fetchImpl` for the wheel listing — house test pattern.
- `commandDoctor` in `cli.ts`; enumeration for `--all` filters the chronicle root
  to directories carrying `inquiry/weave.yaml`.
- Tests pin: vessel-only detection (`.hch/` ignored), no-issue-anchor consequence
  wording, the `--json` shape, artefact-missing, episode-ahead, bad-root exit 2,
  and the exactly-one-of flag contract.

---
🌸: A ledger, not a scold — doctor walks the weave with a lantern and names what
each relation still owes its kin, so nothing quietly becomes a loss before someone
had the chance to keep it.
