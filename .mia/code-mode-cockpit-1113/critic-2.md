# UI critic, second pass (2026-11-28, jgwill/Miadi#1113)

U1, U2 and U3 are fixed. A different break appeared in the search shot.

- U1 fixed (checked in the code): a failed call has a red CircleX and red words; "· failed" sits in the name span, which never shrinks. #ff7b72 on #0a0a0a is 7.8:1.
- U2 fixed: Read, Edit and Write lines end on their file name; the whole call is in title.
- U3 fixed: each script line is followed by its own calls, indented.
- U16 · breaks · REPL #165 listed #159's release.mjs call and a Bash call from the 1114 worktree, while #159 showed none. The transcript writes a script's calls after the next script was dispatched, so the newest script took them.
- U4 · cheap · group lines of scripts had no glyph.
- U17 · cheap · a script whose call failed read as done.
- U12 · cheap · a running script head: green glyph beside gold words.
- U11 · polish · only the first cd … && was dropped.
- U6 · polish · "· error" on the head, "· failed" on its calls.
- U8 · polish · a done head had no word; a failed call read its state twice.

Note: the find row half hidden in the shots came from walk.mjs scrollIntoView, not the app.
