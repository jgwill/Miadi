## Examples

* These examples are going to help achive full automation of some processes
* @stcmastery Extract and Expand our various Data Schemas results of the automated analysis of the examples
* @stcgoal KINSHIP.md automated upgrade on schemas changes and ways to affect downstream development such as What is the role of 'miadi-code' in the overall architecture given the context of examples is proposing data schemas versions ?

### State that is Automating Analysis of this file

* As this content would be saved during my sessions here, there would be an agent that has a watcher and as the content of this file changes, it would trigger an analysis of the changes and update the relevant data schemas accordingly or anything else implied.
* Another approach is to work in a sandbox that cloned the repository and have that process happening on git commits to the repository on the sandbox, on push or on pull on the server side.  There could be both approaches working together and storing in something like a ceremony memory such as the `mcp-medicine-wheel` is offering.

### Gist Sharing of Agent Sessions

#### Case Study: Session ID: 566f21f4-e747-4a20-a352-6415f0dae67f

\`\`\`yaml
name: 00-cxp-mia-code--566f21f4-e747-4a20-a352-6415f0dae67f--2601311627.md
gistUrl: https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82
host: gaia.jgwill.com
user: jgi
path: /src/mia-code

\`\`\`

* `https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82` is an example of a shared gist from Session ID: 566f21f4-e747-4a20-a352-6415f0dae67f Started: 2026-01-31, 4:27:41 p.m. Duration: 158m 10s Exported: 2026-01-31, 7:05:51 p.m.
* Observing that it is possible to choose a hashtag `<a name=...>` within `https://gist.github.com/jgwill/b28fe83a784238ab949beb90f623ff82#summary` that can help us navigate to specific sections of the gist.
* I manually looked at the context and imported additional files that help understand the context in which it has been ran into.  @stcmastery Session/Ceremony registration on post-processing of the session gist export -> It is possible to run arguments `copilot <...> --share-gist                        Share session to a secret GitHub gist after completion in non-interactive mode` otherwise it had to be done by the user.  Potential triggering mecanism is a monitoring of some clipboard type such as URL handler monitoring or OS level monitoring of clipboard changes to detect a gist URL copied to clipboard and then trigger the post-processing automatically and given that this runs on the terminal where the session is exported, the client computer clipboard can be accessed to get the gist URL but there probably also a way to run a monitoring agent that would run on the server side and receive client clipboard changes through some secure channel.




### Observation from GitHub Event (2026-02-12T04:52:19Z)

- **Issue**: #169 - Local Script migration
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-02-12T13:52:27Z)

- **Issue**: #155 - MCP Remote server
- **Event**: issues
- **Author**: vercel[bot]
- **Context**: No comment body


### Observation from GitHub Event (2026-02-17T18:40:53Z)

- **Issue**: #174 - Global Reference Cross-Attention (GRCA) module: core idea and mechanics
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:47:54Z)

- **Issue**: #92 - claude-agent-sdk  run local agents. @miadisabelle notes jgwill/Miadi#87 2510311410
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:50:26Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:51:59Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:56:33Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T20:56:33Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: Copilot
- **Context**: The addSceneEmbedding function does not validate that the memory bank exists before attempting to add embeddings to it. If a non-existent bankId is provided, the function will silently create Redis keys without a parent bank, potentially leading to orphaned embeddings. Consider adding a bank existence check at the start of this function, similar to how queryCrossAttention validates the bank exists.
\`\`\`suggestion
): Promise<SceneEmbedding> {
  // Ensure the target memory bank exists before adding


### Observation from GitHub Event (2026-02-18T21:01:36Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:01:36Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: jgwill
- **Context**: maybe what you are doing will enable viewing what is achieved in each universe...


### Observation from GitHub Event (2026-02-18T21:05:11Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:05:58Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:06:51Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:08:06Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:09:58Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: Copilot
- **Context**: Updated in bbef6c4 — changed the spec wording from "processes" to "building toward processing" to accurately reflect the foundational/intentional stage of the three-universe framework.


### Observation from GitHub Event (2026-02-18T21:09:59Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:11:20Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:26:51Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-18T21:29:54Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:39:30Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:39:31Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: jgwill
- **Context**: that's good, as we are still in the stages of implementing this experimentation, but in the future we will want to add more projects(stories) through developing put into storyboards images or whatever this feature is going to enable us to create probably something that's gonna be useful for creating the movies or the media production later on in the pipeline


### Observation from GitHub Event (2026-02-20T19:41:48Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:51:55Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:52:16Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-02-20T19:52:20Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request_review_comment
- **Author**: Copilot
- **Context**: Added a "Future Development: Multi-Project Storyboard Pipeline" section to the RISE spec in 01ae333. It maps the path from the current single-story seed → multiple story projects → scene-to-image prompt generation → storyboard visualization → video sequence assembly, with a capability status table tracking what's implemented vs. planned vs. future.


### Observation from GitHub Event (2026-02-20T19:53:53Z)

- **Issue**: #0 - Untitled
- **Event**: pull_request
- **Author**: Copilot
- **Context**: No comment body


### Observation from GitHub Event (2026-03-01T18:31:33Z)

- **Issue**: #183 - GUillaume.__.md
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-03-05T03:36:19Z)

- **Issue**: #92 - claude-agent-sdk  run local agents. @miadisabelle notes jgwill/Miadi#87 2510311410
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body

### Observation from GitHub Event (2026-03-08T00:23:35Z)

- **Issue**: #205 - scripts/system-setup.sh
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-09T11:31:55Z)

- **Issue**: #200 - Rethink the Lattice
- **Event**: issues
- **Author**: avadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-03-09T11:32:04Z)

- **Issue**: #200 - Rethink the Lattice
- **Event**: issues
- **Author**: avadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:56Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:56Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:56Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:57Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:24:57Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:25:02Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-03-12T01:25:24Z)

- **Issue**: #213 - RCV-FAMC-Ava-and-Jung--260311--7cedee50-7e4d-4c5f-b58f-ce2c25738f24
- **Event**: issue_comment
- **Author**: jgwill
- **Context**: # [Open Claude Letters Artefact](https://claude.ai/public/artifacts/db89b06f-f5a7-4e8b-a503-fa6ef24601cb)

### Observation from GitHub Event (2026-05-08T21:37:57Z)

- **Issue**: #248 - Observe evolution of : Miadi/.pde/2604230524--e2a4a449-19c6-4aa2-9475-d4a21ec56565
- **Event**: issue_comment
- **Author**: jgwill
- **Context**: ## PDE Archive Update: Medicine Wheel Milestone-Root Meta Refresh

**Folder**: `.pde/2604230524--e2a4a449-19c6-4aa2-9475-d4a21ec56565/`  
**Committed**: Commit a04ef32  
**Tracking**: jgwill/Miadi#303 (PDE forest archival initiative)

Meta.json timestamp and status updated for milestone 3 (Medicine Wheel × Miadi — Full Integration v0.2) evolution tracking. PDE artifact lineage now complete and durable.


### Observation from GitHub Event (2026-05-21T16:22:40Z)

- **Issue**: #343 - investigate:_newsession_with_tmux_focus_narrative() potential applications
- **Event**: issues
- **Author**: jgwill
- **Context**: No comment body


### Observation from GitHub Event (2026-06-29T10:45:09Z)

- **Issue**: #455 - [mc] [WIP] Episode Followup - Winter Solstice Ceremony Prompt as Canvas Design Surface
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-20T20:27:32Z)

- **Issue**: #504 - jgwill/eury#2
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-20T22:00:13Z)

- **Issue**: #504 - jgwill/eury#2
- **Event**: issue_comment
- **Author**: miadisabelle
- **Context**: - jgwill/eury#2


### Observation from GitHub Event (2026-07-24T14:35:15Z)

- **Issue**: #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-24T14:41:48Z)

- **Issue**: #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body


### Observation from GitHub Event (2026-07-24T16:25:47Z)

- **Issue**: #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297
- **Event**: issue_comment
- **Author**: miadisabelle
- **Context**: ## Nyro/Yaupon Composition Link

Chronicle episode 297 directory created on yaupon (ilex):
`2026-07-24-episode-297-mino-bimaadizi-daa-stc-bot-ceremony/`

Composition folder:
`~/compositions-nyro/ep297-coaiajs-composition-prompt-pipeline/`

### What was done on this side

1. Retrieved `miadi-stcbot` Langfuse prompt (v6, chat type) via direct API (Ceremony/ilex credentials)
2. Created `coaiajs` skill at `~/.agents/skills/coaiajs/` with symlink in `~/.claude/skills/`
3. Logged integration intent as


### Observation from GitHub Event (2026-07-24T17:29:26Z)

- **Issue**: #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297
- **Event**: issues
- **Author**: miadisabelle
- **Context**: No comment body

