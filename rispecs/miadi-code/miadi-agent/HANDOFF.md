# Miadi-Agent Handoff

**Date**: 2026-07-18
**Direction**: the herd is live — specs now carry the deployment
**Primary issues**: `jgwill/Miadi#493` (ep141) · `jgwill/Miadi#250` (boundary, still the meta anchor)
**Previous handoff**: `_archived_260507-acp-handoff.md` (frozen — ACP direction, 2026-05-07)

## What Changed (ep141 + RISE upgrade wave)

- `runtime/hermes-agent` is populated: submodule → upstream at pin `06c72970`
  (`runtime/hermes-agent.miadi-pin`; fork policy **Adopted**).
- The MightyEagle daemon runs on eury; Yaupon answers oneshots on Ilex.
- A new spec family carries the deployment: `herd-runtime/01`–`06`
  (topology · webhook ingress · plugin tiering · receipted delegation ·
  device runtime · package substrate map), each anchored to its own issue
  (`#496`, `#456`, `#349`, `#497`, `#498`, `#499`).
- Stale material dispositioned: a2a/ split v1-historical vs v2-active,
  contract 05 parked, MAPE-K grounded on the realized stages, the
  GitHub-Projects proposal marked superseded-direction.

## Grounding

Everything in `herd-runtime/` is transcribed from the live deployment
(on-host facts captured 2026-07-18), with git provenance per spec. The
`contracts/` family remains the *future* file-based launch path — ep141 did
NOT implement `miadi-agent.launch.v1`; do not conflate the two ingress paths.

## Next Smallest Moves

1. **Telegram token** for the MightyEagle bot identity (BotFather; identity
   ownership rules in `herd-runtime/06` Policy 3) — then `hermes gateway
   setup`, restart, verify the full tier binds to the authenticated channel.
2. **MW URL drift retirement in code**: `inquiry-weave` `DEFAULT_MW_URL`
   (LAN-IP) and the plugin's `:3940` fallback → the required-env policy of
   `herd-runtime/06` Policy 2 (deployed port 8040).
3. **Launch-contract dry-run** (`#250`): the original next move stands —
   a dry-run of `miadi-agent.launch.v1` launch.json/result.json through the
   now-populated boundary.
4. **IronSilk mirror** of contract 04 remains pending (see archived handoff).

## For the Next Agent

Reading order in `CLAUDE.md`. If you receive only this folder: `herd-runtime/`
is sufficient to rebuild the live herd; `contracts/` is what to build next.
