# Podcast Dialogue

Enables a person to hear an agent's work as one podcast track: several named voices, each with its own personality, written from prompts the person can revise, and played in one go on a phone.

## Desired Outcome

A listener presses play once and hears a conversation between up to five voices about the work agents did. Each voice says something different because each is written from its own personality. The listener, or an agent with them, revises the prompts that write the podcast, and the next podcast is written from the revision. Every recording says which prompt versions wrote it.

## Current Reality

Before this spec: a voice layer that speaks one persona per call, a skill that writes a two-host dialogue as text, and a talking circle where a person answers each turn. A dialogue spoken through the voice layer became one clip per turn, ordered only by time, and the prompts that shaped the writing lived inside the skill's text.

## Components

### Prompt Store

Holds the prompts that write a podcast, each with numbered versions and labels, in the ceremonial domain of the language-model operations store.
- **Behavior:** A prompt is read by name and label; the label `production` names the version in use. A revision adds a version and never overwrites one. Moving a label back restores an earlier version. Every read returns the version number, so a caller can say which version it used.
- **Layout:** Seven prompts: `Survey Prompt`, `Dialogue Prompt`, and one `Persona Prompt` per voice.

### Survey Prompt

Pass one. Asks for the academic fields the work involves, each under 55 words, at most two subfields per field, starting with an "Academics" heading. Takes one variable, `source`: the agent's output.

### Dialogue Prompt

Pass two. Asks for the dialogue: an opening, one segment per field of the survey, short loops that explain a term at most two levels down, a stay on the most relevant field, and a close that names what waits on the listener and what the work changes for people. States the rules for the ear: labelled turns, no paths or ids, short sentences, a number only when it carries the point, "I" only for the speaker's own acts.
- **Behavior:** Takes `listener`, `cast`, `minutes`, `context`, `survey`, `source`. Its configuration names the default cast (Ava, Mia, Miette, Mino, Tushell), the default listener and length, and the voice tool.

### Persona Prompt

One per voice. Says who the voice is, what it does in the dialogue, its personality, how it speaks, and what it never does. Built from the voice layer's own persona definition, so the personality written and the voice heard belong to the same persona.
- Mia names structure and explains the technical work. Ava asks what a listener would ask and stays on the most relevant field. Miette says what a choice means for the people it touches. Mino says what is verified and whose move is next. Tushell connects the work to what the chronicle already holds.

### Composer

Fills the prompts from the store for one dialogue.
- **Behavior:** For pass one, fills the `Survey Prompt` with the source. For pass two, reads the `Dialogue Prompt` and each cast member's `Persona Prompt` at the label asked (default `production`), fills each persona with the listener, joins them as the `cast` block, fills the dialogue prompt, and reports every prompt name and version it used. Refuses when a prompt has no version under the label, or when a placeholder is left unfilled.
- Turns a written dialogue into an ordered list of `DialogueTurn`, mapping each label to its persona, and refuses text after the first turn that no cast member says.

### Dialogue Publish

Produces the audio of a dialogue.
- **Behavior:** Checks every turn before any audio is made: the persona is producible, the text is not empty and not too long, at most 40 turns. One refused turn refuses the whole dialogue; no voice is ever replaced by a default. Then produces each turn in order, as a single voice is produced, with the same return address and episode binding, and writes on each turn its place: dialogue id, turn number, total. Joins the turns' audio in order into one track, each turn resampled to one rate and followed by a short silence (350 ms by default) so the listener hears the change of speaker. Records the joined track as one more voice, persona `dialogue`, bound to the same episode, carrying the dialogue id, the cast, the turn ids, and any passengers the caller gave (such as the prompt versions).
- If a turn fails after others were produced, the answer names the turns already produced. If the first turn's return address is refused, nothing is produced and the refusal is returned as it is.

### Dialogue Route

`POST /api/voice/dialogue`, writer access only.
- **Behavior:** Applies the same checks as the single-voice publish route, in the same order: access, turns, return address, episode folder name, passengers. Answers `201 { dialogue, turns, joined }`, `400` with every problem for a refused dialogue or return address, `504` when the voice engine times out.

### Voice Client Call

`publishDialogue(request)` sends a `DialogueRequest` to the route and returns its answer. Its deadline grows with the number of turns and the length of the text.
- Resolves an episode reference by number in every form a person writes: `569`, `ep569`, `episode-569`, and finds zero-padded folders (`ep44` finds `episode-044`).

### Agent Tool

`voice_publish_dialogue`, on the voice MCP server.
- **Behavior:** Resolves the episode the agent names and refuses an episode it cannot find. Passes the turns, the return address and the passengers to the client, and answers with the joined track's playable address first and each turn's after it.

### Podcast Request

A person sends text, a session, or both, and receives a track without opening a session of their own. `POST /api/voice/podcast` in the Miadi app takes `{ content?, session?, episode?, ceremony?, focus?, listener?, cast?, minutes?, lang?, writer?, team? }`. `session` is a tmux session's name or an agent session's id. Its last message is what the podcast speaks about when no content is sent. The cast defaults to Ava and Mia, the team to T6 and the writer to the Sonnet class. The launcher and the model come from the host's table, never from the request. A start takes a named person who holds `tide_submit`.

The request lives in a folder, `$MIADI_FACTORY_DIR/podcasts/<yyMMddHHmm>-<8 hex>`, and the terminal on the team starts in it. `GET /api/voice/podcast/<id>` reads its state from the files: `started`, `handoff`, `written`, `published` with `listen`, `failed` or `refused`.

### Reading Handoff

`podcast-run.mjs handoff <folder>` in the `mia-ava-podcast` skill takes no writing model. Code lists the candidates: the session's earlier exchanges and digest, the files the message names, the files the session wrote, and the text files of the episodes it names. A candidate is a text file under `MIADI_PODCAST_READ_ROOTS`, never a dotfile store, and never a file that looks as if it holds a key. `read-gate.mjs` (Episode 564) judges each one with the message as what is already known. A file scores relevant times new, the best that fit `MIADI_PODCAST_READ_LINES` (500) are admitted, and a file under 0.4 stays closed. When Jev gives no answer, the writer chooses and says so.

## Data

### DialogueTurn
- `persona`: a producible persona id.
- `text`: what that voice says.
- `lang`: optional, `en` or `fr`.

### DialogueRequest
- `turns`: ordered `DialogueTurn`, 1 to 40.
- `episode`, `lang`, `source`, `project_path`, `dialogue_id`, `gap_ms` (0 to 3000), `metadata`: optional.
- `origin`: the publisher's return address, required.

### Dialogue Position (on each turn's record)
- `dialogue.id`, `dialogue.turn`, `dialogue.of`.

### Joined Track (a voice record)
- `persona`: `dialogue`.
- `text`: every turn, labelled with its voice's name.
- `metadata.dialogue`: `id`, `of`, `cast`, `turns` (the turn record ids), `joined: true`.
- `metadata.prompts`: when given, the prompt versions that wrote the dialogue.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Hearing the Factory during a screenwalk

**User Intent**: The listener wants to understand what agents did, on a phone, without reading a terminal.
**Current Reality**: The work is spread across sessions, commits and episodes.
**Natural Progression Steps**:
  1. An agent writes the survey and the dialogue from the stored prompts, in the five voices.
  2. The agent publishes the dialogue to the episode; the voice layer speaks each turn and joins them.
  3. The listener opens the episode on the phone and plays the joined track once.
**Achieved Outcome**: The listener follows the work by ear and answers what needs them.
**Supporting Features**: `Composer`, `Dialogue Publish`, `Agent Tool`.

**Creative Advancement Scenario**: Revising how the podcast is written

**User Intent**: The listener wants a voice to speak differently, or the shape of the dialogue to change.
**Current Reality**: Each recording names the prompt versions that wrote it.
**Natural Progression Steps**:
  1. An editorial review points at a sentence and names the prompt behind it.
  2. The listener or an agent adds a new version of that prompt and moves `production` to it.
  3. The next dialogue is composed from the new version.
**Achieved Outcome**: The podcast changes without a code change, and the earlier version stays available.
**Supporting Features**: `Prompt Store`, `Composer`.
