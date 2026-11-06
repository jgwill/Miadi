# Independent code review of 70a8bad7..b9df6fc0, and what I did with it

Against review-expectation.md: I expected the dist boundary (R9) and URL order (found clean). I did not expect R1, R3, R7 or R8, which were the ones that mattered.

| code | finding | what I did |
|---|---|---|
| R1 | a first prompt can run as shell commands when the agent has exited | fixed: the helper never pastes while the pane's foreground is a shell or the agent shows a selection |
| R2 | a script in a Twine book, or a sibling host, can start a bypassed agent | sibling hosts and text/plain fixed (Sec-Fetch-Site, JSON only). Same-origin book script remains, as for /api/tide/steer: books need their own sandbox decision |
| R3 | desktop full screen puts the bar under the sticky header | fixed: .tide-detail z-index 31, walk measures it |
| R4 | a half-finished start reads as refused | fixed: the session it created is removed when a later step fails |
| R5 | observer mode does not stop this door | decided: a start needs a named person, so the writer token an agent holds cannot start one; the 2026-08-02 ruling says the lease gates agents, never a person |
| R6 | the form promises a permission that cannot admit anyone | fixed the words: only an admin role passes the first gate today |
| R7 | mct runs in the service's cgroup: restart kills the helper, and it could start the tmux server with the service's environment | fixed: the helper runs under tmux, and --json refuses when no tmux server runs |
| R8 | tabs show nothing while the list is folded | fixed: a tab unfolds the list; the badge from full screen closes the pane |
| R9 | the build wipes the mct the live route runs | fixed: built aside and swapped in; a missing mct is said in words |
| R10 | the ledger line has no folder or launcher | fixed for the cockpit. A terminal start is on the binding line, not this ledger |
| R11 | a live session's folder as the default | fixed: the checkout comes before live folders |
| R12 | Remote Control named only as a flag | fixed: a line in words. The default stays on, as mctgo |
| R13 | the warning misses miadia and miadicp | fixed |
| R14 | a first prompt of --help breaks the plan | fixed |
| R15, R16 | prompt limit in characters; the prompt on argv | fixed: bytes, and the prompt goes by stdin |
| R17 | three form states go stale | fixed: fields locked while starting, abort handled, a failed read retries |
| R18 | N refuses a bad name only after the prompt; mct new drops flags | fixed |
| R19 | N in a draft's session takes the draft's id | fixed |
| R20 | a folder with # may be a tmux format | fixed: refused |
| R21 | two unnamed drafts cannot be told apart | fixed |

## The outage this work caused, 2026-11-05 20:49

Writing the tests for R1 and R4, I added two with `TMUX_TMPDIR` set and `$TMUX` still set. `$TMUX` wins, so their cleanup `tmux kill-server` reached mia's live server and every session on it died, this one included. The seat `gaia-issue-tmux-exited-2611052052` found the cause, cleared `$TMUX` in both tests and restarted the server, and `tide agents restore` relaunched the agents. I also made these tests start their servers with `-f /dev/null`, because a private server that reads the person's config restores every session into itself.
