# Podcast dialogue — status

2026-11-03, Episode 569 (miadi-chronicle://569), jgwill/Miadi#920.

## Runs today

- `Prompt Store`: seven prompts in the `ceremony` domain at version 1, labelled `production`: `miadi-podcast-academic-survey`, `miadi-podcast-dialogue`, `miadi-podcast-persona-{mia,ava,miette,mino,tushell}`. Held on Episode 569 under `tracing:`.
- `Composer`: `scripts/podcast-prompts.mjs` in the `mia-ava-podcast` skill (jgwill/miadi-orchestration-kit, `claude/miadi-witness`, skill 0.7.0).
- `Dialogue Publish`: `produceDialogue` in `@miadi/voice`.
- `Dialogue Route`: `POST /api/voice/dialogue` in the Miadi app, served on :3335.
- `Voice Client Call`: `publishDialogue` and the number matcher in `@miadi/voice-client`.
- `Agent Tool`: `voice_publish_dialogue` in `@miadi/voice-mcp`.

## Not built

- A generation trace per dialogue in the prompt store, linking each written dialogue to the prompt versions as a generation. Today the versions travel in the voice records' `metadata.prompts` and in the episode's status.
- Removing or marking the turns of a dialogue that failed after its first turn.
- A display identity for persona `dialogue` in the voice portal.
- Seat tokens for Miette and Tushell, needed to post a five-voice dialogue in a talking circle.
