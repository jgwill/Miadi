# What I expect the independent review of feat/868-missions-open-in-tide to find

Written before the review runs (jgwill/Miadi#868, 2026-11-03).

- E1 Plan and run are two tide calls. The run rebuilds its plan, so a session that started running in between answers `running` and the page goes to it. I expect a race finding anyway, and expect it to be minor.
- E2 `/api/tide/terminals?fresh=1` lets a reader force an uncached collection (~6s on gaia). `collect` joins a collection in flight, so concurrent reads cost one. Likely named as amplification.
- E3 A session listed on the room's Sessions card now has both its row and "open in tide". Duplicate affordance, not a defect.
- E4 `new-window` in an existing tmux session of the same name puts a window into a session someone may be attached to. It types nothing, but it is visible to them.
- E5 The headless rewrite (`interactive`) drops `--verbose`, `--max-turns` and friends; a flag I did not list survives.
- E6 A named person needs `tide_submit` to resume; a system token and the tailnet without a person pass, as in the steer route.
- E7 The cockpit asks `/api/missions` on every load, and a reader who may not write gets a 403 each time (no pill, log noise).
- E8 Most likely real defect: something at the fake boundary between the plan's fields in Python (`to_dict`) and the TypeScript `TideAgentOpenPlan`, or the URL the page builds after a resume not matching what the cockpit's arrival reads.
