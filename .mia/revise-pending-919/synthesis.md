# What the independent review of c48d244f found, against what I expected

Reviewer: Claude Fable 5.1, given the diff and jgwill/Miadi#919, expectation read only after its findings.
Probes: the seat's scratchpad review-919/probe.test.mjs. Fixes: caf1289e.

| finding | severity | expected? | outcome |
|---|---|---|---|
| F1 the version gate was opt-in: /research and a pre-deploy page decided blind | high | E1, yes | fixed: no version means version 1; /research sends its version |
| F2 a retired request stayed a declared-primary mission candidate | medium | E2 named the label, not the identity | fixed: mission_status skips retired requests |
| F3 "Version 2 answers it" printed under version 3 | low | no | fixed: "answered" when an older version answered |
| F4 joining onto a request revised in place renumbers its versions | low | no | fixed: refused |
| F5 get_run_result has no read gate, so the history gate protects only earlier versions | low, predates #919 | E3 looked in the wrong place | open, outside #919 |
| F6 supersede did not check the standing request for a decision in flight | low | no | fixed |
| F7 /missions showed a send-back time as the decision time of a waiting request | low | no | fixed |

What I missed came from the same place each time: the second surface beside the one I built (the /research page beside the approval page, mission_status beside the fold, the receipt carried across two revisions).
