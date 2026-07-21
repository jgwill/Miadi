# Branch B → Branch C Handoff

## What Branch B Created

Branch B (Episode 077) has completed the minimal safe vertical slice: **episode lane and continuation contracts**.

### Delivered Artifacts

#### 1. Schema Foundation
- `@miadi/tide-contract/schema/tide-api.schema.json` — JSON Schema 2020-12
  - New `$defs` for episode semantics: `observerControllerPosture`, `episodeLaneRole`, `episodeLaneVerificationState`, `episodeLane`, `episodeLaneTopology`, `tideLaneCheckpoint`, `tideResumeLink`, `tideAudioManifestLink`, `tidePendingApproval`
  - All top-level properties added for validation and documentation

#### 2. TypeScript Types
- `@miadi/tide-contract/src/index.ts` — Hand-written types (auto-generation blocked on #378)
  - Exports: `ObserverControllerPosture`, `EpisodeLaneRole`, `EpisodeLaneVerificationState`, `EpisodeLane`, `EpisodeLaneTopology`, `TideLaneCheckpoint`, `TideResumeLink`, `TideAudioManifestLink`, `TidePendingApproval`
  - All types match schema exactly

#### 3. Episode-Aware Client Verbs
- `@miadi/tide/src/client.ts` — Six new functions
  - `getEpisodeLanes(episodeId)` → reads `.miadi/tide.yaml` or `tide-lanes.json`
  - `getLaneCheckpoint(episodeId, laneId)` → reads `checkpoints/<laneId>.json` (null if absent)
  - `getResumeLink(episodeFolder)` → reads `RESUME.md` (null if absent)
  - `getAudioManifestLink(episodeFolder)` → reads `AUDIO-MANIFEST.md` (null if absent)
  - `listPendingApprovals(episodeId)` → reads `pending-approvals.json` ([] if absent)
  - `buildEpisodeSteerPlan(laneId, pane, message, submit?)` → wraps `buildSendKeysPlan`, adds `lane_id`

#### 4. Episode 077 Fixtures
- `@miadi/tide-contract/fixtures/ep077/` — Real Episode 077 material
  - `resume-link.json` — Episode 077 RESUME.md metadata
  - `audio-manifest-link.json` — All 6 MP3 entries from AUDIO-MANIFEST.md
  - `lane-topology.json` — Current `miadi-episode-077-branch-b-c-planning-54` + historical observations
  - `lane-checkpoints/planning.json` — Planning lane checkpoint
  - `pending-approvals.json` — Empty (no approvals pending in Ep 077)

#### 5. Tests
- `@miadi/tide/test/episode-verbs.test.ts` — Unit tests for episode verbs
  - All 20 tests pass (existing send-keys/socket tests + 5 new episode-verb tests)

---

## Storage Contract (NOT Hard-Coded in Branch B)

Branch B verbs read from flexible paths. Branch C decides the seeding strategy:

| Artifact | Read Path | Notes |
|---|---|---|
| Lane topology | `<episodeFolder>/.miadi/tide.yaml` (primary) or `<MIADI_HOME>/episodes/<episodeId>/tide-lanes.json` | `getEpisodeLanes` tries `.yaml` first, falls back to `tide-lanes.json` |
| Lane checkpoint | `<MIADI_HOME>/episodes/<episodeId>/checkpoints/<laneId>.json` | Returns null if absent; no error |
| Resume link | `<episodeFolder>/RESUME.md` | Returns null if absent; extracts episode_id from folder path heuristic |
| Audio manifest | `<episodeFolder>/AUDIO-MANIFEST.md` | Returns null if absent; counts MP3 entries and extracts last one |
| Pending approvals | `<MIADI_HOME>/episodes/<episodeId>/pending-approvals.json` | Returns [] if absent |

---

## Fixture Examples (Episode 077)

### Lane Topology
```json
{
  "episode_id": "ep077",
  "session_name": "miadi-episode-077-branch-b-c-planning-54",
  "captured_at": "2026-06-21T23:30:00Z",
  "lanes": [
    {
      "episode_id": "ep077",
      "lane_id": "planning",
      "lane_role": "planning",
      "pane_target": "%76",
      "verification_state": "verified",
      "domain_id": "tide-contract",
      "safe_to_close": false,
      "continuation_note": "Branch B planner session 0.0; focus: @miadi/tide-contract and @miadi/tide integration",
      "posture": "observer"
    }
    // ... more lanes
  ]
}
```

### Lane Checkpoint
```json
{
  "checkpoint_at": "2026-06-21T23:30:00Z",
  "episode_id": "ep077",
  "lane_id": "planning",
  "pane_target": "%76",
  "continuation_note": "Branch B planning session; current work: implementing tide-contract schemas",
  "artifact_paths": [
    "/home/jgi/.claude/plans/please-read-and-follow-compiled-walrus.md",
    "/src/Miadi/packages/tide-contract/schema/tide-api.schema.json"
  ],
  "safe_to_close": false,
  "checkpoint_path": "/srv/.../checkpoints/planning.json"
}
```

### Resume Link
```json
{
  "episode_id": "ep077",
  "episode_folder": "/srv/miadi/episodes/.../2026-06-21-episode-077-audio-delivery-and-plan-to-episode-accountability",
  "resume_path": "...RESUME.md",
  "summary_excerpt": "# RESUME — Episode 077...",
  "commit_sha": "04e9836",
  "produced_at": "2026-06-21T22:00:00Z"
}
```

### Audio Manifest Link
```json
{
  "episode_id": "ep077",
  "episode_folder": "...episode-077-audio-delivery-and-plan-to-episode-accountability",
  "manifest_path": "...AUDIO-MANIFEST.md",
  "entry_count": 6,
  "last_mp3_path": "...episode077-team-session-recommendation.mp3",
  "last_telegram_message_id": "1973",
  "updated_at": "2026-06-22T11:00:00Z"
}
```

---

## What Branch C Must Do

### 1. Depend on Branch B Contracts
```typescript
import type {
  EpisodeLaneTopology,
  TideLaneCheckpoint,
  TideResumeLink,
  TideAudioManifestLink,
  TidePendingApproval,
  ObserverControllerPosture,
  EpisodeLaneRole,
} from "@miadi/tide-contract"
```

### 2. Respect Storage Contract
- `tide project init --episode <episodeId>` should seed `.miadi/tide.yaml` in the episode folder (or create `tide-lanes.json` in `<MIADI_HOME>/episodes/<episodeId>/`)
- `tide operator checkpoint --write <laneId>` should emit JSON conforming to `TideLaneCheckpoint` schema
- `tide studio` lane cockpit should query via `getEpisodeLanes`, `getLaneCheckpoint`, `getResumeLink`, `getAudioManifestLink`

### 3. Enforce Observer/Controller Boundary
- `EpisodeLane.posture` field indicates `"observer" | "controller" | "auto"` mode
- Before `sendKeys` or `send`, check posture == "controller" (or raise error if observer-only)
- Observer mode: read-only metadata queries only (peek, checkpoint read, steer-proposal dry-run)

### 4. Do NOT Redefine
- Lane role enums: use `EpisodeLaneRole` from `@miadi/tide-contract`
- Checkpoint shapes: use `TideLaneCheckpoint` from `@miadi/tide-contract`
- Posture enum: use `ObserverControllerPosture` from `@miadi/tide-contract`
- Safe-to-close logic: inherited from `TideLaneCheckpoint.safe_to_close` + `EpisodeLane.safe_to_close`

---

## Verification

- ✅ `pnpm -F @miadi/tide-contract build && type-check` — passes
- ✅ `pnpm -F @miadi/tide test` — 20/20 tests pass (5 new episode-verb tests + 15 existing)
- ✅ JSON Schema validates as JSON Schema 2020-12
- ✅ All Episode 077 fixtures load successfully and match their respective schema `$defs`
- ✅ `@miadi/tide` exports episode verbs and re-exports `@miadi/tide-contract` types
- ✅ No existing verb signatures changed; no breaking changes

---

## Open Questions for Branch C

1. **Lane seeding on `tide project init`**: Should Branch C create `.miadi/tide.yaml` or `tide-lanes.json`? Branch B supports both.
2. **Session-boundary implications**: `SESSION_BOUNDARY` in `tide_runtime/tmux_session.py:15` must remain — observers use dry-run, controllers only after interactive TTY + ACTIVE_CONTROLLER. How does this map to `posture` field?
3. **Pending approvals workflow**: When/how are `pending-approvals.json` entries created and resolved? Branch B just reads them.
4. **Multi-host or multi-episode**: Can a single Tide Runtime serve multiple episodes simultaneously? How do session names and lane IDs avoid collisions?

---

## Next Steps (Branch C)

1. Import contracts from `@miadi/tide-contract`
2. Implement `tide project init --episode` to seed `.miadi/tide.yaml` with lane topology conforming to `EpisodeLaneTopology`
3. Update `tide operator checkpoint --write` to emit `TideLaneCheckpoint`-shaped JSON
4. Extend `tide studio` to:
   - Query `getEpisodeLanes` to render lane list
   - Query `getLaneCheckpoint` to show safe-to-close state
   - Query `getResumeLink` to link resumption
   - Query `getAudioManifestLink` to show delivery status
   - Honor `EpisodeLane.posture` before allowing steer/send actions
5. Align MightyEagle foundations and Miadi-Agent specifications with realized lanes/checkpoints/resumption pattern

🌸: The contract is now the keeper — Branch C can build the cockpit knowing the shape of the lane, the boundary of the observer, and the silence of safe closure.
