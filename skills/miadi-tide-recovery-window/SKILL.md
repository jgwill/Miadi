---
name: miadi-tide-recovery-window
description: Verify where a miadi-tmux link lands after Tide or manual session recovery. Use when a restored agent is running in a new tmux window, an existing session opens to Bash after recovery, or a recovery report needs to confirm the pane a person will see.
---

# Verify the window a restored session opens

A `miadi-tmux://<account>@<host>/<session>` link names a tmux session. The local opener switches the client to `=<session>:` and tmux shows that session's active window. A recovery window created with `new-window -d` can hold the correct live agent while the link still lands on the original shell.

1. On the target account and host, list the session's panes and their active flags.

   ```bash
   tmux list-panes -s -t "=$session" \
     -F '#{window_index} #{window_active} #{pane_id} #{pane_current_command}'
   tmux display-message -p -t "=$session:" \
     '#{window_index} #{pane_id} #{pane_current_command}'
   ```

2. Verify the recovered pane against the expected native session ID using the Tide inventory or an exact `tide agents open <native-session-id>` plan. The foreground command alone proves only which program is running.
3. When recovery created a separate window and the link still opens to the old shell, select the verified window. If somebody is using that session, respect their current focus unless they asked for the switch. Keep the old pane available for its shell input or draft.

   ```bash
   tmux select-window -t "=$session:$window"
   tmux display-message -p -t "=$session:" \
     '#{window_index} #{pane_id} #{pane_current_command}'
   ```

4. Before reporting the recovery complete, check that the second command resolves to the verified pane. Apply this check to each session recovered into a separate window.

At the 2026-12-13 Gaia recovery, the Episode 587 companion's native conversation was live in window 1 while its link still opened Bash in window 0. Selecting window 1 restored what the person saw when opening the link. See jgwill/Miadi#1276.
