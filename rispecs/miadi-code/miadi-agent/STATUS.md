# Miadi-Agent Runtime STATUS

**Version**: 1.0  
**Status**: 📝 Specified

---

## Summary

Miadi-Agent is the forked Hermes-agent runtime boundary intended to live under the Miadi service ecosystem as `./runtime/hermes-agent`.

## What is defined

- Purpose: agentic runtime for the Miadi service boundary
- Baseline: capability parity with Miadi-Code
- Shape: thin adapter + replaceable runtime boundary
- Relationship: successor to the older “intelligent agent” idea
- A2A runtime interpretation: specified under `./a2a/` as historical/reference contract material pending runtime revalidation
- Phase-1 contracts: specified under `./contracts/`
- ACP-backed editor surface: specified as the first operator-facing session surface for Mighty Eagle / IronSilk in `./contracts/04-acp-session-preset-contract.spec.md`
- phase-1 continuity guardrail: chronicle records what happened while the aspiration register remains a separate durable artifact cross-linked by `trace_id`
- phase-1 lineage guardrail: PDE remains first-class as a typed family inside chronicle lineage
- phase-1 inbox authority guardrail: orchestration starts append-and-adjudicate only, with low-risk whitelisted transitions such as `receipt`, `ack`, `route`, and `needs-review`
- visible consultation/peek surface: first local read-model wedge proved at `/consultation-peek` without making the surface authority-bearing

## What became real in ep141 (jgwill/Miadi#493, 2026-07-18)

Commit provenance: `92ddab25` (plugin v1 + tiering) · `6a75f74f` (webhook
bridge) · `44817707` (submodule + pin + fork-policy Adopted) · `25e83dfc`
(receipted ilex caller) · `658b8f7e` (`miadi_ilex_task`) · `f780ee41`
(Ilex MW port 8040). Deployment specs: `./herd-runtime/01`–`06` (issues
`#496/#456/#349/#497/#498/#499`). Open gates carried: Telegram BotFather
token for the MightyEagle identity (`herd-runtime/06` Policy 3) · Miadi app
on 3335 (down through ep141; plugin degrades gracefully) · Yaupon literal
smoke reply pending a provider usage window.

- checkout wiring: `runtime/hermes-agent` submodule → upstream
  `NousResearch/hermes-agent` pinned at `06c72970` (`runtime/hermes-agent.miadi-pin`,
  fork policy Adopted in `../../hermes-agent-runtime/01-submodule-fork-policy.spec.md`)
- service launcher: `hermes-gateway.service` systemd user unit on eury
  (mia), `Restart=always`, linger enabled; rollback via
  `scripts/mightyeagle_rollback.sh`
- first live adapter surface: `runtime/hermes-plugins/miadi` plugin
  (two-tier toolsets) + `.github-hooks/handlers/mightyeagle_dispatch.sh`
  (HMAC-V2 webhook route, delivery dedup, detached oneshot fallback)
- herd deployment: MightyEagle daemon (eury, Telegram identity pending
  token) and Yaupon (Ilex/Termux, oneshot-first) on the same pin

## What is not yet built

- real runtime launcher through the accepted launch contract
  (`miadi-agent.launch.v1` file-based launch.json/result.json)
- delegation orchestration
- ACP-backed Miadi operator extension/preset wiring
- dry-run ACP preset loader and `editor-session.json` writer
- parity validation against Miadi-Code

## What is now being specified for phase 1

- launch contract draft: `./contracts/01-launch-contract.spec.md`
- orchestration contract draft: `./contracts/02-orchestration-contract.spec.md`
- responsibility split draft: `./contracts/03-responsibility-table.spec.md`

## Next step

Fold the accepted phase-1 guardrails into the launch/orchestration/responsibility contract bundle, then implement a dry-run ACP preset loader that resolves the Mighty Eagle workspace root, writes Miadi editor-session metadata, injects issue/spec anchors, preserves chronicle/aspiration separation through `trace_id`, and keeps the existing `hermes acp` JSON-RPC flow unchanged.
