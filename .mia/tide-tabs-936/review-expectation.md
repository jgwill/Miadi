# What I expect an independent review of 70a8bad7..HEAD to say, written before reading it

1. `resolveMct` runs the checkout's `packages/chronicle-tui/dist/mct.js`, which is not in git. A stale or absent dist is the most likely real fault at the boundary.
2. The plan half of POST /api/tide/teams/sessions runs `mct` for any tailnet caller with no named person. It reads little, but it is a process per keystroke.
3. `resolveTeam` and `teamFolders` read twice per GET, and `mct list --json` per POST, are wasteful without being wrong.
4. Something in the URL logic: `tab` is read in a mount effect, so a first render shows Panes.

Where I expect to be wrong: the `.env` launch names against the shell the pane runs, the primer helper's environment under next-server, and how a person with no `tide_submit` meets the form.
