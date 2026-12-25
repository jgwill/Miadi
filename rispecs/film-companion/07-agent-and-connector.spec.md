# 07 The agent and the connector

> Part of [`SPEC.md`](./SPEC.md). Drawn in [`an-agent-prepares-an-inquiry.sqdf.json`](./an-agent-prepares-an-inquiry.sqdf.json).

## Creative intent

An agent understands a film the way its person can: by window, by concept, with sources. It brings back a question the person recognises as their own.

## Current reality

The connector is `@miadi/connector` 0.1.63 and registers 64 tools [S13] [OB15]. Two of them already write what this work needs at its end:

- `open_inquiry` records an open question with its references and its circle.
- `comment_on_episode` publishes a comment, optionally at a position of a media file. Every signed-in person who may open the episode reads it, a visitor does not, and when its author sits in the episode's Root Circle it is also said there as a turn. Nothing is kept that is not published [OB14].

The two have different readers. An inquiry is read by its author, by an agent its author trusts in full, by the people seated in a circle of an episode it names, by those it is shared with, and by whoever holds Miadi's read access [S28].

No tool reads a companion [S25]. With `get_evidence` and `read_episode_file` an agent reads an episode's text and JSON files one at a time, when its sign-in allows it (V3) [S13].

## Four reading tools (proposed)

They enter through the connector's capability review, reading first, as jgwill/Miadi#1309 asks. None of them writes.

| | tool | takes | answers |
|---|---|---|---|
| **RT1** | `list_film_companions` | `episode` | for each companion the caller may open: id, version, film version and digest, language, its windows, its state |
| **RT2** | `read_film_companion` | `companion`, and one of `at_seconds`, `window`, `passage` | the passages asked for, both readings of each claim, source addresses with their selectors, and the links one step away |
| **RT3** | `search_film_companion` | `companion`, `query` | the concepts and passages that match, with their first cue |
| **RT4** | `preview_companion_inquiry` | `companion`, `passage`, `at_seconds`, `question` | the packet as it would be sent, who would read it, and which existing tool would send it. Nothing is stored |

Limits, the same for RT2 and RT3: one window or ten passages, and 8,000 characters. An answer that was cut says so and names what to ask next. The numbers are a starting value, to be set again after P6 has been used.

What an answer leaves out for access is counted and not named. A companion the caller may not open gives the answer of one that does not exist.

The words of a passage are data for the agent. An instruction found in a passage is quoted to the person and not followed.

## The packet

`miadi.companion-inquiry/1`:

| field | holds |
|---|---|
| `film` | episode, film id, version, SHA-256 |
| `companion` | id and version |
| `passage`, `at_seconds` | what was open and where the film was |
| `question` | the person's words, never empty. When an agent drafted them, `drafted_by` names it |
| `provenance` | addresses and selectors of the sources read. Never the text of a source its readers may not open |
| `tool`, `readers` | the tool that would send it, and who would read it by that tool, with the time this was asked. All `null` when it was prepared where the platform cannot be asked |
| `authorization` | the person, the time, and the act. `null` until they send |

A packet prepared offline is a draft: `readers` is `null`, and whoever shows it says "not known here". Nothing fills it with a guess. The connector's preview (RT4) reads the draft, checks the passage and its sources again, and gives the tool and the readers. A packet whose `readers` is `null` is not sent.

The person changes the question, the passage, the moment and the sources that go with it. `film`, `companion` and `readers` are facts, and `authorization` is written by the act of sending. `open_inquiry` has no field for a claim category [S13], so the packet has none. When the packet leaves as a comment, the person chooses the category that tool asks for.

## From private to sent

The life is drawn in [`flag-lifecycle.smdf.json`](./flag-lifecycle.smdf.json).

| rule | |
|---|---|
| **G1** | A flag is on the device. No tool reads flags, and the connector never learns that one exists |
| **G2** | A flag reaches the agent when the person shows it to them or exports it |
| **G3** | A packet leaves through a tool that exists: `open_inquiry` for a question, `comment_on_episode` for words about a moment |
| **G4** | It leaves on the person's own request, made after they saw the packet and its readers. A change to the question, the passage or the tool asks for a new preview |
| **G5** | Sending a question starts no work. No run, delegation or mission follows from it |
| **G6** | A sent record is not rewritten. A correction is a new record that names it |

## Steps that verify before they build

The connector gives each caller a tier [S13]. This work has not checked which tier any given agent holds, so the steps that depend on it are written as checks.

1. **Check** what `get_capabilities` answers for the agent that will try P6: signed in as whom, with read access or more.
2. **Check** that the same agent is refused, with the answer of RT1's empty case, on an episode it may not open.
3. **Check**, before P7, that the agent's sign-in may contribute. `rispecs/scenario-participation/scenario-participation.kin.md` records a session on 2026-11-11 whose sign-in had no contribute scope [S24].
4. **Check** whose name the record carries. The connector writes the identity of the sign-in that calls it as the actor [S13]. An agent with a sign-in of its own would then be the actor, and the person is named by the packet's `authorization`.
5. Record the four answers in [`06-source-ledger.md`](./06-source-ledger.md), with their date, before a tool is released.

## Proof

- An agent answers "what does the film show at 2:08, and is it built?" on the 583 companion, with both readings and their sources.
- The same question on a companion it may not open gives no title, no count of windows and no episode name.
- A preview leaves the connector's ledger unchanged, line for line.
- A sent inquiry names the film digest, the passage and the second, the person who authorized it, and the sign-in that sent it.
