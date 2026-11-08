# Podcast dialogue — status

2026-11-03, Episode 569 (miadi-chronicle://569), jgwill/Miadi#920.

## Runs today

- `Prompt Store`: seven prompts in the `ceremony` domain at version 1, labelled `production`: `miadi-podcast-academic-survey`, `miadi-podcast-dialogue`, `miadi-podcast-persona-{mia,ava,miette,mino,tushell}`. Held on Episode 569 under `tracing:`.
- `Composer`: `scripts/podcast-prompts.mjs` in the `mia-ava-podcast` skill (jgwill/miadi-orchestration-kit, `claude/miadi-witness`, skill 0.7.0).
- `Dialogue Publish`: `produceDialogue` in `@miadi/voice`.
- `Dialogue Route`: `POST /api/voice/dialogue` in the Miadi app, served on :3335.
- `Voice Client Call`: `publishDialogue` and the number matcher in `@miadi/voice-client`.
- `Agent Tool`: `voice_publish_dialogue` in `@miadi/voice-mcp`.

- `Podcast Request`: `POST /api/voice/podcast`, `GET /api/voice/podcast` and `GET /api/voice/podcast/<id>` in the Miadi app (2026-11-06).
- `Reading Handoff`: `scripts/podcast-run.mjs` in the `mia-ava-podcast` skill 0.8.0 (2026-11-06). Its bars are starting lines, not calibrated.

## Not built

- A generation trace per dialogue in the prompt store, linking each written dialogue to the prompt versions as a generation. Today the versions travel in the voice records' `metadata.prompts` and in the episode's status.
- Removing or marking the turns of a dialogue that failed after its first turn.
- A display identity for persona `dialogue` in the voice portal.
- Seat tokens for Miette and Tushell, needed to post a five-voice dialogue in a talking circle.
- A place for podcasts on `ecrire.sanctuaireagentique.com`, and beats from a podcast at the Author's Desk.
- Other hosts: every part reads this host's roots and launcher unless named by `MIADI_FACTORY_DIR`, `MIADI_PODCAST_READ_ROOTS`, `MIADI_PODCAST_LAUNCH` and `MIADI_READ_GATE`. No package or plugin of its own exists.
- Which teams Ava belongs to. Guillaume, 2026-11-06: T5 and T6 for the podcast, Mia's role in T8, Ava in T3 and possibly T1. A request names one team, and `teams.json` is unchanged.
