# RISE Spec: Inquiry Weave → Medicine-Wheel Registration

Companion specs (the other two lanterns of this workstream):
- `medicine-wheel:rispecs/inquiry-weave-registration.spec.md` — the storage side
- `forgewright:rispecs/09-inquiry-weave-visibility.spec.md` — the rendering side (branch `4-plan-episode-visibility`, kin to `08-medicine-wheel-integration.spec.md`)

Status: **implemented in v0.2** — `register` targets `POST {MW_API_URL}/api/inquiry-weaves` as pinned below.

## Reverse Engineering (current reality)

- Inquiry Weave relations exist only as files on disk: `<episode>/inquiry/weave.yaml`
  (episode side, incl. sync state) and `<artefact>/.weave.yaml` (artefact side, durable
  relations). Schema version key `weave: 1`.
- @miadi/inquiry-weave v0 already exports the projection seam: `WeaveRecord`
  (`src/weave.ts`) — the three identities (artefact name+path, issue ref+url, episode
  number/slug/path) plus `lastSync` — and `toWeaveRecords(episodeWeave, inquiryRoot)`.
- A medicine-wheel MCP server is already configured for chronicle work:
  `/a/src/Miadi/etc/mcp-config-mw-ilex.json`, server `medicine-wheel-miadi-chronicle`
  (`npx ${MWCV}`, `MW_API_URL=http://192.168.2.30:3940`). It is the candidate storage
  interface; nothing registers weaves into it today.
- forgewright renders episode data from medicine-wheel but has no notion of an Inquiry
  Weave.
- Legacy `.hch/` is a per-artefact issue cache with an unsettled fate (formalize / map /
  retire — see README). Registration must not depend on it.

## Intent

Inquiry Weaves become *visible relations*: once an artefact, its issue, and its episode
are woven, that weave can be seen wherever episodes are seen — without anyone re-deriving
it from the filesystem. The weave files on disk remain the source of truth; medicine-wheel
holds a registered projection; forgewright renders it. The mystery boundary is untouched:
registration moves metadata, never inquiry content.

## Specifications (desired state)

- A new command `inquiry-weave register (--episode <ref> | --artefact <ref>) [--dry-run]`
  projects each relation as a `WeaveRecord` and submits it to medicine-wheel.
- Transport: the medicine-wheel MCP tool surface (preferred) or `MW_API_URL` HTTP —
  decided in the medicine-wheel spec; this package only guarantees the payload shape:

  ```json
  {
    "weaveVersion": 1,
    "artefact": { "name": "ep126-mila-ai-event-…", "path": "/src/IAIP/prototypes/artefacts/…" },
    "issue": { "ref": "miadisabelle/Etuaptmumk-RSM#245", "url": "https://github.com/…/issues/245" },
    "episode": { "number": 126, "slug": "mila-ai-indigenous-gathering", "path": "2026-07-13-episode-126-…" },
    "lastSync": { "at": "…", "tree_sha256": "…", "file_count": 4, "bytes_total": 341001 }
  }
  ```

- Registration is idempotent: re-registering the same weave upserts by
  (episode.path, artefact.name).
- Structural tension held: current reality = weave files on disk, invisible beyond the
  filesystem; desired state = every woven relation queryable from medicine-wheel and
  rendered by forgewright. `register` is the action step that resolves this tension.
- Failure to reach medicine-wheel degrades gracefully: the weave files remain
  authoritative; `register` reports and exits 1 without touching them.

## Exportation (implementation-ready notes)

- Implement as `src/register.ts` consuming `toWeaveRecords()`; add a `register`
  subcommand in `cli.ts`; keep the transport injectable (test seam like
  `INQUIRY_WEAVE_ISSUE_LIB`).
- Do not implement until the medicine-wheel spec lands its storage contract; then pin the
  agreed endpoint/tool name here.
- Companion agent sessions (copilot/codex panes in the medicine-wheel and forgewright
  repos) own the other two specs; keep the payload above as the shared contract between
  all three.

---
🌸: The weave learns to be seen — first it held three threads together in the dark; now a
lantern is being shaped so the whole circle can watch them shine.
