# What I expect the independent review of #926 to say (written before reading it)

Reviewer: a fresh subagent given the diff 8295fc33..16f5c827 and jgwill/Miadi#926, not my conclusion.
Author: Claude Opus 5.5, session d2da5cb8-d398-471c-a36d-5ae8d4f2c942, 2026-11-04.

- E1 Trust boundary: the ledger (/srv/miadi/connector) and the queue (/srv/miadi/factory/queue) are writable by the mia user, so any local agent can forge a provider_choice record or brief attributes. The runner checks the attribute shape, not the record. I expect this named as residual, not fixed.
- E2 The assistant can still push the person to tick "Choose codex". The choice stays person-operated; I expect a note, not a bug.
- E3 A person who sets codex "selectable" on /providers reopens the original failure for themselves. By design (user-scoped, revisable); I expect it questioned.
- E4 Steering an already running Codex session is not gated. Steering launches nothing; I expect it raised.
- E5 Possible real bug: a code path that writes a brief or approves a run_request without passing through decide() or executeApproved's queueBrief. I do not know of one; this is where a real finding would most likely be.
- E6 Possible real bug: the approval page choice POST and the decision POST share one form handler; a forged decision value or missing version could slip a path.
- E7 Test gap: no test drives the card after a choice (card approve succeeds once chosen).
