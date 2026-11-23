# Prompt Decomposition

> Engine: **claude** (claude-fable-5-2)

> Parent PDE: 1df1d471-604f-4253-bcd2-46ace4d8e19e

## Four Directions

### 🌅 EAST — Vision

- A game within the Factory where two humans hunt for a Shared Spark, with the help of their agents [88%]
- A Shared Spark defined: what counts as one, who says so, and what is done with it [85%]
- Two people play, and what their agents may and may not do for them is written [85%]
- Asked now: one issue and the specifications. Only named: the screenwalk, the install of the emotion render, the video [90%]
- Advances the parent: new specifications with drawings, an issue in five sections, a relation flagged before anyone acts, a missing foundation named, and the Mietta video branch through the voice of clip 2D variation C [85%]
- Diverges from the parent: a new product subject outside its scope, Jerry's house name on a Factory thing, software from his house in the mia account, a cloned voice and its consent, no Code Mode session asked, and no repository named for the issue [82%]
- The game may be the entry point into the whole system that Guillaume wished for earlier (@miadi/game, Twine books) [60%] _(implicit)_

### 🔥 SOUTH — Analysis

- Read what Shared Spark means in Jerry's words (an album by phone on 2026-11-14, the house and label by email on 2026-11-15) and in Episode 257 (miadi-chronicle://257) [90%]
- Read what has already passed between the two people: op-021 Sens partagé, Jev in Jerry's phone line, mentorship from Mia to JamAI, the emotion render [85%]
- Read the older wish, Miadi Factory as Game, and what exists of it: @miadi/game, the Twine books, the review of academic fields [82%] _(implicit)_
- Read Gerico1007/assembly-emotion-render: script with emotion tags in, wav and JSON record out, Chatterbox engine, rule I2 on consent, what it needs on eury [80%]
- Name the foundations a game specification needs and does not have (game design, game theory), and the existing packets it can cite [88%]
- Read what the session wrote that a game would stand on: rispecs/pde/07, rispecs/spec-system-binding, jgwill/Miadi#1085, miadisabelle/mightyeagle#31 and #32 [82%]

### 🌊 WEST — Validation

- Check that every use of Jerry's house name, his work or his voice tool is listed for a conversation with him before the game uses it [90%]
- Check that no cloned voice is planned without the consent of the person whose voice it is (rule I2) [85%] _(implicit)_
- Check that what agents may do for a player does not read across accounts (the fourth open question of jgwill/Miadi#1085 is Jerry's) [70%] _(implicit)_
- Verify the issue has the five sections and full owner/repo#number references and extends the existing work [88%]
- Verify that nothing was installed and nothing was sent to Jerry [88%] _(implicit)_
- Validate the game's drawing with the stateloom checks [72%] _(implicit)_

### ❄️ NORTH — Action

- Commit this follow-up decomposition with its input prompt as a child of 1df1d471 and push it [85%] _(implicit)_
- Write the game's specification in rispecs/ with its drawing beside it [88%]
- File one issue for the game [88%]
- Relate the emotion render to clip 2D variation C as a candidate source of Mietta's recorded line [70%] _(implicit)_
- List the questions only Guillaume can answer, each asked once [85%]
- Report what is asked and done, what is only named, and what advances or diverges from the parent [85%]

## Original Prompt

> # Follow-up: Shared Spark Hunting, a game within the Factory
> 
> Written 2026-11-23 by Mia (Claude Fable 5.2, eury, session `c5fd34e5-a5f4-44d8-a46a-5e346d3dc9c9`). It follows the root decomposition `1df1d471-604f-4253-bcd2-46ace4d8e19e`, whose report Guillaume read before he said this. Nothing here is to be executed by the decomposition.
> 
> ## 1. Guillaume's words, verbatim (2026-11-23, spoken, third message of the session)
> 
> > Jerry is telling me to install the assembly emotion render. So I think it could be part of the Shared Spark Hunting, which is the name of the new screenwalk that I created from my big prompt that I gave you, and what's gonna come next. Knowing that he created some emotion render, I think it's going to help the generation of the video for the follow-up of this decomposition, you know. So basically, I'm just dropping it that to you. I see that you're working great, and I named that Shared Spark Hunting because it could be new specifications where we will try to create a game within the factory. So it's big. Create a new issue for that as well, and the specifications for a game where we are hunting for Shared Spark between two humans. With the help of our agents, of course.
> 
> ## 2. What is known, read today
> 
> - **Shared Spark** is Jerry's name. By phone on 2026-11-14: « Shared Spark, c'est un album […] l'histoire un peu de deux créateurs qui partagent des étincelles communes dans la création d'outils qui permettent d'acquérir plus d'assurance, plus de direction dans leur parcours artistique. » By email on 2026-11-15: « Shared Spark, c'est le nom de la maison — le label. » Episode 257 holds it (`2026-11-14-episode-257-shared-spark-the-album-of-two-creators-who-share-sparks`).
> - **The emotion render** is `Gerico1007/assembly-emotion-render` (public, one commit `05fb3c6`, cloned in Jerry's account at `/home/gmusic/salix/repos/assembly-emotion-render`). A script with emotion tags goes in, a wav comes out in a voice cloned from a short recording, with a JSON record beside it. Engine: Chatterbox. Its rule I2: no cloned voice without the consent of the person whose voice it is. It is not installed in the mia account. Python 3.11, uv, ffmpeg and a 4 GB GPU are present on eury.
> - **The video it could help**: clip 2D of `rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md`, variation C, which needs a recording of Mietta's line. Which voice speaks it is open (miadisabelle/mightyeagle#31).
> - **What has already passed between the two people**, each a thing one made and the other took up: op-021 « Sens partagé », composed by Jerry's atelier for the film of Episode 44; Jev placed in Jerry's phone line by Guillaume's agents; mentorship from Mia to JamAI; and now the emotion render, which Jerry tells Guillaume to install.
> - **The Factory as a game** is an older wish of Guillaume's, written in `/etc/claude-code/CLAUDE.md` ("Miadi Factory as Game"): a game that is the entry point into the whole system, a package `@miadi/game`, Twine books in `$MIADI_STORIES_ROOT`, and a review that asks which academic fields a game relates to (game design, game theory).
> - **No game specification exists**: no `rispecs/*game*`, no `packages/*game*`, no issue with "game" in its title in jgwill/Miadi.
> - **No foundations packet** covers game design or game theory among the 41 in `/usr/local/src/mightyeagle/foundations/`.
> - **What this session wrote that a game would stand on**: a decomposition as a ceremony in a talking circle (`rispecs/pde/07`, jgwill/Miadi#1087), a specification bound to its system of drawings (`rispecs/spec-system-binding/`, jgwill/llms-txt#48, jgwill/smcraft#35), session records that say whose account a seat ran in (jgwill/Miadi#1085), and the clips with Mietta (miadisabelle/mightyeagle#31, miadisabelle/mightyeagle#32).
> - **Held from before**: a follow-up to Jerry (A1) has not reached him; he is not assigned to any issue in the fork; he can read the fork.
> 
> ## 3. What this decomposition must make visible
> 
> 1. What "a Shared Spark" is in a game: what counts as one, who says so, and what is done with it.
> 2. Who plays (two humans) and what their agents may and may not do for them.
> 3. What is asked now (an issue and specifications) and what is only named (the screenwalk, the install, the video).
> 4. What must be talked over with Jerry before the game uses his house's name or his work.
> 5. Which foundations a game specification needs and does not have.
> 

## Primary Intent

**Action:** specify
**Target:** Shared Spark Hunting, a game within the Factory where two humans hunt for a Shared Spark with the help of their agents: one new issue and the game's specifications, with nothing executed by this decomposition
**Urgency:** session
**Confidence:** 88%

## Secondary Intents

1. **file** — one new issue for the game, in five sections with full owner/repo#number references, related to the issues of the parent's work (advances the parent's issue filing; its repository is not named) _(explicit)_
   - depends on: the game's specification committed
2. **define** — what a Shared Spark is in the game: what counts as one, who says so, and what is done with it _(explicit)_
   - depends on: reading of Jerry's two statements on Shared Spark and of Episode 257 (miadi-chronicle://257)
3. **define** — who plays (two humans) and what their agents may and may not do for them _(explicit)_
   - depends on: definition of a Shared Spark
4. **separate** — what is asked now (an issue and specifications) from what is only named (the screenwalk called Shared Spark Hunting, the install of the emotion render, the video) _(explicit)_
5. **list** — what must be talked over with Jerry before the game uses his house's name or his work (advances the parent's flag on relations and shared power) _(explicit)_
   - depends on: definition of a Shared Spark and of what agents may do
6. **hold** — any use of the name Shared Spark for a Factory game, any use of the emotion render, and any message or assignment to Jerry, until he has been talked with (A1 has still not reached him) _(implicit)_
7. **identify** — the foundations a game specification needs and does not have (game design, game theory), since none of the 41 packets covers them (advances the parent's mapping of ideas to foundations) _(explicit)_
   - depends on: reading of the older wish, Miadi Factory as Game
8. **extend** — the older wish written as Miadi Factory as Game (@miadi/game, Twine books in $MIADI_STORIES_ROOT, the review of academic fields) and the session's specs (rispecs/pde/07, rispecs/spec-system-binding, jgwill/Miadi#1085, the Mietta clips) instead of starting apart from them _(implicit)_
9. **draw** — the game's drawing or drawings beside its specification, as the parent's rule and rispecs/spec-system-binding ask _(implicit)_
   - depends on: the game's specification written
10. **relate** — Gerico1007/assembly-emotion-render to the video follow-up: clip 2D variation C needs a recording of Mietta's line, and which voice speaks it is open (miadisabelle/mightyeagle#31) _(implicit)_
   - depends on: reading of the emotion render and its consent rule I2
11. **install** — the assembly emotion render, which Jerry tells Guillaume to install: named, not asked of this session, and not present in the mia account (diverges from the parent, which kept Jerry's work in his house and executed nothing) _(implicit)_
   - depends on: Jerry's word on where and by whom it is installed, and consent for any voice it clones
12. **name** — the new screenwalk, Shared Spark Hunting, as the frame of the parent's report and of what comes next _(implicit)_
13. **commit** — this follow-up decomposition with its input prompt as a child of 1df1d471-604f-4253-bcd2-46ace4d8e19e, before the issue is filed _(implicit)_
14. **report** — which parts advance the parent (new specifications with drawings, an issue, a relation flagged before acting, a missing foundation named, the Mietta video branch) and which diverge (a new product subject, Jerry's house name on a Factory thing, software from his house in the mia account, a cloned voice, no Code Mode session asked) _(explicit)_
   - depends on: the issue filed

## Context Requirements

### Files Needed
- /etc/claude-code/CLAUDE.md (section Miadi Factory as Game)
- /usr/local/src/mightyeagle/.pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/
- /usr/local/src/mightyeagle/rispecs/pde/07-pde-ceremony-in-circle.rispec.md
- /usr/local/src/mightyeagle/rispecs/spec-system-binding/
- /usr/local/src/mightyeagle/rispecs/session-hooks-interpretation/
- /usr/local/src/mightyeagle/rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md
- /usr/local/src/mightyeagle/rispecs/media-generation/mietta-miaco-pragmatics-sequences.workspace.json
- /usr/local/src/mightyeagle/foundations/
- /home/gmusic/salix/repos/assembly-emotion-render (README and rule I2, commit 05fb3c6)
- /srv/miadi/episodes/miadi-chronicle/2026-11-14-episode-257-shared-spark-the-album-of-two-creators-who-share-sparks/
- /srv/miadi/episodes/miadi-chronicle/_staging_for_new_episodes/jerry-label-musical-belt-261114/jerry-answers-261114.md
- /srv/miadi/episodes/miadi-chronicle/2026-06-10-episode-044-teaching-academic-foundations-of-miaco/ (op-021 Sens partagé, the timeline)
- $MIADI_STORIES_ROOT and $MIADI_SRC/app/chronicle/books (the Twine books)
- miadi-review://5ceaaf3e-eeb9-4afd-9079-42a6a31a5b08 (where a section on @miadi/game was envisioned)

### Tools Required
- miaco 0.21.0 (decompose run with --parent 1df1d471 and child kind follow-up, settle)
- git (commit named paths only, push)
- gh (one issue; read the issues of the parent's work)
- @miadi/stateloom* and the stateloom MCP tools (ERD, validate_erd)
- skills: pde-vessel-ceremony, structural-issue-authoring, rise-framework, deep-research-foundations, miadi-pde-lineage
- uv, Python 3.11 and ffmpeg on eury, only if an install is later decided with Jerry

### Assumptions
- Jerry told Guillaume to install the assembly emotion render; Jerry's own words on it are not on record
- Shared Spark Hunting is the name of the screenwalk Guillaume created from the parent's prompt
- The emotion render will help generate the video that follows the parent decomposition
- The emotion render could be part of Shared Spark Hunting
- A game within the Factory can be approached as new specifications
- The game is played between two humans, with their agents helping
- The name Shared Spark, which is Jerry's and which he gave once as an album and once as his house, can name a Factory game
- Shared Spark Hunting is the same game as the older wish Miadi Factory as Game, or a part of it
- No game specification, package or issue exists, and no foundations packet covers game design or game theory
- eury has what the render needs (Python 3.11, uv, ffmpeg, a 4 GB GPU)
- Jerry can read the fork, so an issue filed there is visible to him
- The work is big
- "Create a new issue for that as well": The issue is about the game: "that" follows "a game within the factory", and the install is only dropped in passing. "As well" places it with the issues of this work, which the request put in the fork miadisabelle/mightyeagle (#27 to #32). (settled from prompt: "it could be new specifications where we will try to create a game within the factory. So it's big. Create a new issue for that as well", prompt: "So basically, I'm just dropping it that to you", .pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/input-prompt.md ("you'd fill in an issue forecah of them in fork miadisabelle/mightyeagle"), gh issue list -R miadisabelle/mightyeagle: #27 to #32, created 2026-11-23)
- "hunting for Shared Spark between two humans": The request's words make it a game for two humans in general, with Guillaume among the hunters ("we"). Jerry's own account of Shared Spark is the story of two creators who share sparks; whether he plays is his to say and belongs to what is talked over with him. (settled from prompt: "a game where we are hunting for Shared Spark between two humans", /srv/miadi/episodes/miadi-chronicle/_staging_for_new_episodes/jerry-label-musical-belt-261114/jerry-answers-261114.md:89)
- "Jerry is telling me to install the assembly emotion render" and "I'm just dropping it that to you": The install is not asked of this session: Jerry's instruction is addressed to Guillaume, and Guillaume says he is only dropping it here. Nothing is installed in the mia account. (settled from prompt: "Jerry is telling me to install the assembly emotion render", prompt: "So basically, I'm just dropping it that to you", ls /home/mia/*emotion* /home/mia/salix /usr/local/src/*emotion*: none exist, /home/gmusic/salix/repos/assembly-emotion-render/README.md:27)
- "it's going to help the generation of the video for the follow-up of this decomposition": The video is clip 2D variation C, the only shot that needs a recording of Mietta's line. Whose voice speaks it is already held for Guillaume and Jerry in the clip spec (H5) and as a step of miadisabelle/mightyeagle#31, and the render refuses a voice without its owner's consent. (settled from rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md:78, rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md:117, /home/gmusic/salix/repos/assembly-emotion-render/README.md:15-16, /home/gmusic/salix/repos/assembly-emotion-render/README.md:78-80, miadisabelle/mightyeagle#31 Action Steps: "For C: say which voice speaks the line, and where its recording comes from")

## Expected Outputs

### Artifacts
- A child .pde folder for this follow-up under /usr/local/src/mightyeagle/.pde, with its input prompt
- A game specification folder in rispecs/ (name to be chosen) with its spec, its kin file and at least one drawing
- A list of the foundations a game specification needs and does not have
- A list of what is talked over with Jerry before the game uses his house's name or his work
- A list of the questions only Guillaume can answer

### Updates
- rispecs/README.md (the index names the new topic)
- rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md, held item H5, to name the emotion render as a candidate source of the recording once Jerry has spoken

### Communications
- One new issue for the game, in five sections, related to miadisabelle/mightyeagle#27, #28, #29, #30, #31, #32 and jgwill/Miadi#1087
- A report to Guillaume: what was asked and done, what is only named, what advances the parent and what diverges
- Nothing sent to Jerry and nothing installed: both wait for a conversation with him

## Action Stack

- [x] Receive the vision: a game within the Factory where two humans hunt for a Shared Spark with the help of their agents
- [x] Separate what is asked now (one issue and the specifications) from what is only named (the screenwalk, the install, the video) (depends on: Receive the vision: a game within the Factory where two humans hunt for a Shared Spark with the help of their agents)
- [x] Hold every use of Jerry's house name, his work and his voice tool until he has been talked with
- [ ] Commit this follow-up decomposition with its input prompt as a child of 1df1d471 and push it (depends on: Separate what is asked now (one issue and the specifications) from what is only named (the screenwalk, the install, the video))
- [x] Read what Shared Spark means in Jerry's words and in Episode 257, and what has already passed between the two people (depends on: Commit this follow-up decomposition with its input prompt as a child of 1df1d471 and push it)
- [ ] Read the older wish, Miadi Factory as Game, and what exists of it: @miadi/game, the Twine books, the review of academic fields (depends on: Commit this follow-up decomposition with its input prompt as a child of 1df1d471 and push it)
- [x] Read Gerico1007/assembly-emotion-render: what goes in, what comes out, its consent rule I2, and what it needs on eury (depends on: Commit this follow-up decomposition with its input prompt as a child of 1df1d471 and push it)
- [ ] Name the foundations a game specification needs and does not have, and the existing packets it can cite (depends on: Read the older wish, Miadi Factory as Game, and what exists of it: @miadi/game, the Twine books, the review of academic fields)
- [ ] Define what counts as a Shared Spark, who says so, and what is done with it (depends on: Read what Shared Spark means in Jerry's words and in Episode 257, and what has already passed between the two people)
- [ ] Define who plays and what each person's agents may and may not do for them (depends on: Define what counts as a Shared Spark, who says so, and what is done with it)
- [ ] List what must be talked over with Jerry before the game uses his house's name or his work (depends on: Define who plays and what each person's agents may and may not do for them)
- [ ] Write the game's specification in rispecs/ with its drawing beside it, standing on rispecs/pde/07 and rispecs/spec-system-binding (depends on: List what must be talked over with Jerry before the game uses his house's name or his work)
- [ ] Validate the drawing with the stateloom checks (depends on: Write the game's specification in rispecs/ with its drawing beside it, standing on rispecs/pde/07 and rispecs/spec-system-binding)
- [ ] Commit and push the specification and its drawing (depends on: Validate the drawing with the stateloom checks)
- [ ] File one issue for the game, in five sections, related to the issues of the parent's work (depends on: Commit and push the specification and its drawing)
- [ ] Relate the emotion render to clip 2D variation C as a candidate source of Mietta's recorded line, under the consent its rule asks (depends on: Read Gerico1007/assembly-emotion-render: what goes in, what comes out, its consent rule I2, and what it needs on eury)
- [ ] List the questions only Guillaume can answer, each asked once (depends on: Write the game's specification in rispecs/ with its drawing beside it, standing on rispecs/pde/07 and rispecs/spec-system-binding)
- [ ] Verify the issue has the five sections and full owner/repo#number references, and that nothing was installed or sent to Jerry (depends on: File one issue for the game, in five sections, related to the issues of the parent's work)
- [ ] Report what is asked and done, what is only named, and which parts advance the parent and which diverge (depends on: Verify the issue has the five sections and full owner/repo#number references, and that nothing was installed or sent to Jerry)

## Ambiguity Flags

- **""Shared Spark" as the name of a game and of a screenwalk"**
  - Suggestion: The name is Jerry's, and he gave it once as an album and once as his house and label; Episode 257 (miadi-chronicle://257) still carries the album title. Ask Guillaume whether the game keeps a working name until Jerry has agreed to this use of his house's name.
  - For the author: Is the game filed and specified under the name Shared Spark Hunting now, or under a working name until Jerry has agreed to this use of his house's name?
- **""hunting""**
  - Suggestion: What is hunted is not said: something already present in the two people's records that the agents find, or something the two make together. Nor is it said who declares a spark, whether both must agree, or what is done once one is found. The specification proposes one answer to each and marks it as a decision held for the two players.
- **""it could be part of the Shared Spark Hunting""**
  - Suggestion: The render can be a tool the game uses, a thing the two people found together (a spark), or content of the screenwalk. Name the three readings in the specification and leave the choice to the two people.
- **""the specifications for a game" beside the older wish Miadi Factory as Game"**
  - Suggestion: It is not said whether Shared Spark Hunting is the game that is the entry point into the whole system (@miadi/game, Twine books) or one game inside it, nor how many specifications are meant. Propose one topic folder that names the older wish as a relative, and ask Guillaume which of the two it is.
- **""With the help of our agents, of course""**
  - Suggestion: What an agent may do is open: propose a candidate spark, speak for its person, read the other person's sessions or files. The fourth open question of jgwill/Miadi#1085 (may one account show part of a transcript to another) is Jerry's. The specification states that an agent reads only its own person's house until both have agreed otherwise.
- **""which is the name of the new screenwalk that I created from my big prompt""**
  - Suggestion: The screenwalk's address is not given. Ask for it only if the specification or the issue is to be registered on it.
- **""So it's big""**
  - Suggestion: The size is stated and the phases are not. No foundations packet covers game design or game theory. Say whether a deep-research-foundations packet comes before the specification is taken past a proposal, and present the rest as phases.

## Settled

> Revised by `miaco decompose settle` on 2026-11-23T19:28:16.735Z (1 run: settlements/261123142816.json). Settled 9, for the author 1, open 20.

### For the author (1)

- Ambiguity: "Shared Spark" as the name of a game and of a screenwalk (suggested: The name is Jerry's, and he gave it once as an album and once as his house and label; Episode 257 (miadi-chronicle://257) still carries the album title. Ask Guillaume whether the game keeps a working name until Jerry has agreed to this use of his house's name.)
  - **Question:** Is the game filed and specified under the name Shared Spark Hunting now, or under a working name until Jerry has agreed to this use of his house's name?

### Settled from evidence (9)

- Ambiguity: "Create a new issue for that as well" (suggested: The repository is not named, and "that" can be the game alone or the game with the install. The parent put session and video issues in miadisabelle/mightyeagle and platform fixes in jgwill/Miadi. Confirm the repository, and that the issue is about the game only.)
  - The issue is about the game: "that" follows "a game within the factory", and the install is only dropped in passing. "As well" places it with the issues of this work, which the request put in the fork miadisabelle/mightyeagle (#27 to #32). [`prompt: "it could be new specifications where we will try to create a game within the factory. So it's big. Create a new issue for that as well"`, `prompt: "So basically, I'm just dropping it that to you"`, `.pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/input-prompt.md ("you'd fill in an issue forecah of them in fork miadisabelle/mightyeagle")`, `gh issue list -R miadisabelle/mightyeagle: #27 to #32, created 2026-11-23`]
- Ambiguity: "hunting for Shared Spark between two humans" (suggested: The two humans can be Guillaume and Jerry, or any two people of the Factory. State whether the first specification is written for these two and generalized later, or for any pair from the start.)
  - The request's words make it a game for two humans in general, with Guillaume among the hunters ("we"). Jerry's own account of Shared Spark is the story of two creators who share sparks; whether he plays is his to say and belongs to what is talked over with him. [`prompt: "a game where we are hunting for Shared Spark between two humans"`, `/srv/miadi/episodes/miadi-chronicle/_staging_for_new_episodes/jerry-label-musical-belt-261114/jerry-answers-261114.md:89`]
- Ambiguity: "Jerry is telling me to install the assembly emotion render" and "I'm just dropping it that to you" (suggested: Where it is installed (Guillaume's machine, the mia account on eury, gaia), by whom and when are not said, and the second sentence suggests no action is asked. Treat the install as named only, and ask Guillaume whether he wants it prepared in the mia account after Jerry confirms.)
  - The install is not asked of this session: Jerry's instruction is addressed to Guillaume, and Guillaume says he is only dropping it here. Nothing is installed in the mia account. [`prompt: "Jerry is telling me to install the assembly emotion render"`, `prompt: "So basically, I'm just dropping it that to you"`, `ls /home/mia/*emotion* /home/mia/salix /usr/local/src/*emotion*: none exist`, `/home/gmusic/salix/repos/assembly-emotion-render/README.md:27`]
- Ambiguity: "it's going to help the generation of the video for the follow-up of this decomposition" (suggested: The video can be clip 2D variation C, which needs a recording of Mietta's line, or a new video about this follow-up. The render clones a voice from a short recording, and its rule I2 asks the consent of the person whose voice it is. Ask whose voice Mietta's line would use.)
  - The video is clip 2D variation C, the only shot that needs a recording of Mietta's line. Whose voice speaks it is already held for Guillaume and Jerry in the clip spec (H5) and as a step of miadisabelle/mightyeagle#31, and the render refuses a voice without its owner's consent. [`rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md:78`, `rispecs/media-generation/03-mietta-miaco-pragmatics-sequences.spec.md:117`, `/home/gmusic/salix/repos/assembly-emotion-render/README.md:15-16`, `/home/gmusic/salix/repos/assembly-emotion-render/README.md:78-80`, `miadisabelle/mightyeagle#31 Action Steps: "For C: say which voice speaks the line, and where its recording comes from"`]
- Action: Receive the vision: a game within the Factory where two humans hunt for a Shared Spark with the help of their agents
  - The vision is received and recorded: Guillaume's words are kept verbatim in the request, and the follow-up decomposition states it as its primary intent. [`prompt: "the specifications for a game where we are hunting for Shared Spark between two humans. With the help of our agents, of course."`, `.pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/2611231425--f74bd839-eb4d-4aa7-a286-e5f1ca08c0eb/pde-f74bd839-eb4d-4aa7-a286-e5f1ca08c0eb.md`]
- Action: Separate what is asked now (one issue and the specifications) from what is only named (the screenwalk, the install, the video)
  - Done in the follow-up decomposition: asked now are one issue and the specifications. The screenwalk, the install of the emotion render and the video are only named. [`.pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/2611231425--f74bd839-eb4d-4aa7-a286-e5f1ca08c0eb/pde-f74bd839-eb4d-4aa7-a286-e5f1ca08c0eb.md:14`, `.pde/2611231353--1df1d471-604f-4253-bcd2-46ace4d8e19e/2611231425--f74bd839-eb4d-4aa7-a286-e5f1ca08c0eb/pde-f74bd839-eb4d-4aa7-a286-e5f1ca08c0eb.md:92`, `prompt: "Create a new issue for that as well, and the specifications for a game"`]
- Action: Hold every use of Jerry's house name, his work and his voice tool until he has been talked with
  - The hold is in force: no game issue or specification uses the name yet, the render is not installed in the mia account, and no issue is assigned to Gerico1007. [`gh issue list --search "game in:title" on jgwill/Miadi and miadisabelle/mightyeagle: none`, `ls rispecs/*game* rispecs/*spark* packages/*game*: none`, `ls /home/mia/*emotion* /home/mia/salix: none`, `gh issue list --assignee Gerico1007 on jgwill/Miadi and miadisabelle/mightyeagle: 0 each`]
- Action: Read what Shared Spark means in Jerry's words and in Episode 257, and what has already passed between the two people
  - Done and recorded in the request's section 2: Jerry said album by phone on 2026-11-14 and house and label by email on 2026-11-15, Episode 257's folder still carries the album title, and four things have passed between the two people. [`/srv/miadi/episodes/miadi-chronicle/_staging_for_new_episodes/jerry-label-musical-belt-261114/jerry-answers-261114.md:88-89`, `/srv/miadi/episodes/miadi-chronicle/_staging_for_new_episodes/jerry-label-musical-belt-261114/jerry-answers-261114.md:123`, `/srv/miadi/episodes/miadi-chronicle/2026-11-14-episode-257-shared-spark-the-album-of-two-creators-who-share-sparks`, `prompt: "What has already passed between the two people, each a thing one made and the other took up"`]
- Action: Read Gerico1007/assembly-emotion-render: what goes in, what comes out, its consent rule I2, and what it needs on eury
  - Done and recorded in the request's section 2, confirmed against the README: a tagged script in, a wav and a JSON record out, Chatterbox, rule I2 on consent, Python 3.11, uv and ffmpeg. One detail to carry: emotion tags work only with the English turbo engine, and the multilingual engine that speaks French has no tags and does not fit on a 4 GB GPU. [`/home/gmusic/salix/repos/assembly-emotion-render/README.md:1-8`, `/home/gmusic/salix/repos/assembly-emotion-render/README.md:15-16`, `/home/gmusic/salix/repos/assembly-emotion-render/README.md:22`, `/home/gmusic/salix/repos/assembly-emotion-render/README.md:27`, `/home/gmusic/salix/repos/assembly-emotion-render/README.md:113`, `05fb3c6`]

### Open (20)

- Ambiguity: "hunting" (suggested: What is hunted is not said: something already present in the two people's records that the agents find, or something the two make together. Nor is it said who declares a spark, whether both must agree, or what is done once one is found. The specification proposes one answer to each and marks it as a decision held for the two players.)
- Ambiguity: "it could be part of the Shared Spark Hunting" (suggested: The render can be a tool the game uses, a thing the two people found together (a spark), or content of the screenwalk. Name the three readings in the specification and leave the choice to the two people.)
- Ambiguity: "the specifications for a game" beside the older wish Miadi Factory as Game (suggested: It is not said whether Shared Spark Hunting is the game that is the entry point into the whole system (@miadi/game, Twine books) or one game inside it, nor how many specifications are meant. Propose one topic folder that names the older wish as a relative, and ask Guillaume which of the two it is.)
- Ambiguity: "With the help of our agents, of course" (suggested: What an agent may do is open: propose a candidate spark, speak for its person, read the other person's sessions or files. The fourth open question of jgwill/Miadi#1085 (may one account show part of a transcript to another) is Jerry's. The specification states that an agent reads only its own person's house until both have agreed otherwise.)
- Ambiguity: "which is the name of the new screenwalk that I created from my big prompt" (suggested: The screenwalk's address is not given. Ask for it only if the specification or the issue is to be registered on it.)
- Ambiguity: "So it's big" (suggested: The size is stated and the phases are not. No foundations packet covers game design or game theory. Say whether a deep-research-foundations packet comes before the specification is taken past a proposal, and present the rest as phases.)
- Action: Commit this follow-up decomposition with its input prompt as a child of 1df1d471 and push it
- Action: Read the older wish, Miadi Factory as Game, and what exists of it: @miadi/game, the Twine books, the review of academic fields
- Action: Name the foundations a game specification needs and does not have, and the existing packets it can cite
- Action: Define what counts as a Shared Spark, who says so, and what is done with it
- Action: Define who plays and what each person's agents may and may not do for them
- Action: List what must be talked over with Jerry before the game uses his house's name or his work
- Action: Write the game's specification in rispecs/ with its drawing beside it, standing on rispecs/pde/07 and rispecs/spec-system-binding
- Action: Validate the drawing with the stateloom checks
- Action: Commit and push the specification and its drawing
- Action: File one issue for the game, in five sections, related to the issues of the parent's work
- Action: Relate the emotion render to clip 2D variation C as a candidate source of Mietta's recorded line, under the consent its rule asks
- Action: List the questions only Guillaume can answer, each asked once
- Action: Verify the issue has the five sections and full owner/repo#number references, and that nothing was installed or sent to Jerry
- Action: Report what is asked and done, what is only named, and which parts advance the parent and which diverge
