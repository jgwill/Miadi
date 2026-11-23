# Run notes: what miaco 0.21.0 did and did not do

Written 2026-11-23 by Mia (Claude Fable 5.2, eury, session `c5fd34e5-a5f4-44d8-a46a-5e346d3dc9c9`), for the action "Record what miaco 0.21.0 did and did not do during the run".

## The command

```bash
miaco decompose run -P <input-prompt.md> -e claude -m claude-fable-5-2 -s iterative-refinement \
  --child-kind milestone -w /usr/local/src/mightyeagle \
  --add-dir /workspace/repos/jgwill/smcraft /workspace/repos/jgwill/llms-txt /a/src/mia-code/miaco \
            /srv/miadi/episodes/miadi-chronicle/2026-06-10-episode-044-teaching-academic-foundations-of-miaco \
            /workspace/repos/jgwill/miadi-orchestration-kit/rispecs \
  --yolo --format json
```

Exit 0. Engine session `aa7acb92-efb2-4889-9076-66e1c4b7305d`.

## What it did

- **Four staged calls** (coarse, directions, actions, calibration) wrote the PDE at 13:53 EST, about six minutes after the start: 9 East, 10 South, 8 West and 12 North items, 23 secondary intents (4 of them implicit) with their dependencies, 39 actions each naming what it depends on, 21 ambiguity flags.
- **It read hedges as lower confidence.** "I think that most of what we will advance forward will require major refactoring" became an intent marked implicit at 65%.
- **It named two wishes that compete**: "NOT DO THEM NOW" beside "Act on what is obvious".
- **The settle pass** ran in the same engine session for about seven minutes and wrote `settlements/261123140048.json`: `Settled: 22 of 60 from evidence, 2 for the author, 36 open`.
  - It read files this session was writing while it ran (`rispecs/pde/07-pde-ceremony-in-circle.rispec.md`, `scripts/fn_miadi.sh`) and cited them by line.
  - It ran `gh` read calls (`gh api repos/jgwill/Miadi/issues/1081/sub_issues`, `gh issue list --assignee Gerico1007`) and used the answers as evidence.
  - It corrected the request: the RISE text in jgwill/llms-txt is 2.2.0, and 1.3.0 is only the copy installed on eury.
- **Two questions for the author**, each one sentence:
  1. May the video issues be assigned to Gerico1007 now, which notifies Jerry and would be his first assignment on these repositories, or only after the follow-up A1 has reached him?
  2. Which talking circle should hold this root decomposition's ceremony?

## What it did not do

- **It opened no ceremony and spoke in no circle.** The two questions are in a markdown file on eury. This is what `rispecs/pde/07-pde-ceremony-in-circle.rispec.md` proposes to change.
- **It printed nothing for thirteen minutes.** Standard output and standard error stayed empty until the final JSON. A person or a seat watching cannot tell which of the four calls, or the settle pass, is running (jgwill/mia-code#91 names the events that would say so).
- **"36 open" counts two different things.** Six are ambiguities the pass could not settle. Thirty are actions that are simply not done yet. (Of the 22 settled, 13 are ambiguities and 9 are actions already done.) The one number reads as thirty-six unresolved items.
- **The input prompt file is not kept as a file.** Its text is inside the PDE under "Original Prompt". `input-prompt.md` was copied here by hand, as the vessel rule asks.

## What changed after the run

`miaco decompose settle --pde 1df1d471-604f-4253-bcd2-46ace4d8e19e -m claude-fable-5-2 --yolo` was run again at 14:18 EST, after the specs, the script, the launchers, the ten issues and the pull request existed (`settlements/261123141849.json`, exit 0): **settled 44, for the author 2, open 14**. The 14 left open are the report's own parts (the table of ideas, the questions for Guillaume, the validation, the report), which are in the session's reply, and Jerry's assignment, which is held. `next-steps.md` in this folder holds the ordered steps, what each depends on, its foundations and the start lines.
