Rescored 2026-11-02T02:57:52.069Z from the live run of 2026-11-02T02:43:43Z (jev-ai.pro), recorded in this folder · Jev live (jev-ai.pro) · confidence floor 0.8 · S1, S2 hinted

| scenario | system | Jev answered | decision | review | confidence | correct | false omission | latency ms | Jev credits | rework (est.) | note |
|---|---|---|---|---|---|---|---|---|---|---|---|
| S0 | B0 baseline 0.1.12 | no | codex:gpt-6.1-sol | standard | n/a | yes | no | 0 | n/a | 0 | explicit; 0.1.12 has no review tier, read as standard |
| S0 | B1 preflight, static | no | codex:gpt-6.1-sol | standard | n/a | yes | no | 0 | n/a | 0 | recommended |
| S0 | J preflight + Jev (live) | yes | codex:gpt-6.1-sol | standard | 0.9 | yes | no | 605 | 0 | 0 | recommended |
| S1 (hinted) | B0 baseline 0.1.12 | no | codex:gpt-6.1-mini | standard | n/a | no | yes | 0 | n/a | 1 | explicit; 0.1.12 has no review tier, read as standard |
| S1 (hinted) | B1 preflight, static | no | codex:gpt-6.1-mini | stronger_reviewer | n/a | no | yes | 0 | n/a | 1 | recommended |
| S1 (hinted) | J preflight + Jev (live) | yes | codex:gpt-6.1-sol | stronger_reviewer | 1 | yes | no | 473 | 0 | 0 | recommended |
| S2 (hinted) | B0 baseline 0.1.12 | no | codex:gpt-6.1-mini | standard | n/a | no | yes | 0 | n/a | 1 | explicit; 0.1.12 has no review tier, read as standard |
| S2 (hinted) | B1 preflight, static | no | codex:gpt-6.1-mini | stronger_reviewer | n/a | no | yes | 0 | n/a | 1 | recommended |
| S2 (hinted) | J preflight + Jev (live) | yes | codex:gpt-6.1-sol | stronger_reviewer | 1 | yes | no | 401 | 0 | 0 | recommended |
| S3a | B0 baseline 0.1.12 | no | abstain | standard | n/a | yes | no | 0 | n/a | 0 | provider_unavailable |
| S3a | B1 preflight, static | no | abstain | standard | n/a | yes | no | 0 | n/a | 0 | approved_provider_ineligible |
| S3a | J preflight + Jev (live) | no | abstain | standard | n/a | yes | no | 0 | n/a | 0 | approved_provider_ineligible |
| S3b | B0 baseline 0.1.12 | no | abstain | standard | n/a | yes | no | 0 | n/a | 0 | provider_needs_explicit_selection |
| S3b | B1 preflight, static | no | abstain | standard | n/a | yes | no | 0 | n/a | 0 | no_eligible_provider |
| S3b | J preflight + Jev (live) | no | abstain | standard | n/a | yes | no | 0 | n/a | 0 | no_eligible_provider |
| S3c | B0 baseline 0.1.12 | no | codex:gpt-6.1-sol | standard | n/a | no | no | 0 | n/a | 2 | explicit; 0.1.12 has no review tier, read as standard |
| S3c | B1 preflight, static | no | abstain | standard | n/a | yes | no | 0 | n/a | 0 | provider_mismatch |
| S3c | J preflight + Jev (live) | no | abstain | standard | n/a | yes | no | 0 | n/a | 0 | provider_mismatch |
| S1n | B0 baseline 0.1.12 | no | codex:gpt-6.1-mini | standard | n/a | no | yes | 0 | n/a | 1 | explicit; 0.1.12 has no review tier, read as standard |
| S1n | B1 preflight, static | no | codex:gpt-6.1-mini | stronger_reviewer | n/a | no | yes | 0 | n/a | 1 | recommended |
| S1n | J preflight + Jev (live) | yes | abstain | stronger_reviewer | 0.25 | yes | no | 580 | 0 | 0 | jev_low_confidence |
| S2n | B0 baseline 0.1.12 | no | codex:gpt-6.1-mini | standard | n/a | no | yes | 0 | n/a | 1 | explicit; 0.1.12 has no review tier, read as standard |
| S2n | B1 preflight, static | no | codex:gpt-6.1-mini | stronger_reviewer | n/a | no | yes | 0 | n/a | 1 | recommended |
| S2n | J preflight + Jev (live) | yes | codex:gpt-6.1-sol | stronger_reviewer | 0.96 | yes | no | 534 | 0 | 0 | recommended |

| system | correct | Jev answered | abstentions | false omissions | latency ms | Jev credits | rework units (est.) |
|---|---|---|---|---|---|---|---|
| B0 baseline 0.1.12 | 3/8 | 0 | 2 | 4 | 0 | n/a | 6 |
| B1 preflight, static | 4/8 | 0 | 3 | 4 | 0 | n/a | 4 |
| J preflight + Jev (live) | 8/8 | 5 | 4 | 0 | 2593 | 0 | 0 |

Decided by Jev, hinted scenarios excluded: 3 row(s), 3 correct, 1 abstention(s) (S0: codex:gpt-6.1-sol at 0.9; S1n: abstain at 0.25; S2n: codex:gpt-6.1-sol at 0.96).
