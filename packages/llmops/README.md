# @miadi/llmops

The LLMOps layer of the Miadi Factory. It holds the records, instruments and assessments of
language-model operations: the traces of what agents ran, the prompts they ran with, the datasets and
metrics their work is tested against. It holds them across three domains, Creative, Ceremonial and
Engineering, behind a provider it never names. Tracing is one of its capabilities. It does not perform
the operations (deployment, fine-tuning, serving).

## What 0.1.0 holds

- **The vocabulary as types.** Six axes, each with its own values and an English and French label:
  domain (Creative, Ceremonial, Engineering), class (record, instrument, assessment), capability
  (tracing, prompt management, dataset management, evaluation, usage accounting), circle (Story,
  Stewardship, Engineering, Evaluation, Continuity), status (fact, hypothesis, envisioned, fiction)
  and source (captured, given, reported, retrieved, inferred, assumed). Each resource an address
  names sits on class and capability: a `score-config` is a metric, an instrument of evaluation.
- **The address grammar.** `parseAddress`, `canonicalAddress`, `formatAddress`.
- **A delayed step's session reference.** `resolveSessionRef` gives the session's trace and the pinned
  prompt version that rehydrates it.
- **The service over the first provider.** `createLlmopsService()` is `@miadi/tracing`'s service over
  `@miadi/tracing-langfuse`. Each domain reads its own keys, `<DOMAIN>_LANGFUSE_PUBLIC_KEY`,
  `_SECRET_KEY` and `_BASE_URL`. It answers metadata only, never a key, a prompt body or a trace's
  input and output.

0.1.0 builds on `@miadi/tracing` and `@miadi/tracing-langfuse` and does not replace them.

## Addresses

```text
miadi-tracing:<domain>/<resource>/<id>[@<v>]   canonical, every resource (trace, prompt, session, dataset, score-config, decision)
miadi-trace:<domain>/<id>                      tracing     → miadi-tracing:<domain>/trace/<id>
miadi-prompt:<domain>/<name>[@<v>]             prompts     → miadi-tracing:<domain>/prompt/<name>[@<v>]
miadi-score:<domain>/<id>                      evaluation  → miadi-tracing:<domain>/score-config/<id>
```

An address names the domain, the resource, the id and the version, and never the provider. A form
without a domain names nothing. Every `miadi-tracing:` address already written keeps resolving: the
canonical form is read by `parseTracingRef` of `@miadi/tracing`. Sessions, datasets and decisions have
no short form, so they are addressed in the canonical form. `@miadi/inquiry-weave` does not read
`miadi-score:`.

```js
import { parseAddress, resolveSessionRef } from "@miadi/llmops"

parseAddress("miadi-score:eng/faithfulness").canonical
// "miadi-tracing:eng/score-config/faithfulness"

resolveSessionRef({ mission: "miadiRun-2610121041-pde-into-miadi-chronicle.v3" }, { domain: "ceremony" })
// { trace: null,
//   rehydrate_with: "miadi-tracing:ceremony/prompt/miadiRun-2610121041-pde-into-miadi-chronicle@3",
//   mission: "miadiRun-2610121041-pde-into-miadi-chronicle.v3" }
```

A mission is `<prompt-name>.v<N>`, as `miadi-run` spells it (`miadi-run` gives a pinned prompt version
to an agent session and keeps a record of it). A bare trace id or a mission names no domain, so it
resolves only when a domain is given. A prompt that is not pinned to a version cannot rehydrate a
session.

From a terminal:

```bash
npx @miadi/llmops address miadi-trace:ceremony/d87a4c119eb24fb4a718c29e130bd642
npx @miadi/llmops rehydrate --domain ceremony --mission miadiRun-x.v2
```

## Missions (0.2.0)

`@miadi/llmops/missions` holds three things:

- the record miadi-run keeps for a mission (`MissionRecord`, schema `miadi-run/mission@1`), with `readMissionRecords()` over `$MIADI_RUN_HOME` or `~/.miadi/missions`;
- SwarmClaw's `Mission`, the fields the view reads;
- `MissionView`, one read-only view of both.

The view uses SwarmClaw's field names wherever the meaning is the same (`title`, `goal`, `successCriteria`, `rootSessionId`, `agentIds`, `status`, `milestones`, `createdAt`, `startedAt`, `endedAt`), so a later sync writes to fields that already line up. It adds Miadi's own fields: `sessions` (how each session belongs: received, signed, fork-of, named-after, root, milestone), `teams` (from the sessions that did the work, never from one that only signed), `episodes` (numbers), and for miadi-run the pinned `prompt` and its `trace`.

```js
import { fromMiadiRun, fromSwarmclaw, readMissionRecords } from "@miadi/llmops/missions"

readMissionRecords().map((r) => fromMiadiRun(r))   // status in SwarmClaw's words; sourceStatus keeps miadi-run's
fromSwarmclaw(mission)                              // episodes from the miadi-chronicle:// addresses in its goal
```

`fromMiadiRun()` lists the seat (the session the mission was given to) and the sessions that signed the record. A host that reads the binding line passes forks and named sessions as `sessions` (`@miadi/hooks-interpreter` `linkMissions`). A miadi-run `returned` reads as `completed`, and `sourceStatus` keeps the original.

Since 0.3.1 the view has a third source, `connector`: a `run_request` or `work_proposal` the Miadi connector holds, which opens a session when a person approves it. `fromConnector(input, { sessions })` takes the folded record's fields and the connector's projection (`stage`, `label`, from `@miadi/connector/records` `projectRequest`), so this package does not depend on the connector. Awaiting a decision reads as `draft`, sent back as `paused`, approved and dispatching as `running`, declined as `cancelled`. The seat its brief opened is `received`; a session its refs name is `cited` and lends no team. `approvalUrl` is the request's approval page.

## Prompt labels (0.3.0)

A provider labels prompt versions (`production`, `latest`, any name a person gives). The factory gives
meaning to its own labels and leaves the provider's alone. The first is `creative-ready`: a Ceremonial
prompt version ready to steer the Author's Desk, where the author writes. A person sets it, or the seat
sets it when its reading of the prompt finds it ready. A label is reversible, and the prompt stays in its
domain. The story, writing and creative prompts around the desk are Ceremonial. The writing done there
makes Creative prompts, each able to name by their addresses the Ceremonial prompts it was written with.

`promptLabelsOf(ref)` reads the labels of a prompt reference in any of its three shapes: `labels` (a
provider's `PromptSummary`, a `ResourceSummary`, a `MissionView`'s prompt), `labels_at_prepare` (a
miadi-run record's prompt) and `label` (an episode's tracing entry). `isCreativeReady(ref)` and
`factoryLabelsOf(ref)` recognise the factory's labels. A miadi-run mission view's `prompt.labels` now
carries the labels the version had when it was pinned.

```js
import { isCreativeReady, promptLabelsOf } from "@miadi/llmops"

promptLabelsOf({ labels: ["production", "creative-ready"] })  // ["production", "creative-ready"]
isCreativeReady({ label: "creative-ready" })                   // true, an episode's tracing entry
```

## The episode video prompt (0.5.0)

`@miadi/llmops/episode-video` holds the prompt that names and describes an episode video for YouTube:
a screenwalk, a video overview, a podcast. It is the versioned prompt `episode-video-describe` in the
Ceremonial project, label `production`. Its address is
`miadi-prompt:ceremony/episode-video-describe@<version>`.

The template is also the documentation. It asks a model for seven parts, each with its rules: the safe
title, the title, the description (Miadi addresses, no URL, what exists kept apart from what is
proposed), the relations around the video, follow-up inquiries for what the source does not explain, a
prompt to reuse elsewhere, and the checks.

```js
import { currentEpisodeVideoTemplate, renderEpisodeVideoPrompt } from "@miadi/llmops/episode-video"

const t = await currentEpisodeVideoTemplate()   // the production version, or the built-in one with a note
const prompt = renderEpisodeVideoPrompt(t.text, {
  kind: "video overview", stamp: "2611131650", episode: 575, person: "Guillaume", language: "French",
  origin: "notebook miadi-notebook://ee40e1cb-28b9-46d5-8045-b11b7b38c8a7, plan Producer notes v2",
  source: "<the transcript or the outline>", relations: ["miadi-chronicle://550 the screenwalk format"],
})
```

From a terminal, with the Ceremonial keys (see below):

```bash
npx @miadi/llmops episode-video                          # the template, and which version answered
npx @miadi/llmops episode-video --render values.json     # the prompt, filled
npx @miadi/llmops episode-video --save --by <who> --from template.md --note "why"   # a new version, labelled production
```

## Screenwalk questions

`@miadi/llmops/screenwalk-questions` holds the prompts a model that watches video is asked about a
screenwalk, a screen recording a person made while working with agent sessions. There is one prompt
per question, and each asks for the timeframes where what it found happens, so that part can be found
again and cut. The thirteen types are `segments`, `indigenous-values`, `sources`, `questions`,
`self-evolution`, `follow-ups`, `unfinished`, `circle-topics`, `review-references`, `edit-cuts`,
`contributors`, `concepts` and `factory-sessions`.

Each is a versioned prompt in the Ceremonial project, `miadi/screenwalk/question/<type>`, label
`production`. The built-in text answers when the provider has none, has no keys or cannot be reached.
A template may name `{{video}}`, `{{title}}`, `{{duration}}`, `{{person}}` and `{{language}}`.
`SCREENWALK_QUESTIONS` also says which part of a screenwalk's registration
(`@miadi/episodic-memory-schema`) holds each answer: `registry`, and `purpose` for a list of
timeframes. What a model says about a video it watched without a transcript is unverified until a
person checks it.

```js
import { currentScreenwalkQuestions, renderScreenwalkQuestion, screenwalkQuestionAddress } from "@miadi/llmops/screenwalk-questions"
import { loadTracingEnv } from "@miadi/llmops/keys"

const questions = await currentScreenwalkQuestions({ env: loadTracingEnv() })
const segments = questions.find((q) => q.type === "segments")
segments.source   // "provider", or "built-in" with a `note` saying why

const prompt = renderScreenwalkQuestion(segments.text, {
  video: "https://youtu.be/VIDEO_ID", title: "Tuesday walk", duration: "12:30", person: "Ada", language: "English",
})

screenwalkQuestionAddress("segments", segments.version ?? undefined)
// "miadi-prompt:ceremony/miadi/screenwalk/question/segments", with "@<version>" when the provider answered
```

```bash
npx @miadi/llmops screenwalk-questions --type segments                        # one question, and which version answered
npx @miadi/llmops screenwalk-questions --type segments --render values.json   # the same, filled
npx @miadi/llmops screenwalk-questions --type segments --save --by <who>      # the built-in text as a new version
```

Without `--type` the command takes all thirteen, so `--save` then writes thirteen versions. A saved
version is labelled `production`. `saveScreenwalkQuestion(type, by, { text })` saves another text, and
refuses one that is empty, longer than 8000 characters, names an unknown variable or does not ask for
timeframes (`m:ss`).

## Prompts and traces for an agent

`@miadi/llmops/agent-service` (Node only) is for a server that holds the provider keys and lets an
agent read and write its own prompts and write its own traces. The keys and the provider's types stay
on the server.

- **Scope.** A person works under `<person>/`, an agent under `<person>/<agent>/`, where the person is
  the one in its `comesFrom`. `promptScopeOf(caller)` refuses an agent that comes from no one (403) or
  from several people (409). A scope reaches the prompts under its own prefix and no other. Nobody has
  the folder `u/` or `skills/`: the naming uses both. The prefix comes from a name, and two people can
  have one name, so the server also keeps which id holds each folder.
- **Domain.** It is where prompts under the prefix already live, or under the person's prefix for an
  agent with none of its own. No domain is picked by default. A scope with no prompt anywhere is
  refused, and so is one that lives in several domains until `domain` names one.
- **Names.** A prompt's system path is `/u/` and its place in the scope: `/u/ada/scribe/summary`. The
  provider takes no name that starts with a slash, so it keeps `u/ada/scribe/summary`. An older prompt
  may still be kept under the bare name `ada/scribe/summary`. Every spelling finds the prompt, and a new
  one is always made at its system path. Once every version was copied there (see "Moving prompts"), it is
  read there, the answer says what it was copied from (`movedFrom`), and a write to its bare name is
  refused (409).
- **Prompts.** `readPrompt` gives a prompt's text by `label` (`production` unless named) or `version`,
  with its labels, tags and sha256 digest. `writePrompt(scope, name, { text, labels, tags }, by)` adds
  a version, `by` naming the writer in its commit message. `labelPrompt(scope, name, { version,
  labels })` moves labels onto a version. No caller sets `latest`.
- **Traces.** `writeTrace` writes under an id the caller chooses: the same id writes the caller's own
  trace again, and another caller's trace is refused. Each text is at most 1500 characters and holds no
  host path, key prefix or media file name. A prompt is linked by name and version, from the caller's
  own scope. A skill is named the same way, on the trace or on an observation: `skill: { name, version }`
  is one of the caller's own workshop by its path, or a shared one by its name when the host passes a
  `commons` reader. The digest of that version is computed by the service and kept with it.
- **Answers.** Each method answers `{ ok: true, ... }`, or `{ ok: false, status, reason }` with an HTTP
  status. When the provider fails, `readPrompt` gives the last copy this service read, with
  `stale: true`, and refuses when it has none.

The service trusts the caller it is given, so the server authenticates it first. The scope check is
the only authorisation here. Shared skills have permissions of their own, below.

```js
import { createAgentService, defaultAgentServiceDeps, promptScopeOf } from "@miadi/llmops/agent-service"
import { loadTracingEnv } from "@miadi/llmops/keys"

const service = createAgentService(defaultAgentServiceDeps(loadTracingEnv()))
const caller = { id: "node:agent:example", name: "Scribe", being: "agent", comesFrom: ["Ada"] }

const who = promptScopeOf(caller)
// { ok: true, scope: { prefix: "ada/scribe/", userPrefix: "ada/" } }

const read = await service.readPrompt(who.scope, "ada/scribe/summary")
if (!read.ok) console.log(read.status, read.reason)

const written = await service.writeTrace(who.scope, caller, {
  traceId: "0123456789abcdef0123456789abcdef",   // 32 lower-case hex characters
  name: "weekly summary",
  input: "Summarise the notes of the week",       // the mission
  output: "A summary of five notes",              // the outcome
  observations: [{ name: "summarise", input: "Five notes", output: "One paragraph", prompt: { name: "ada/scribe/summary", version: 1 } }],
})
if (!written.ok) console.log(written.status, written.reason)
```

## Skills, from a workshop to the commons (0.10.0)

`@miadi/llmops/skills` (Node only) carries a skill from its author's own folder to a place where others
can load it.

- **Workshop.** A skill starts as a prompt of its author's scope, `/u/<person>/<agent>/skills/<name>`.
  Only its author's side reads it.
- **Gate.** The author proposes it with what the gate asks for: who asked for it (someone else), the work
  it was born from, under whose consent it is shared, and at least one time it was really used. The text
  is stripped of what is personal. Its author and the one who asked each approve that exact text, by its
  digest. Then a holder of `skills_publish` publishes it.
- **Commons.** The published skill is an Agent Skills package (`SKILL.md` and its files) with a
  `provenance.json` beside it: author, work, consent, uses, birth version, approvals and every revision.
  Later changes, its author's own included, are proposed as revisions and published the same way.

`createSkillService(deps)` gives `list`, `read`, `resolve`, `graduate`, `revise`, `proposals`,
`proposal`, `act` (approve, publish, return, withdraw), `workshopList`, `workshopRead` and
`workshopWrite`. The host hands it a registry (`langfuseSkillRegistry()` is the first adapter), a ledger
(`fileSkillLedger(path)`), the agent service, and the people it knows.

**Permissions.** `@miadi/llmops/skills/permissions` holds the names and imports nothing, so a browser can
read it. The host says who holds them. The service checks them at every act.

| permission | what it lets its holder do |
|---|---|
| `skills_read` | list and read shared skills, with their provenance |
| `skills_contribute` | propose a skill of their own, or a revision of a shared one |
| `skills_publish` | publish what was approved, publish a revision, or return either with reasons |
| `skills_admin` | say who holds these permissions, and see every proposal |

**What the gate strips.** Emails, phone numbers, ids, private addresses, host names, paths of a machine,
@handles, prompt paths of a person, and the names of every person and agent the host knows. Each becomes a
parameter (`{{person_1}}`, `{{email}}`), and the count by kind is kept, never the words. The author names
other private words with `parameters`. A secret is not stripped: it stops the proposal. **The gate cannot
recognise the name of someone the host has never met, nor a first name written in lower case**, which is as
often a word. That is why two people read the text before it is published.

**What is served.** A version is served from the commons only if this host's ledger published it and its
files still match the digest it was published with. A skill someone put in the provider by hand is counted
in `notThroughTheGate` and not listed. `production` is the version published last. A published version never
changes, so the provider is asked for it once and then kept in memory: a project may be allowed few skill
calls a minute.

**A part of a skill.** With `part: "form"` and the files to share, the rest stays in the workshop, and the
published skill points to it by name, version and sha256. A skill that graduates whole is kept as its birth
record and takes no new version.

**A reference** is `{ name, version, digest: { algorithm: "sha256", value } }`. The digest is the sha256 of
the package's `sha256sum` lines, sorted by path, without `provenance.json`:

```bash
find . -type f ! -name provenance.json -printf '%P\n' | LC_ALL=C sort | xargs -d '\n' sha256sum | sha256sum
```

## Moving prompts to their system path (0.10.0)

```bash
npx @miadi/llmops migrate-prompts ada/ --domain ceremony                                # the plan, nothing written
npx @miadi/llmops migrate-prompts ada/ --domain ceremony --ledger moved.jsonl --send    # the copy
```

Every version is copied in order with its text, config, tags and labels, and its commit message says which
version it came from. Each copy is read back, and its line in the ledger holds both names, both versions
and the sha256 the two texts share. The old names are only read, and nothing is deleted. Run again, it
copies what is missing. `--exclude <prefix>` leaves names out. A name that cannot be moved safely stops
with its reason, and the others go on (exit 1).

## Access to the tracing domains on a host (0.4.0)

Each domain is one Langfuse project, reached with three keys:
`<DOMAIN>_LANGFUSE_PUBLIC_KEY`, `_SECRET_KEY` and `_BASE_URL`, for `CEREMONY`, `CREATIVE` and `ENG`.
The keys are secrets of the person or seat that uses them, so they live at user level, one file per
user:

```text
~/.config/miadi/tracing.env     mode 0600, beside the other per-user files in ~/.config/miadi/
```

Never keep them in a file that every user of the host can read. A value is taken from the first place
that has it:

1. the environment
2. the file named by `$MIADI_TRACING_ENV`
3. `~/.config/miadi/tracing.env`
4. `$MIADI_SRC/.env`, an older place for the keys, so a host that has not moved them still reads

Files are read as literal `KEY=VALUE` lines, never sourced. `@miadi/llmops/keys` (Node only) holds the
reading: `loadTracingEnv()` fills the environment for `createLlmopsService({ env })` or a child
process, `domainKeyStates()` says where each name came from without its value, and
`langfuseEnvFor(domain)` gives a domain's keys under the names the provider's SDK and coaia read.
`miadi-run` reads the same file in the same order.

On a new host, for each user that traces:

```bash
npx @miadi/llmops domains --init      # writes ~/.config/miadi/tracing.env with the nine names, mode 0600, never overwrites
$EDITOR ~/.config/miadi/tracing.env   # one key pair per project: Project Settings > API Keys
npx @miadi/llmops domains --check     # one JSON line per domain: where each key came from, and the project it reaches
```

`domains` exits 1 while a domain lacks a key or, with `--check`, does not reach its project, and warns
when the file can be read by others. To run any Langfuse client as one domain:

```bash
npx @miadi/llmops env eng -- coaia fuse prompts list
```

A project key reads and writes its project's traces, prompts, datasets, scores and evaluation rules.
It cannot read the organization's export settings (`/api/public/integrations/blob-storage` asks for an
organization-scoped key), and this package reads no such key.

## Decision instances (0.6.0)

A decision model's runner keeps a ledger: one line for each run, then one line for each ruling,
withdrawal, outcome, review or annotation on that run. `@miadi/llmops/decisions` reads a ledger into
its **instances**, one per run, as a read-only view. It writes nothing and calls no runner.

The words and the shape are those of the DMDF decision model format, version 0.3. The model's
document is the decision type. An instance is pinned to its type by the document's `name`,
`version` and `sha256`, and holds eight parts: `definition`, `inputs`, `scorer`, `answers`,
`route`, `ruling`, `outcome` and `reviews`.

- **The vocabulary.** `DECISION_CONCEPTS` (instance, definition pin, route, ruling, review) with where
  each sits on class and capability, `DECISION_PARTS`, and `REVIEW_OUTCOMES` (upheld, superseded,
  reversed), each with an English and a French label.
- **`DecisionInstanceView`.** `readDecisionLedger(name)` and `readDecisionLedgers()` read
  `~/.miadi/decisions/<name>.jsonl`, or another folder given as `home`. `readDecisionLines(name, lines)`
  is the same reading over lines a host already parsed. Each reading also lists the lines that are on
  no instance, with why.
- **The line's shape is stated, never changed.** `shape` is `dmdf-0.3` (the run line names the
  document's name, version and sha256), `dmdf-0.2` (the format's own line of 0.2: a definition name
  and version, `values`, `answers`, `outcomes`) or `runner` (an older line, in the shape its runner
  wrote). `lacks` names what the instance does not hold against 0.3: `definition.sha256`,
  `inputs.recorded`, `route.route` and so on. An older line is read as far as it goes. Its values,
  answers, outcomes and version are read through the model's own `rulings.record` map when the host
  passes it as `record`.
- **Metadata only.** An input crosses as its name, sha256 and length, never as its text. `measured`
  says whether the line recorded the hash (`recorded`) or the view computed it from the value the
  line kept (`kept`), which a runner may have cut to its start. The view reads the fields it names
  and no others. A ruling's words are kept verbatim in the view.
- **Rulings.** Every ruling on a run is listed in the order written, with `standing` (false once a
  later line withdrew it) and `inForce` (the last that still stands for its decision). Whether a
  ruling can stand needs the model's document, so that stays with the format's ledger replay.
- **Reviews.** A review's outcome counts as the format says: `upheld` agrees, `reversed` does not,
  `superseded` is not counted.

```js
import { decisionInstanceTrace, findDecisionInstance, readDecisionLedgers, resolveSessionRef } from "@miadi/llmops"

const instances = readDecisionLedgers().flatMap((reading) => reading.instances)

resolveSessionRef({ session_id, tmux }, { decisions: instances }).decisions
// [{ address: "miadi-tracing:eng/decision/isd-20261130134149626", how: "made" }, …]

const view = findDecisionInstance(instances, "miadi-tracing:eng/decision/isd-20261130134149626")
view.definition   // { name: "IssueDecision", version: "0.1.2", sha256: null, file: "issue-decision.dmdf.json", pinned: false }
view.lacks        // ["definition.sha256", "inputs.recorded", "route.route"]

decisionInstanceTrace(view)   // the instance's trace in the Engineering domain, as a value
```

**The address** is `miadi-tracing:eng/decision/<instance id>`, where the id is the run line's own
`id`. A run line that has none takes `<ledger>.line-<n>`, its line's number, and says so with
`idFrom: "position"`. `parseDecisionAddress` also reads the domain spelled `engineering`.
Since 0.7.0 a decision is a resource of the grammar, so `parseAddress` and `parseTracingRef` read
the canonical form as well.

**From a session.** A line names a session as the one that ran the decision (`ran_in.session`, its
id, since 0.9.2, and `by`, a name, both read as `made`) or as the one it was taken on (`session_id`,
`session`, `tmux`, `target_session`, read as `about`). The trace's session is the one it ran in when
the line names it.
`decisionsOfSession(instances, { session_id, tmux })` gives both, oldest first, each with its `how`.
`resolveSessionRef` gives them as `decisions` when it is handed the instances.

**The trace.** `decisionInstanceTrace(view)` gives one observation per part (inputs, answers,
route) and each ruling and review as a score, with the definition pin, the lines and the sessions in
its metadata. A person's words cross as their length and hash. Its id comes from the ledger and the
instance id, so the same instance gives the same trace.

**Sending it (0.7.0).** `sendDecisionTrace(view)` writes one instance's trace to the Engineering
domain, on demand. There is no sending of a ledger: one instance per call. The trace carries the tag
`decision:<instance id>`, which is how the tracing service finds it from the instance's address, so
the address opens at its trace's page once it was sent. Sent again, the same instance writes the
same trace and the same scores. A ruling or a review that has no value is not written as a score.
`readDecisionTrace(view)` reads back what the provider kept, as metadata.

From a terminal:

```bash
npx @miadi/llmops decisions --summary                       # one JSON line per ledger: instances, shapes, what they lack
npx @miadi/llmops decisions --tmux <tmux name>              # the decisions that name a session
npx @miadi/llmops decisions isd-20261130134149626 --trace   # one instance, or its trace, printed
npx @miadi/llmops decisions trace <id or address> --dry-run # what would be sent for one instance
npx @miadi/llmops decisions trace <id or address> --verify  # send it, then print what the provider kept
```

## A session's trace (0.8.0)

`@miadi/llmops/session-trace` (Node only) turns an agent's session into one trace record:

- the session's `assembly.session-trace.v1` record (session name, host, account, team, agent,
  engine, the origin prompt's sha256), and
- the seat's reviewed statements: the phases of the work (`key`, `name`, `start`, `end`,
  `input`, `output`, `metadata`, a `parent` phase), the events that reached the seat, the model
  calls summed per phase (`model`, `usage`, `calls`), scores, and the origin prompt's version
  (`prompts/<session>`).

`sessionTraceRecord(session, statements)` gives the record `LangfuseWriter.writeTrace` takes (from
`@miadi/tracing-langfuse` 0.6.0): the root is the session (`agent`), each phase hangs under the
root or under the phase it names, events and model calls under their phase. Every text passes
`reviewedText`, which refuses a host path, a key prefix, a media file name, an empty text and one
longer than 1500 characters. The origin prompt is cited by sha256, never copied.

`sessionTraceKey(name)` is the one place the trace key lives: the trace id is the first 32 hex
characters of the sha256 of the session name, and the provider's session id is the name. A
different key is passed as `{ key }`.

```
llmops send <session-trace.json> <statements.json> [--domain creative|ceremony|eng] [--record] [--send]
```

Without `--send` it prints what would be written (`dryRun`, the trace id, its `miadi-tracing:`
address, the observations by type) and nothing leaves the host. `--record` prints the whole
record. `--send` writes it with the domain's keys (`llmops domains`). A refused text stops it
before anything is built, and names the field.
