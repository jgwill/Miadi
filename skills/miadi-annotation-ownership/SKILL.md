---
name: miadi-annotation-ownership
description: Locate the maintained annotation backend before changing Tide, chronicle-tui marks, tan, or the miadi-tide apt review loop; use when old Gaia linux_migration paths appear in their docs or source.
---

Trace the live caller before choosing an edit location. `packages/chronicle-tui/src/marks.ts`
calls `/api/tide/annotate/*`, just as the web cockpit does. Routes use
`packages/tide/src/annotate.ts`; its backend lives in `packages/tide/scripts/`.
The kit's `packages/miadi/deb/prep/miadi-tide.sh` installs those scripts into
`/usr/lib/miadi-tide`. `tan` is another client of the same backend.

The former `jgwill/gaia/linux_migration/11-plannotator-tmux-review.sh` is provenance.
Do not grow a second resolver there or introduce it as a new runtime dependency.
If current files disagree with this map, inspect their imports, the installed
package's SOURCE, and the apt prep script before changing them.

For Codex shared-daemon sessions, a terminal's native thread ID is stronger than
the shared server PID. Include `thread-id` in `tui.terminal_title`; Codex 0.164
abbreviates it, so expand it only against a unique native database/rollout ID.
For Pi, use its extension's exact
PID/pane capture binding. Never select another session just because its cwd or
mtime looks plausible. Tracking: jgwill/Miadi#851.
