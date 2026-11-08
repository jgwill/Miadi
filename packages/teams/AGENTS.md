I am documneting what is being experimented in repo `jgwill/miadi-orchestration-kit` given the fact that it really explores something interesting with team responsability and orchestration of AI agents. The repository is focused on creating a framework for managing multiple AI agents that can work together and will be groupped and we will interface with the teams thru the miadi-factory platform thru tide cockpit.  I dont fully understand right now but there's something like 
```bash
export MIADI_TEAM=T1                                    # one agent
tmux set-option -t gaia-screen-reboot @miadi-team T1    # every pane of one tmux session
```
which are interesting...

into https://github.com/jgwill/miadi-orchestration-kit/issues/61 I will talk more about that and I am composing a milestone for that repo that will lead to a miadi-chronicle://019 and more about what I experimented in the threads with tmux sessions so far: 
```
mino-260926-fork-02: 1 windows (created Tue Sep 29 07:25:08 2026)
mino-260928-fork-01-f174aa5a-f3f6-4cce-83b7-a0c0934ad003: 1 windows (created Tue Sep 29 07:24:26 2026) (attached)
mino-260929-fork-04-tide-docs-and-results: 1 windows (created Tue Sep 29 07:30:29 2026) (attached)
mino-260929-fresh-05-team-loop: 1 windows (created Tue Sep 29 08:57:25 2026) (attached)
```

I know from now there's two teams:
* Session Continuity team (or something like it)
* Witness team (or sometthing like it)
* There will be more teams obviously....

to be continued...

## What the kit's work changes in jgwill/Miadi (added 2026-09-30)

Teams, the binding line and the capture plugin are defined in `jgwill/miadi-orchestration-kit` (`teams/`, `claude/miadi-session-observability/`). Its milestone "Miadi-Factory-Observability-Doc4Chronicle" documents them. This is what reaches this repository.

1. **Declaring a team.** `export MIADI_TEAM=T1` sets the team of the agent started from that shell. `tmux set-option -t <session> @miadi-team T1` sets it for every agent started in any pane of that tmux session. Both take precedence over the list in the kit's `teams/teams.json`, which matches by session name, folder, then name pattern. Each session's team is written into its binding line as `team: {id, source}`.
2. **The binding line feeds tide.** The plugin appends one line per session start, end and rename to `$MIADI_SESSION_DIR/data/terminal_bindings.jsonl`: session id, tmux pane, argv, `launch_alias`, name history, `team` and `episode`. `runtime/tide-runtime/tide_runtime/pane_agents.py` (PyPI `ironsilk`) reads it to know what each pane held, and `tide agents restore` relaunches each agent through its `launch_alias` with `--resume <session_id>`.
3. **Team and episode stop at tide.** `agent_from_binding` keeps kind, state, session_id, name, argv, launch_alias, cwd, at and reason, and drops `team` and `episode`. `TidePaneAgent` in `@miadi/tide-contract` 0.3.2 has no field for either. Running Claude agents are read from `~/.claude/sessions/<pid>.json`, which has no team. For the tide cockpit to show panes grouped by team, tide-runtime has to carry both fields through for running and exited agents, and tide-contract has to type them.
4. **One session-data variable.** The kit is moving to `MIADI_SESSION_DIR` alone. `sessiondata_root()` in `pane_agents.py` still tries `CLAUDE_SESSIONDATA_ROOT`, `MIADI_SESSION_DIR`, `MIADI_SESSIONDATA_ROOT` and `SESSION_DATA_ROOT` in that order, and changes in the same step.
5. **Episode key.** The binding line's `episode.id` is the chronicle folder name (`<yyyy-mm-dd>-episode-<n>-<slug>`), the same key `@miadi/episodic-memory-schema` uses (`EpisodeManifestEntry.name`, node `chronicle:<name>`). An episode can list the terminals that worked in it by matching that key.
6. **The hermes plugin moves to the kit (planned, not built).** Step P3 in the kit's `teams/README.md` moves `runtime/hermes-plugins/miadi` to the kit's `hermes/miadi`, installed with `hermes plugins install jgwill/miadi-orchestration-kit/hermes/miadi`, and leaves a pointer here.
