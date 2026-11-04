# Review synthesis for #926 (written after reading the review)

Reviewer: a fresh Fable subagent given the diff 8295fc33..16f5c827 and jgwill/Miadi#926 only.
It ran both suites (255 and 33 passing) and found no path that launches Codex for a connector
request without the requester's binding choice. Its findings, and what was done:

| code | from | finding | done |
|---|---|---|---|
| R1 | review | a decided run's page re-checked choice freshness and showed "needs person choice" | fixed: freshness only while awaiting; test "926 review R1" |
| R2 | review | /providers said an approved run keeps its choice; a rerun re-reads the current policy | fixed: the sentence now says reruns follow the current policy |
| R3 | review | a runner refusal stayed "queued", then went stale with a wrong reason | fixed: runner moves it to queue/refused/ with <name>.why; connector reads it into queue, standing and next action; tests on both sides |
| R4 | review | next_action offered to revise the provider to "none", which revise cannot do | fixed: "another provider (pi, copilot or claude)" |
| R5 | review | README said get_run_result shows provider_authorization | fixed: it is in completion_receipt after approval |
| RR5 | review | a service-token Codex request was told to ask the token to choose | fixed: its next_action says only a person chooses, revise with another provider |
| RR7 | review | a pre-#893 record with provider but no resolved_provider wrote no provider= in its brief | fixed: the brief names the requested provider |
| RR1-RR4 | review (RR3 = my E1) | existing-session delivery unchecked, Codex behind a wrapper, queue folder as boundary, an agent starting codex itself | named in the connector README as not covered |
| RR6 | review | CHOICE_PROVIDERS kept in two packages | left: the runner must not import the connector; one item, both tested |
| T1-T8 | review | test gaps | added: aged choice through the page (T5), card approves after a choice (my E7), choose on a sent-back request (T4), runner refused/ with a codex default (T8); T1 assertion now says it checks shape only; T2/T3/T6 rest on unit tests |

Against EXPECTATION.md: E1, E3, E4 held as residual. E5 and E6 (a real bypass) did not exist.
E2 was judged not a code property. E7 was a real gap. Not predicted: R1-R5, RR1, RR2, RR5, RR7.
My misses sat at the surfaces around the check (pages, wording, the runner's refusal), not in the check.
