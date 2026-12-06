---
name: open-issues-before-change
description: >
  Load BEFORE changing a function or file in jgwill/Miadi: find the open issues that already
  hold a desired state for that code, and read them, including the ones the folder's kin file
  names. Triggers on "fix", "change the restore", "rewrite", "the order is wrong", any edit to a
  runtime or package function, and any kin file row that cites an issue number.
---

# Read the open issues on the code before changing it

## The miss this came from

2026-12-03, jgwill/Miadi#1183 (Returning Tide). A session changed `plan_drafts` in
`runtime/tide-runtime/tide_runtime/agent_restore.py` so a restore types one draft per pane. It
kept the **oldest** draft. jgwill/Miadi#1156, open since 2026-12-01, already held the desired state
for that same function: the **newest** draft per pane, the older ones dismissed, with the evidence
"the person gets back an earlier version of their words". The returning-tide kin file named #1156
in its "walks beside" table. The session read the kin file and did not open the issue. It then
described #1156 in the spec as "the observer's side", which it is not. The fix was caught before
release because a later reading of `gh issue view 1156` contradicted the code.

## The move

1. **Open every issue the kin file and the spec cite** for the folder you are changing:
   `gh issue view <n> -R jgwill/Miadi`. A row in a kin table is a pointer, not a summary.
2. **Search the open issues for the names you are about to change**, function and file:
   ```bash
   gh issue list -R jgwill/Miadi --state open --search "plan_drafts in:body"
   gh issue list -R jgwill/Miadi --state open --search "agent_restore.py in:body"
   ```
   Measured: both commands return #1156 for the case above.
3. **An open issue's Desired State and Action Steps are a decision already written.** Implement
   them, or name the disagreement with evidence in the issue before diverging. Reference the issue
   in the code comment, the test and the commit.
4. **Describe a related issue only after reading it.** A one-line paraphrase in a spec or a kin
   row outlives the session that guessed it.

## Related

- `discrepancy-becomes-skill`: why this is a skill and not a note.
- `rispecs/AGENTS.md`: "keep [the kin file] true, and read it before acting".
