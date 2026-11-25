# RISE Specification: seven clips with Mietta on pragmatics, its applications and the miaco parts they open

## Status: 📋 PROPOSED, nothing generated · Issues: miadisabelle/mightyeagle#31 (the next clip and its three variations), miadisabelle/mightyeagle#32 (the series)

Guillaume, 2026-11-23: "Propose all next video sequence that we could generate with Miette on that (which is not necessarely on 'common understanding' but on Miaco parts of the application(s) that it enable us to go into, concepts includes: Cooperative principle, Scalar implicature, Indirect speech act. Applications of these fields (not just that one): Designing Subtext-aware agents, Detecting disinformation framing, Building recursive implicature resolvers […] we need what would be the next video prompt to send to EleventLab and choose which of the variations you'd propose. It should tell us what Miette is doing as well as what she would show us."

The clips are written in `mietta-miaco-pragmatics-sequences.workspace.json` beside this file, in the format the shooting page reads (`miadi.production-workspace.v1`, `lib/production-workspace.ts`). `scripts/media-generation/clip-prompt.mjs` prints a clip's prompt or its job request from that file. Nothing here generates a video. A generation is paid and waits for Guillaume's word (Episode 044 `HELD.md`, H5).

On screen she is **Mietta**, as in Episode 044's clips. Miette is the voice that closes an agent's reply.

## R — Reverse Engineering

Read on 2026-11-23.

### How the clips of Episode 044 (miadi-chronicle://44) are made

- Four clips were made in June with xAI image-to-video from the board image: overview, pragmatics, speech acts, phenomenology. Two 15-second clips with the Mietta avatar were made later in the ElevenLabs web app: the opening and "shared meaning". Their words are not written in the episode.
- A clip prompt has three parts: what she does, why, and what she says (`mietta-avatar-timeline-261116.md`). About 39 words is 15 seconds.
- The filmed pragmatics clip says: "It includes the cooperative principle, scalar implicature, and indirect speech acts. In application, it helps design subtext-aware agents, detect disinformation framing, and build recursive implicature resolvers." It names the six things and shows none.
- The media generation door is built and has never carried a job (`POST /api/media-generation/jobs`, `/shoot/<episode>`, jgwill/Miadi#1034, jgwill/Miadi#1036). The ElevenLabs avatar has no API: the provider refuses `avatar-video`. Through the API a clip is made with `veo-3.1-generate-001` or a `bytedance-seedance` model from a prompt, or with `creatify-aurora` from one image and one speech recording.
- The repository had no script that prints a clip's prompt.

### What the field's packet allows a clip to say

`foundations/miaco-teaching-pragmatics-and-implicature/README.md` (miadi-foundation://miaco-teaching-pragmatics-and-implicature) marks each claim: scholarship with a verified source, an analogy on a measured command surface, a proposal that is not implemented, or a contrast where the analogy fails on purpose.

- Scholarship: the Cooperative Principle and its four categories, conversational implicature, cancellability, scalar implicature.
- Analogy: `secondary[].implicit` and `ambiguities[]` mark a guess so the author can refuse it.
- Contrast: no engine reasons from the maxims, and the nine engines are nine different hearers.
- Proposal: scalar reasoning, subtext-aware agents, recursive implicature resolvers.
- Out of scope or ungrounded: "detect disinformation framing", and indirect speech acts, which no packet of the family grounds.
- Must not claim: that the command finds what you meant.

### What miaco 0.21.0 adds, measured by running it

The root decomposition of this work was run on 2026-11-23 with `miaco decompose run -P … -e claude -m claude-fable-5-2 -s iterative-refinement --child-kind milestone --yolo` (`.pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/`).

- It read Guillaume's "I think that most of what we will advance forward will require major refactoring" as an intent marked implicit, at 65%.
- It flagged "fill out in upstream jgwill/Miadi any new issues when we talk about the to prepare fixes" as a sentence that can mean file now or file after a discussion.
- Its settle pass (jgwill/mia-code#99) printed `Settled: 22 of 60 from evidence, 2 for the author, 36 open`. Each settled item names its evidence: the request's own words, a file and line, a commit. The two questions for the author are each one sentence.

These three are the material the clips show.

## I — Intent

**Primary intent.** A viewer who heard the six names in the pragmatics clip sees each one: Mietta does something at the board, and a card or a line shows what miaco did with a real request. Each clip says in its own words what miaco does not do.

**What a clip keeps.** One idea, 15 seconds, the board, the three-part prompt, and the packet's marks.

## S — Specification

### The seven clips

They continue segment 2 of Episode 044's timeline, as 2A to 2G. The numbering is not frozen.

| clip | concept or application | what Mietta does | what she shows | the miaco part it opens | mark | status |
|---|---|---|---|---|---|---|
| 2A | Cooperative principle | writes Quantity, Quality, Relation, Manner, and draws a line toward nine boxes that she stops short | the nine engines of `miaco decompose run -e` | the engine as hearer | scholarship, then a contrast | proposed |
| 2B | Scalar implicature | writes "Some of the tests pass", a scale some, most, all, then cancels "not all" | one real intent marked `implicit`, 65% | `secondary[].implicit` and its confidence | scholarship, then a proposal | proposed |
| 2C | Indirect speech act | writes "Can you open the window?", with "question" above and "request" below | one real ambiguity flag and its suggestion | `ambiguities[]` | not grounded yet | held |
| 2D | Subtext-aware agents | sorts cards into "settled, with evidence" and "for the author" | `Settled: 22 of 60 from evidence, 2 for the author, 36 open` | `decompose run --settle`, `decompose settle` | analogy on scholarship; the agent is a proposal | **ready to shoot** |
| 2E | Disinformation framing | writes one fact in two frames | two columns, optimistic and critical, reconciled | `-s adversarial-consensus` | not grounded; says what miaco does not detect | held |
| 2F | Recursive implicature resolver | draws root, refinement, and a returning arrow "settle again", with a small hand | a `.pde/` tree with its `settlements/` | `--parent`, `--child-kind refinement`, `decompose settle` after each step | proposal on a measured surface | proposed |
| 2G | Where the question goes | carries one question card to a circle of chairs and sits beside it | nothing built | `rispecs/pde/07-pde-ceremony-in-circle.rispec.md` | proposal | held |

The full prompts (does, why, says) are in the workspace file.

### The next clip: 2D, in three variations

The words are the same in the three (34 words):

> An agent that hears subtext should show its guesses. MiaCo settles what your own words and files already answer, and shows the evidence. What only you can answer comes back as one plain question.

| shot | what it is | made with | for | against |
|---|---|---|---|---|
| A | the board and the cards | the ElevenLabs web app, Mietta avatar, by hand | same room, light and framing as the two avatar clips, so it cuts with them. Cards can be read at this size | not recorded as a job unless the clip is uploaded afterwards as a manual take |
| B | a terminal projected where the board was | the web app, or `veo-3.1-generate-001` through the door | shows the command a viewer will type | leaves the chalkboard. Small terminal text is often unreadable in generated video |
| C | a still of A's last frame, lip-synced | `creatify-aurora` through the door: one image, one speech recording | reproducible, kept as a job and a take in the episode | needs A's still first, and a recording of the line in Mietta's voice |

**Recommended: A first.** It is the cheapest to get right and matches what exists. Upload it as a manual take so the episode holds it. C follows from A's still when a voice recording exists, and is the first job the door carries. B is kept as a prompt and not shot.

### After 2D

2A and 2B are grounded and can be shot in either order. 2F follows them. 2C, 2E and 2G wait: each names what lifts its hold.

### What miaco 0.21.0 changes for the clips already on Episode 044's timeline

| segment | field | what changed |
|---|---|---|
| 3 · Words that commit | speech acts | The script lists six child kinds. miaco has nine: milestone, issue, sub-task, follow-up, refinement, sibling, screenwalk-review, point, lane (`HELD.md`, H3). The prompt is corrected before it is shot |
| 5 · The circle of reading | hermeneutics | `-s iterative-refinement` ran here as four calls (coarse, directions, actions, calibration), and the calibration returned to the intents. That run can be the clip's example |
| 6 · Other minds | theory of mind | The settle pass leaves "the author's one question": the place where the tool says what only the author knows. An analogy, to be marked as one |
| 7 · The exit | planning | The settle pass checks off a done action with the commit that did it |

### The script

```bash
node scripts/media-generation/clip-prompt.mjs list rispecs/media-generation/mietta-miaco-pragmatics-sequences.workspace.json
node scripts/media-generation/clip-prompt.mjs show <workspace.json> 2D/A        # the text to paste in the ElevenLabs web app
node scripts/media-generation/clip-prompt.mjs job  <workspace.json> 2D/B --model veo-3.1-generate-001 --by "<who acts>" --param duration_secs=8
```

- `show` prints does, why and says as paragraphs, the text the door itself composes (`composePromptText`).
- `job` prints the body of `POST /api/media-generation/jobs`. It sends nothing.
- The file is checked with the repository's own reader, `parseWorkspace`: 7 segments, 9 shots, no problem.

## Held, and by whom

### H1 · Every generation is paid, and the first through the door needs the webhook registered (Episode 044 `HELD.md`, H5). Guillaume.

### H2 · 2C waits for a source on indirect speech acts with a ledger row in the family's packets.

### H3 · 2E waits for a packet that grounds framing.

### H4 · 2G shows a talking circle. Whether and how a generated image shows a ceremony is talked over first with the people the practice comes from. It also waits for `07` to be more than a proposal.

### H5 · Shot C asks for a recording of the line in Mietta's voice. Which voice, and whether it comes from the voice provider being prepared with Jerry, is theirs and Guillaume's to say.

## E — Exportation

- The workspace file is merged into Episode 044's own `workspace.json` when Guillaume chooses the clips and freezes their numbers. Until then it stays here as a proposal.
- Each clip made by hand is recorded with the door's manual upload, so the episode holds the take.
- The chosen clips are added to `mietta-avatar-timeline-261116.md` in the episode by the episode's companion seat.

## Related

- jgwill/Miadi#1033, jgwill/Miadi#1034, jgwill/Miadi#1035, jgwill/Miadi#1036, jgwill/Miadi#1071, jgwill/Miadi#1075
- jgwill/mia-code#99, jgwill/mia-code#96
- `02-elevenlabs-avatar-video-provider.spec.md`, `lib/production-workspace.ts`, `app/shoot/`
- `rispecs/pde/07-pde-ceremony-in-circle.rispec.md`
- Foundations: miadi-foundation://miaco-teaching-pragmatics-and-implicature, miadi-foundation://miaco-teaching-speech-act-theory, miadi-foundation://miaco-teaching-hermeneutics, miadi-foundation://miaco-teaching-theory-of-mind, miadi-foundation://production-script-and-take-records, miadi-foundation://learning-sciences-cognitive-apprenticeship
