# DRAFT COMMENT — miadisabelle/gmtermux#43 — for a human to send

**Classification: enhancement.** A desired capability, well specified and already exercised — the issue reports three compositions decomposed successfully with the `claude` engine. Nothing here is broken; something is wanted.

**One thing gates it.** The skill teaches agents to drive `composition-browser list / show / segments`, but that CLI arrives in **#40 via PR #41, which is still open**. `.agents/skills/composition-decompose/SKILL.md` does not exist in the checkout at `659bca9`. Landing the skill before its CLI would ship instructions for a command that is not on the branch — the skill would read as working and fail on first use, which is the failure mode where the surface agrees with the claim.

**Order that resolves it:**
1. Merge PR #41 (`40-composition-browser-cli`).
2. Add the skill on top, with the symlink into `.claude/skills/`.
3. Verify by having an agent run the browse → classify → route → dry-run path with no `--run`, so the check costs no tokens and still proves the skill is followable.

**Who should carry it — a question, not a proposal.** Herdr lane `w23 mia-co-decompose-composition` is live in exactly this area right now (pane title: "Testing miaco decom"). It was not interrupted and no second lane was opened, because two lanes on one surface is a coordination defect rather than extra coverage. Say whether w23 takes #43 once #41 lands, or whether it should go to a fresh lane.

Related: `jgwill/Miadi#524`, branch `feat/transcription-decomposer-524`. Still open from chronicle-sessions#27: whether `feat/transcription-decomposer-82` merges — `w21` shipped `mia-co 0.13.0` to npm and is stopped on that.
