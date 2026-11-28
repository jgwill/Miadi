# UI critic, first pass (2026-11-28, jgwill/Miadi#1113)

The change does not meet the signature. Three findings are rated breaks: a failed call looks like a done one, every call line loses its file name, and in an opened group the calls are separated from the script that made them.

- U1 · breaks · verbatim call lines: data-error had no style, a failed call stayed #959595 like a done one, its CircleX grey, and " · refused or failed" sat at the end of an ellipsised line.
- U2 · breaks · call lines of a script: paths cut at their end, every line reads the same; no title on the call line.
- U3 · breaks · compact group opened by a search: every script line first, then every call of every script, at one indent.
- U4 · cheap · compact script lines lead with ⎿ and no state glyph.
- U5 · cheap · CircleDashed (draft) used for a running call; running is CircleDot #6cc28a or LoaderCircle.
- U6 · cheap · one glyph and phrase for refused and failed.
- U7 · cheap · "· N calls" after the description is cut at 400 px.
- U8 · cheap · state glyphs aria-hidden with no word for pending or done.
- U9 · cheap · the head wraps after a dangling separator at 400 px.
- U10 · polish · "9 tool calls · REPL ×9 · 25 inside scripts" repeats the count and lacks a noun.
- U11 · polish · Bash call shows "cd '<worktree>' && …", the verb that matters is past the cut.
- U12 · polish · older rule: a pending verbatim head is gold.
- U13 · polish · the frame writes an MCP call's full name, the dialogue its short name.
- U14 · polish · "Working · 56 min" above a script that began later reads as the script's duration.
- U15 · polish · older: composer placeholder clipped at 400 px, find placeholder cut with no ellipsis.

Good: the frame's doing line names the script by number and description in one phone-width line, and both readings measured 0 horizontal overflow at 400 px.
