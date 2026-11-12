# Review on Opus of the completion path and capabilities.ts, with what was done about each finding

jgwill/Miadi#993, branch `feature/decision-capabilities-261112`. Reviewer: a general-purpose subagent on Opus, read-only, briefed by the connector seat (Sonnet 5.5) after the expectations in `EXPECTATION.md` were committed (6f84d217). It reported 15 findings: 3 breaks, 8 risks, 4 nits (`COUNTS breaks=3 risk=8 nit=4`). Its P1 matched my first prediction. The rest it found without my having predicted it, apart from the cost of reading commits (P4), which it measured much higher than I had.

| code | rating | finding | disposition |
|---|---|---|---|
| R1 | breaks | holdings filed for a completion that is not verified (a submitter below the write tier, a session the mission is not bound to, a mission not approved) | fixed: `associationOf` in `mission-result.ts` is the one rule; tools.ts stores the reading but plans no episode and files nothing unless the mission is approved and the submission is verified; the note says why on both pages. Tests: "a completion from below the write tier, or for a mission not approved". |
| R2 | breaks | reading commits blocks the event loop (7.3 s for 10 commits in one block) | fixed: the mapper reads a CLI row's manifest only when the commit changed a file in its folder and every git call has a 15 s timeout; a submission reads at most 10 commits, none again on a replay; the reading yields between commits. Measured: 10 commits 3.5 s in all, the longest stretch the loop was held 722 ms. Left: 20 `findCapability` calls cost about 0.2 s (the brief names `findCapability`). |
| R3 | breaks | the filed version is the release before the change, and the last listed commit wins | fixed: the mapper says which commit moved a manifest's version (`versionChanged`); a version is filed only from such a commit, the newest by number, else none. Tests: "a version is filed only from the commit that moved it". |
| R4 | risk | a merge counts what main brought in as the agent's change | fixed: a commit with more than one parent is `unread`, reason "merge commit". Mapper test. |
| R5 | risk | commits no remote holds are read and filed as evidence | fixed: the connector reads with `onOrigin`; a commit no `origin` branch holds is `unread`, reason "push it, then submit again". Mapper test. |
| R6 | risk | holdings can be filed with no decision recorded | fixed: an ending that files holdings is recorded as running first, so a restart leaves a run a person may run again. Test reads the record mid-landing. |
| R7 | risk | the episode taken from a file ref | fixed: only a bare `miadi-chronicle://<n>`. |
| R8 | risk | `brings-into-being` filed on the declaration alone | fixed: listed under "not filed" unless a read commit changed it. |
| R9 | risk | a declared address keeps the requester's spelling | fixed: the registry's own address is stored. |
| R10 | risk | `complete` true when the lists are not whole | partly fixed: commits in `evidence_refs` are read, commit URLs with a fragment or inside a pull request are recognised, and a pull request makes the reading partial with the reason. Left: a pull request's commits are not fetched from GitHub. |
| R11 | risk | door answer 201 with `ok:false` counted as landed | fixed: it is failed, and the decision can be run again. |
| R12 | nit | wording and `in_registry` on the completion rows | fixed: one sentence that claims a commit only where one changed it, "no row yet" on completion rows, "not filed" on the row. |
| R13 | nit | door errors carry host paths to lower tiers | partly fixed: a path in a door's error is cut from the receipt. Left: `session:<uuid>` in holdings evidence, as `refs` already carries it. |
| R14 | nit | two messages misname what happened | partly fixed: the "mission not in the ledger" wording. Left: "no capability row" for a repository the registry has no rows for. |
| R15 | nit | the Missions card shows a blocked completion as approved | fixed: approved with holdings not all filed shows a TriangleAlert. |

Breaking findings: 3 found, 3 fixed, 0 open. Findings left open: the four "left" items above (R2, R10, R13, R14), none of them rated as breaking.
