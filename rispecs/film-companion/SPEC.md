# Film Companion: a contextual reading beside a finished film

> System: [`film-companion.sysdf.json`](./film-companion.sysdf.json) · Capability: `miadi-capability://jgwill/Miadi/app/film-companion`, stage specified
> Drawings: data [`film-companion.erdf.json`](./film-companion.erdf.json) · machines [`companion-lifecycle.smdf.json`](./companion-lifecycle.smdf.json), [`flag-lifecycle.smdf.json`](./flag-lifecycle.smdf.json) · scenarios [`a-newcomer-opens-a-concept.sqdf.json`](./a-newcomer-opens-a-concept.sqdf.json), [`an-agent-prepares-an-inquiry.sqdf.json`](./an-agent-prepares-an-inquiry.sqdf.json), [`the-cues-change.sqdf.json`](./the-cues-change.sqdf.json)
> HTML mockup: [`09-film-companion-mockup.html`](./09-film-companion-mockup.html), one interactive file with example data
> Parts: [`03`](./03-manifest-and-graph.spec.md) manifest and graph · [`04`](./04-viewer.spec.md) viewer · [`07`](./07-agent-and-connector.spec.md) agent and connector · [`08`](./08-pilots-and-evaluation.spec.md) pilots and evaluation · [`10`](./10-two-copies-and-acceptance.spec.md) the authors' copy, the reader's copy, and how a companion is accepted
> Shape and example: [`companion.schema.json`](./companion.schema.json), [`examples/companion.json`](./examples/companion.json), [`examples/companion.reader.json`](./examples/companion.reader.json)
> Kin: [`film-companion.kin.md`](./film-companion.kin.md) · Status: [`STATUS.md`](./STATUS.md) · Issue: jgwill/Miadi#1309
> RISE 2.5.1 [S3]. Specified 2026-12-22 at `4c5c003e`. Not built.

A chronicle film is linear and has authors. Its companion is a small book of passages about the things the film names, timed on the film, that a reader opens when they want and leaves without losing their place. `[S…]` and `[OB…]` point into [`06-source-ledger.md`](./06-source-ledger.md). A sentence marked HYPOTHESIS says what would settle it.

## Desired outcome

A person who was not in the ceremony plays the film of an episode with its companion beside it. They see which concepts are current, open one, read what it is, what the film said of it and what holds now, follow a source, set something aside, and return to the exact position. An agent working for them reads the same passages and prepares a question that the person sends or keeps. The film file is the one its authors rendered.

## Current reality (2026-12-22)

- Episode 583 (miadi-chronicle://583) holds a film of 202 s in six scenes, version v4, whose digest was measured and matches its sheet [S4] [OB1]. Episode 596 (miadi-chronicle://596) holds a film of 99 s in four scenes [S6].
- Both films have cue files with a stable id, a start and an end for each phrase [S5] [S6].
- An episode's media is served by byte range under the episode's audience, and an HTML file from an episode is sent as a download [S11]. Neither pilot names an audience, so the files of their film folders open without a sign-in [OB18] [OB30].
- A Twine book opens at `/chronicle/books/{story}` by its story id [S10].
- A signed-in person comments at a position of a media file, on the page or through the connector. The comment is published as it is written, and a visitor does not read it [S12] [S13].
- No companion, companion manifest or companion viewer exists in the surfaces searched [S25].

## The five rules every part keeps

| | rule | where it is worked out |
|---|---|---|
| **K1** | **The film is the authority on time, and is never altered.** A companion names one render by SHA-256. On any other file it refuses and says both digests. | 03, 04 |
| **K2** | **One graph.** Concepts, passages, links and times are written once, in the manifest. Every view is computed from it. | 03 |
| **K3** | **A claim is read twice.** As said in the film, and now. Each reading has a status, a source and a date. | 03, 08 |
| **K4** | **The reader moves.** Nothing pauses, seeks, opens, or takes the focus unless the reader did it or chose the setting that does it. | 04 |
| **K5** | **Kept is private, sent is an act.** A flag stays on the device. An inquiry leaves by the person's own gesture, after they saw all of it. | 04, 07 |

## Creative Advancement Scenarios

**Creative Advancement Scenario**: A newcomer opens a concept and comes back

**User Intent**: Someone who was not in the ceremony wants to know what a participation is when the film names it.
**Current Reality**: The film says the word at 1:37, explains it at 2:03, and moves on [S5]. No page offers the explanation beside it [S25].
**Natural Progression Steps**:
  1. They play the film. The map shows the concepts named so far, and marks the current ones.
  2. They open "Participation". The viewer holds the film position. The film keeps doing what it was doing.
  3. They read a short passage: what it is, "proposed" as the film said, and what was observed since with its date.
  4. They keep "Routing decision" for later and choose "Return to 2:03".
**Achieved Outcome**: They know the word, the film is where they left it, and one thing waits for them.
**Supporting Features**: the held position and the flags (04), the two readings (03). Drawn in [`a-newcomer-opens-a-concept.sqdf.json`](./a-newcomer-opens-a-concept.sqdf.json).

**Creative Advancement Scenario**: A person reads the film without watching it

**User Intent**: Someone who uses a screen reader, or has no sound, wants the same film and the same context.
**Current Reality**: The captions exist per scene, with the phrase ids [S5]. No companion page exists to put them beside the concepts [S25].
**Natural Progression Steps**:
  1. They choose "Read as text".
  2. Each window is a heading with its time, its phrases, its concepts and their passages.
  3. "Play from here" is offered at each phrase and does nothing until chosen.
**Achieved Outcome**: Every passage, source and flag is reachable by keyboard and heading navigation.
**Supporting Features**: the text reading (04), computed from the same graph (K2).

**Creative Advancement Scenario**: An agent answers about a moment and prepares a question

**User Intent**: A person asks their agent whether what the film shows at 2:08 is built.
**Current Reality**: The agent can read an episode's text and JSON files one by one, when its sign-in allows it (V3) [S13]. No companion tells it which film version, which moment, or which claim is still a proposal [S25].
**Natural Progression Steps**:
  1. The agent asks for the companions of the episode and reads the window at 128 s, within a stated limit.
  2. It answers with both readings and their sources.
  3. The person wants to ask more. The agent shows the whole packet: film version, passage, time, question, sources, and who would read it.
  4. The person changes the question and submits it.
**Achieved Outcome**: A question reaches the circle, tied to a film version and a moment, and says which person authorized it.
**Supporting Features**: four reading tools and the packet (07). Drawn in [`an-agent-prepares-an-inquiry.sqdf.json`](./an-agent-prepares-an-inquiry.sqdf.json).

**Creative Advancement Scenario**: The film is rendered again

**User Intent**: The authors move a scene by two seconds and want the companion to follow.
**Current Reality**: A times file from the earlier render still parses against the new film, so a companion that trusted it would light the wrong concept.
**Natural Progression Steps**:
  1. The new render has another digest. The companion does not open on it, and offers the version it names.
  2. An author gives the toolchain the new cue file. The checks run on the new times.
  3. A new companion version is rendered, source and HTML together.
**Achieved Outcome**: Each film version has the companion that was checked on it, and what a reader kept on the earlier one still opens there.
**Supporting Features**: the companion's life [`companion-lifecycle.smdf.json`](./companion-lifecycle.smdf.json), the checks (03). Drawn in [`the-cues-change.sqdf.json`](./the-cues-change.sqdf.json).

## What belongs to whom

| part | specified in | built in |
|---|---|---|
| the manifest's meaning and shape, the graph, the checks, access | here, 03 | the schema is a file of this folder until H2 names its home |
| what a reader receives, and what this side compares before it accepts a build | here, 10 | the first in jgwill/miadi-orchestration-kit, the second in jgwill/Miadi |
| the reader's interface and its host page | here, 04 | jgwill/Miadi, `app/chronicle` |
| the agent's reading tools and the packet | here, 07 | `packages/connector`, after its capability review |
| the compiler, the story format, the pinned upstream tools, the agent skills, the packages | `rise://jgwill/miadi-orchestration-kit/rispecs/film-companion-toolchain/SPEC.md` | jgwill/miadi-orchestration-kit |

The two families meet at one file, the manifest, and one record, the build receipt. Part 10 and one shared example say how the two are compared. This side says what a manifest means and what a reader sees. The kit's side says how a manifest becomes a story and how a host gets the tools [S2].

## Phases

| | phase | ends when | waits on |
|---|---|---|---|
| **P1** | The manifest and its checks | a manifest for the 583 film passes, and one with a shifted cue file is refused | the kit's slice L2, where the checks are written. It does not wait for H2: the schema stays in this folder meanwhile |
| **P2** | One offline companion | the 583 companion opens from a folder, returns exactly and keeps its flags after a reload | the kit's slice L4 |
| **P3** | The hosted companion | an approved audience opens it on the episode's page, passages isolated | H3, and V13 |
| **P4** | The second film | the 596 companion uses the same format, with its own times | P2 |
| **P5** | The comparison | the study of 08 has run and says what it found, including nothing | P3, P4 |
| **P6** | The agent reads | the four reading tools answer under the caller's audience | the connector's capability review |
| **P7** | The agent proposes | a packet the person authorized becomes an inquiry or a comment | P6 |

## Held decisions

| | decision | who decides | what stands meanwhile |
|---|---|---|---|
| **H1** | The canonical name. "Film Companion" is the issue's working name, and `rispecs/ceremony-threshold/06-ceremony-types.spec.md` already uses "film companion" for an agent that accompanies a ceremony [OB12] | Guillaume | "Film Companion" in this folder, always for the reading beside a film. An agent is called an agent. The strings `miadi.film-companion/1` and `miadi.film-companion-reader/1` identify a shape and are not shown to a reader, so another name for people would not change them |
| **H2** | The relation between a film and its companion: its name, and the package that declares it. It is not the episode-to-book relation, which jgwill/Miadi#592 keeps in one place [S15] | the stewards of `@miadi/episodic-memory-schema` | the manifest names its film itself, and nothing is added to `stories:` |
| **H3** | The hosted route and who opens it. jgwill/Miadi#1309 asks for a review before any new public endpoint | decided by Guillaume, 2026-12-26: a film's book has its page beside the film, for whoever may open the film and nobody else | the page of a book is built ([`04`](./04-viewer.spec.md), The hosted book). It is not public. The viewer with its own player waits for V13 |
| **H4** | Which audience a pilot companion is offered to, and the consent of the people in the film | the person who answers for each episode | the companion stays in state `Rendered` |

RISE's own open decisions (D1 to D4 of `rispecs/spec-system-binding/`) are not used here as settled. The drawings sit beside the spec, a member's role is written in its `notes`, and no `#<Element>` fragment is added to a `rise://` address.

## Acceptance

These are the four of jgwill/Miadi#1309, shortened. The issue's own words are the ones in force.

| | acceptance | proof |
|---|---|---|
| **AC1** | The 583 v4 companion has six windows and keeps the implemented and proposed readings apart for participation and routing. A person who was not there explains the difference, finds the source and returns to the film. An agent finds the same passage and treats its words as data | 08, tables W and C and measures E1 and E2. 07, its proof. The check `claim_without_reading` |
| **AC2** | A 596 companion shares the format with its own checked timeline, and a seek or a reload loses no flag | 03's checks on both, 04's tests T1 to T4 |
| **AC3** | The three conditions are compared, with time on task visible | 08, the protocol |
| **AC4** | A draft pull request and an approved-audience preview, with receipts | the receipt of each build, the state `Offered` reached by a named person |
