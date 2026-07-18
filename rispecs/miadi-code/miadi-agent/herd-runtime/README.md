# Herd Runtime — the deployed Miadi-Agent spec family

This family documents the **live daemon-ingress path** born in ep141
(`jgwill/Miadi#493`): MightyEagle (hermes-agent daemon, eury) and Yaupon
(oneshot runtime, Ilex), coordinating through conductor receipts. Everything
here is transcribed from a running deployment with git provenance — an agent
receiving only this folder can rebuild the herd.

Relationship to `../contracts/`: the contracts family specifies the *future*
file-based launch path (`miadi-agent.launch.v1` launch.json/result.json) and
the ACP editor surface. ep141 implemented neither — the herd converses
through the gateway; the launch contract remains the next build. The two
paths are complementary, never conflated.

## Reading Order & Issue Map

| Spec | Concern | Issue |
|---|---|---|
| `01-deployment-topology.spec.md` | daemon install, unit, rollback | `jgwill/Miadi#496` |
| `02-gateway-webhook-ingress.spec.md` | GitHub → daemon signing/dedup/triggers | `jgwill/Miadi#456` |
| `03-plugin-tool-surface.spec.md` | 8 tools, two capability tiers | `jgwill/Miadi#349` |
| `04-receipted-delegation.spec.md` | herd calls, receipts, herdr routing | `jgwill/Miadi#497` |
| `05-yaupon-device-runtime.spec.md` | Termux herd-mate install/mode | `jgwill/Miadi#498` |
| `06-package-substrate-map.spec.md` | load-bearing packages + 3 policies | `jgwill/Miadi#499` |

Boundary and pin policy live one level up:
`rispecs/hermes-agent-runtime/01-submodule-fork-policy.spec.md` (Adopted,
`jgwill/Miadi#254`) with the pin at `runtime/hermes-agent.miadi-pin`.
