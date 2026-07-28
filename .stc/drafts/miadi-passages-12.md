# DRAFT COMMENT — jgwill/miadi-passages#12 — for a human to send

**Classification: observation.** A reference map, not a defect and not a request: the issue restates the wiki's Repository Relationships & Architecture and names three core goals — the episode-to-interactive-story pipeline, skills transfer architecture, and a third. It is assigned to **jgwill and miadisabelle**, both human. Nothing here is waiting on a seat, and nothing about it is "not yet what we want."

**Why a seat was woken anyway, and what it revealed.** One act on this issue produced **three dispatches in 1.6 seconds** — `assigned` at 16:19:07.659, `assigned` again 15ms later, and `opened` at 16:19:09.154 — all writing the same triage key `stc:triage:jgwill-miadi-passages:stcissue:12`. The seat was asked three times and only the last answer survived; the first two were overwritten before anyone read them.

That is now fixed upstream in `jgwill/Miadi`: identical `(bot, repository, issue)` webhook dispatches inside a 120s window are refused with a 409 and the reason `coalesced`, rather than silently overwriting. Verified by firing two probes a second apart — the second was refused.

**The one thing worth deciding here:** whether an issue assigned to humans should reach a seat at all. `.github-hooks/issues` routes every issue event to `@stcissue` regardless of handle or assignee — the same root cause as the auto-filed session records. Three filter options are drafted; option 1 (skip machine-generated bodies) is already applied, options 2 and 3 remain policy.

No lane opened. This issue's owners are on it.
