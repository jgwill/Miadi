# Lane Refresh Summary

Updated: 2026-05-18T20:02:00-04:00
Branch: `feat/miadi-agent-runtime-250`

## What was advanced

### 1. v0 starter packet was written
- `./.hermes/artifacts/miadi-agent-runtime-250/v0-claude-starter-packet.md`
- Encodes the settled boundary answers:
  - aspiration register separated from chronicle
  - `trace_id` cross-linking
  - PDE preserved as first-class lineage family
  - inbox authority starts append-and-adjudicate only
  - responsibility split across Kherix / MiaClaw / AvaClaw / Guillaume

### 2. Three MiaClaw lanes were refreshed
Packets sent:
- `./.hermes/artifacts/miadi-agent-runtime-250/packets/governance-router.txt`
- `./.hermes/artifacts/miadi-agent-runtime-250/packets/chronicle-pde-provenance.txt`
- `./.hermes/artifacts/miadi-agent-runtime-250/packets/smcraft-modeling-surface.txt`

Follow-on durable drafts created locally:
- `./.hermes/artifacts/miadi-agent-runtime-250/issues/miadi-agent-phase-1-consultation-read-model.md`
- `./.hermes/artifacts/miadi-agent-runtime-250/issues/chronicle-aspiration-pde-lineage.md`
- `./.hermes/artifacts/miadi-agent-runtime-250/issues/consultation-peek-read-model.md`
- `./.hermes/artifacts/miadi-agent-runtime-250/smdf-handoff-v1.md`

Compact returns:
- governance router: refresh succeeded; branch hint pointed to `feat/miadi-agent-runtime-250-gaia-project-governance`
- chronicle / PDE / provenance: convergence memo and ID-shape framing returned
- smcraft modeling surface: visible-surface wedge and state progression returned

### 3. Remote branch hint was checked locally
Verified remote branch exists:
- `origin/feat/miadi-agent-runtime-250-gaia-project-governance`

Relevant remote-only file:
- `rispecs/miadi-code/miadi-agent/orchestration-proposals/260509-github-projects-structural-runtime-memory.md`

### 4. A visible local surface now exists
Implemented route:
- `/consultation-peek`

Changed files:
- `app/consultation-peek/page.tsx`
- `lib/consultation-peek.ts`
- `lib/consultation-peek-fixture.ts`
- `lib/consultation-peek.test.ts`

What the route shows:
- three lane cards
- current lifecycle state per lane
- next transition per lane
- `trace_id`
- issue anchors
- linked artifact paths
- detailed timeline cards below

## Verification

### Test-first cycle
1. Wrote failing test for `lib/consultation-peek.ts`
2. Verified fail with:
   - `npx tsx --test lib/consultation-peek.test.ts`
3. Implemented helper + fixture + route
4. Re-ran verification:
   - `npx tsx --test lib/consultation-peek.test.ts` ✅
   - `npx tsc --noEmit -p .hermes/artifacts/miadi-agent-runtime-250/tsconfig.consultation-peek.json` ✅

### Visual check
- Route served successfully over local Next dev server.
- Screenshot captured at:
  - `/home/mia/.hermes/cache/screenshots/browser_screenshot_8f17205ae5da4b8dbafb3766fadf3d39.png`

## Notes

- Codex CLI delegation was attempted first, but local auth failed (`invalid_grant`).
- Rather than stall the lane, the visible wedge was implemented directly in-repo.

## Next fold step

Fold accepted outcomes into canonical docs without collapsing PDE or overextending inbox authority:
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/STATUS.md`
- `rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md`
- `rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md`
- `rispecs/miadi-code/miadi-agent/contracts/03-responsibility-table.spec.md`
