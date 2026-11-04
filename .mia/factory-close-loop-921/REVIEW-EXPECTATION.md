# What the review will say (written before reading it)

Mission run_request:d037a90f-a887-4ed9-a481-03826d187fa1, jgwill/Miadi#921 with #909. Connector 0.1.16.

Where a miss is most likely, at the boundary the tests fake:

- E1 The real tmux adapter. Tests inject a fake TmuxLike. `available()` and `listSessions()` run `tmux list-sessions` as the service user; a reviewer may ask whether the systemd unit reaches the socket (checked: a transient user unit lists the sessions on gaia).
- E2 Miadi's session registry shape. `live.tmux_session`, `live.pane_id`, `live.status`, `live.updated_at` are read from `/api/session/<id>`; the integration fixture copies the shape read from the live service.
- E3 The factory ledger. The connector trusts `delivered.jsonl` as written by the runner in a 0750 folder; it is not signed. A reviewer may call `verified` too strong when the registry and the receipt agree on data the same host wrote.
- E4 GitHub anonymous reads. The host has no GITHUB_TOKEN, so output checks spend the 60/hour anonymous limit; the 5-minute cache keeps only successes and 404s.
- E5 `composingText` ports the awk of pane-write-guard.sh; furniture lines the guard filters may differ from what a future Claude TUI draws.
- E6 `replayed` compares created_at strings to the call's start; two calls in the same millisecond would read as new.
