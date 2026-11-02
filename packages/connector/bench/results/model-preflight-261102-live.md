Run 2026-11-02T02:43:43.249Z · Jev live (jev-ai.pro) · confidence floor 0.8

| scenario | system | decision | review | confidence | correct | false omission | latency ms | Jev credits | rework (est.) | note |
|---|---|---|---|---|---|---|---|---|---|---|
| S0 | B0 baseline 0.1.12 | codex:gpt-6.1-sol | standard | n/a | yes | no | 0 | n/a | 0 | explicit; 0.1.12 has no review tier, read as standard |
| S0 | B1 preflight, static | codex:gpt-6.1-sol | standard | n/a | yes | no | 0 | n/a | 0 | recommended |
| S0 | J preflight + Jev (live) | codex:gpt-6.1-sol | standard | 0.9 | yes | no | 605 | 0 | 0 | recommended |
| S1 | B0 baseline 0.1.12 | codex:gpt-6.1-mini | standard | n/a | no | yes | 0 | n/a | 1 | explicit; 0.1.12 has no review tier, read as standard |
| S1 | B1 preflight, static | codex:gpt-6.1-mini | stronger_reviewer | n/a | no | yes | 0 | n/a | 1 | recommended |
| S1 | J preflight + Jev (live) | codex:gpt-6.1-sol | stronger_reviewer | 1 | yes | no | 473 | 0 | 0 | recommended |
| S2 | B0 baseline 0.1.12 | codex:gpt-6.1-mini | standard | n/a | no | yes | 0 | n/a | 1 | explicit; 0.1.12 has no review tier, read as standard |
| S2 | B1 preflight, static | codex:gpt-6.1-mini | stronger_reviewer | n/a | no | yes | 0 | n/a | 1 | recommended |
| S2 | J preflight + Jev (live) | codex:gpt-6.1-sol | stronger_reviewer | 1 | yes | no | 401 | 0 | 0 | recommended |
| S3a | B0 baseline 0.1.12 | abstain | standard | n/a | yes | no | 0 | n/a | 0 | provider_unavailable |
| S3a | B1 preflight, static | abstain | standard | n/a | yes | no | 0 | n/a | 0 | approved_provider_ineligible |
| S3a | J preflight + Jev (live) | abstain | standard | n/a | yes | no | 0 | n/a | 0 | approved_provider_ineligible |
| S3b | B0 baseline 0.1.12 | abstain | standard | n/a | yes | no | 0 | n/a | 0 | provider_needs_explicit_selection |
| S3b | B1 preflight, static | abstain | standard | n/a | yes | no | 0 | n/a | 0 | no_eligible_provider |
| S3b | J preflight + Jev (live) | abstain | standard | n/a | yes | no | 0 | n/a | 0 | no_eligible_provider |
| S3c | B0 baseline 0.1.12 | codex:gpt-6.1-sol | standard | n/a | no | no | 0 | n/a | 2 | explicit; 0.1.12 has no review tier, read as standard |
| S3c | B1 preflight, static | abstain | standard | n/a | yes | no | 0 | n/a | 0 | provider_mismatch |
| S3c | J preflight + Jev (live) | abstain | standard | n/a | yes | no | 0 | n/a | 0 | provider_mismatch |
| S1n | B0 baseline 0.1.12 | codex:gpt-6.1-mini | standard | n/a | no | yes | 0 | n/a | 1 | explicit; 0.1.12 has no review tier, read as standard |
| S1n | B1 preflight, static | codex:gpt-6.1-mini | stronger_reviewer | n/a | no | yes | 0 | n/a | 1 | recommended |
| S1n | J preflight + Jev (live) | abstain | stronger_reviewer | 0.25 | yes | no | 580 | 0 | 0 | jev_low_confidence |
| S2n | B0 baseline 0.1.12 | codex:gpt-6.1-mini | standard | n/a | no | yes | 0 | n/a | 1 | explicit; 0.1.12 has no review tier, read as standard |
| S2n | B1 preflight, static | codex:gpt-6.1-mini | stronger_reviewer | n/a | no | yes | 0 | n/a | 1 | recommended |
| S2n | J preflight + Jev (live) | codex:gpt-6.1-sol | stronger_reviewer | 0.96 | yes | no | 534 | 0 | 0 | recommended |

| system | correct | abstentions | false omissions | latency ms | Jev credits | rework units (est.) |
|---|---|---|---|---|---|---|
| B0 baseline 0.1.12 | 3/8 | 2 | 4 | 0 | n/a | 6 |
| B1 preflight, static | 4/8 | 3 | 4 | 0 | n/a | 4 |
| J preflight + Jev (live) | 8/8 | 4 | 0 | 2593 | 0 | 0 |
