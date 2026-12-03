# Reading before the walkthrough (2026-12-03)

What the session holds before William goes through Jerry's page. Observed facts carry where they were seen. Proposals are marked as proposals.

## What Jerry's page will address (from the screenshots)

| code | reading | kind |
|---|---|---|
| F11 | Jerry is preparing a second connector beside the factory's: a guarded door (`jamai-mcp.gmusicassembly.com`, recommended) through which ChatGPT uses the JamAI tools that live on Eury. Nothing is built. D1 and D2 hold construction. | observed on the page |
| F12 | G.Music now runs its own identity service (Authentik) on Eury, reachable only from Eury. The application "Miadi" was registered in it at 00:24. The phase 1 pull request is open. | observed on the page |
| F13 | D5 names the factory directly: "ask William's team before copying their sign-in code (the Miadi connector, Chimera)". That code is jgwill/Miadi `packages/connector`. D8 already copies its token lifetimes. | observed on the page and on disk |
| F14 | The page itself is a model of a decision space for one person: listen first, see, decide in a suggested order, with the recommended answer beside each decision and a note where the page is uncertain. | observed on the page |
| F15 | The JamAI door carries the same tools Orpheus needs in its music pane (render ABC, hear chords, separate stems, publish a melody). jamai-core's MCP server has 11 tools today. | page and miadisabelle/jamai-core `mcp/jamai-mcp` |

## What this means for the Orpheus companion (proposals)

| code | proposal |
|---|---|
| P1 | The music pane reaches JamAI through Jerry's door once it exists, and through the local `jamai-mcp` until then. One tool contract, two ways in. |
| P2 | Who knocks at the JamAI door (D1) and who sits in a ceremony (jgwill/Miadi#1184) are the same question asked in two houses. If Miadi becomes an Accounts application, a seat can carry a G.Music identity. This is for Guillaume and Jerry to settle. |
| P3 | The "listen, see, decide" shape of Jerry's page is a candidate layout for the companion's feed when it presents held decisions. |
| P4 | The guard "publishing a melody is confirmed each time" matches the consent ledger of `@miadi/ava8-atelier`. Orpheus keeps one rule for both. |

## Where this session sits among ceremony types

Episode 587 (miadi-chronicle://587) defines the model: a session is born in one ceremony and reaches another by crossing a threshold. Its ceremony types are the hearth, "going within", and the open ceremonies "build" and "create".

The kit's `teams/teams.json` lists T1 to T9 (T10 on a branch). William's correction: these are ceremony types, not teams. Read that way, this session touches three of them:

| kit entry today | why this session touches it |
|---|---|
| T5 Production context exploration | It gathers context sets and reads a partner's space before any build. |
| T9 Story | It prepares the story and cinema pane and the fiction that mirrors the day's facts. |
| T10 Embodied Performance & Capture (branch only) | The drum, the movement and the land capture belong here. |

Proposal: this session was born in a "create" ceremony of Episode 587 and would take a second seat in the development-companion ceremony that Episode 339 (miadi-chronicle://339) began. William names the type. Nothing in the kit was changed.

## Held for William and Jerry

| code | question | who |
|---|---|---|
| Q4 | "Eva's workspace": is it Ava's workspace, and which repository (avadisabelle/workspace is in scope)? | William |
| Q5 | "getting influence" on Episode 587: getting into its flow, or influencing it? | William |
| Q6 | Which ceremony type or types does this session belong to? | William |
| Q7 | Does the rename from teams to ceremony types happen today in the kit, or is it recorded as an issue first? | William |
| Q8 | Does Orpheus use JamAI's tools through Jerry's door, and under which D1 option? | William and Jerry |
| Q9 | Is the drum a movement read live or a sound heard (Q1 of the first report)? | William |

Q1 to Q3 are in the session's first report: the drum as gesture or sound, where the experiment records, and which branch the work builds on.

## Published

The interface design in this room, `orpheus-companion-interface.html`, is published as a private page: https://claude.ai/artifact/WCEqk69zGRoaffnyz8hEVG

## Added 2026-12-03: stems and rendering

William relayed Jerry's question on stems. Answer from the code of jamai-core 0.5.0: it separates stems (`jamai_separate`, Demucs) and does not generate them (`jamai-render` is one FluidSynth pass into one WAV). The specification, vocabulary and ERD are in miadisabelle/jamai-core `rispecs/stems-and-rendering/`, pull request https://github.com/miadisabelle/jamai-core/pull/1, which also brings the fork from 0.4.4 to upstream 0.5.0. The interface page gained a "Stems and rendering" section and a JamAI tools view in the music pane.

## Added 2026-12-03: one word, two acts

William and Jerry noticed that "stem" and "generate" each name two different acts. Jerry reported that Suno Pro splits a creation into stems and that Suno Premier splits it into MIDI tracks (not verified by this session). In the specification's terms these are **separate** and **transcribe**, both on finished audio. jamai-core does the first locally (`jamai_separate`) and part of the second (`jamai_melody`, `jamai_chords_audio`). The third act, **render** from a score, is the one a subscription cannot offer.

The specification now reserves four verbs (render, separate, transcribe, compose with a model), drops "generate", gives three naming options and recommends O1: rendered stem, separated stem, written track, transcribed track, with an `origin` field on every file. Five rules for libraries and agents are in miadisabelle/jamai-core `rispecs/stems-and-rendering/SPEC.md`, section "One word, two acts" (commit `22e4862`, pull request https://github.com/miadisabelle/jamai-core/pull/1). The interface page carries the same section. The proposed tool is renamed `jamai_render_stems`.

Held: Q10 which naming option (Jerry and William). Q11 whether a local transcription of a whole song into several tracks is wanted.

## Added 2026-12-03: the name, and mcp-suno

William objected that `jamai-stems` contradicts Suno's stems. The name is withdrawn: no JamAI command is named "stems" alone. Rendering voice by voice is `jamai-render --stems` and `jamai_render_stems`. `mcp-suno` 2026.11.30.3 was installed in an isolated environment and its 48 tools listed, none called. It is AceDataCloud's paid service, not Suno's server. Its stems tools separate, `suno_get_midi` transcribes, `suno_add_stem` composes, none renders. Stems are audio on both sides. The comparison is in miadisabelle/jamai-core `rispecs/stems-and-rendering/suno-stems-compared.md` (commit `7fb939e`). Held: Q12 whether `mcp-suno` is wanted at all.

## Added 2026-12-03: two words, two commands, built

William chose two words, one per act, and "stem" for neither: a **strand** is one voice rendered from the score, a **cutout** is one part separated from a recording. He asked for the code. Built in miadisabelle/jamai-core, commit `670f7f4`, pull request https://github.com/miadisabelle/jamai-core/pull/1: `jamai-strands` and `jamai-cutouts`, each with an `only <name>` sub-command, and the MCP tools `jamai_strands` and `jamai_cutouts`. The branch also holds upstream's `listen-ecoute-ab-261129` (merge `1fcf2bb`).

Measured: self-test 152 passed, 0 failed. Strands summed equal the whole render to -63 dB. The guitar cutout, on a rendered score of flute, guitar and bass, holds 60 % of the true guitar, 2 % of the flute, 9 % of the bass. No real recording tried.

For the Orpheus music pane: the JamAI view can now call `jamai_strands` for a score and `jamai_cutouts` for a take.
