# voice-mcp

The MCP server through which an agent plays, finds, publishes and mints
episode-bound voice.

> RISE specification. Codebase-agnostic: another implementer can build this
> surface from this document alone. Where a rule belongs to a sibling spec it is
> cited rather than restated.

---

## Desired Outcome Definition

An agent working anywhere in the Miadi stack can, without leaving its tool loop:

- **hear** what has already been spoken into the episode it is inside;
- **know which episode that is**, and be told honestly when the answer is none;
- **speak into that episode**, producing audio that is addressable from the
  episode the instant it exists;
- **open a new episode** when nothing existing fits, and be handed the exact
  state of that episode's five closing stages rather than a claim of success;
- **search** the voices of an episode the way it searches its own notes.

A person will know this outcome is achieved when they ask an agent *"play me
what we said in 300"* and get audio, not a file survey.

---

## Current Reality

Verified 2026-08-04 on this host. Every number here was read from the running
system, not inferred.

| Fact | Value |
|---|---|
| Audio on disk | 100 files, `<message-id>.mp3`, 39.06 MiB, 113.77 min, at `/srv/miadi/voice-audio` |
| Ledger | Upstash KV, 100 records, 100/100 matched to a file, every record carries `text` |
| Serving | systemd unit `miadi-server`, port 3335; `GET /api/voice/audio/<id>.mp3` → 200 `audio/mpeg` |
| Chronicle | 146 folders shaped `YYYY-MM-DD-episode-NNN-slug`, each with `episode.yaml` |
| Wheel | `http://127.0.0.1:8040`, card id `chronicle:<folder-name>`, lookup verified 200 |
| Records naming an episode | **7 of 100** — and only incidentally, inside a `source` or `pwd` value |

The voice layer produces well and stores reliably. The chronicle names episodes
precisely. The two have been running beside each other, and 93 of 100 voices
cannot say which episode they belong to — so a person who wants to hear an
episode reads a directory listing instead of pressing play.

The voice corpus is also reachable only through HTTP: the ledger lives in
Upstash KV behind credentials held by the server process, and the audio store is
selected at runtime (`LocalAudioStore` by default, `BlobAudioStore` when
`BLOB_READ_WRITE_TOKEN` is present). Any tool surface that wants the corpus goes
through port 3335 or duplicates the credentials — and duplicated credentials are
a second system.

---

## Structural Tension

**Current reality**: a complete voice corpus and a complete episode corpus,
each internally consistent, with no address between them an agent can speak.

**Desired outcome**: an agent asks for an episode's voice and receives it.

The tension resolves through **one seam, held in one place**: an episode
resolver that turns whatever an agent knows — a reference, a working directory,
a session origin, a message id — into a folder name, and a binding written at
publish time so the next voice never needs resolving at all. Each published
voice makes the corpus more addressable than the one before it. That is the
advancing pattern: the surface improves the substrate it reads.

---

## Architecture

This server is a **front**, not a second implementation.

```
  agent (MCP client)
        │  stdio
  ┌─────▼───────────────────────────────────────────────┐
  │  @miadi/voice-mcp        6 tools, zod-typed         │
  │                                                      │
  │   episode resolver ──────────────────────────────┐  │
  └─────┬──────────────┬───────────────┬─────────────┼──┘
        │ HTTP         │ filesystem    │ HTTP        │
        ▼              ▼               ▼             ▼
  miadi-server    chronicle root   medicine wheel   mkepisode
  :3335           episode.yaml     :8040            (subprocess)
  ledger·audio    folder names     chronicle:<name>
  ·producer
```

**What it holds**: the resolver, the tool schemas, and the closing-gate proofs.

**What it never holds**: KV credentials, audio bytes at rest, a second
`VoiceMessage` definition, a second episode-name parser, or a second copy of any
rule owned by the two sibling specs.

`@miadi/voice` is imported **for types only**. Its `VoiceMessage`, persona
identity and origin attestation are the definitions; this package restates none
of them.

---

## The tool surface

| Tool | Purpose | Governed by |
|---|---|---|
| `voice_play_episode` | Resolve an episode to its voice audio and return playable references | § Tool 1; `[voice-episode-binding spec § Playback path]` |
| `voice_resolve_episode` | Answer which episode an agent is inside, with the reason and the alternatives | § Tool 2; `[voice-episode-binding spec § Discovery resolution order]` |
| `voice_publish_to_episode` | Produce audio bound to its episode from the moment it exists | § Tool 3; `[voice-episode-binding spec § Enforcement decision table]` |
| `voice_create_episode` | Mint a vessel when none fits, and report all five closing stages | § Tool 4 + § The closing gate is part of the tool |
| `voice_list_episode_voices` | Enumerate and search an episode's voices | § Tool 5 |
| `voice_episode_closing_status` | Re-prove the five stages, read-only | § Tool 6 |

---

### Tool 1 · `voice_play_episode`

The tool that answers William's sentence.

- **Behavior:** Resolve `episode` (or, when omitted, the adequate episode for the
  caller's context, via the same path as Tool 2). Gather the voices bound to that
  episode. For each, produce a playable reference: the streamable URL served by
  the Miadi server, and — when the local audio store is the active driver — the
  on-disk path, so a caller on the same host can play it without a round trip.
  Return newest first.
- **Inputs:** `episode?`, `limit?`.
- **Returns:** the `EpisodeResolution` that was used, the playable voices, and an
  `unplayable` list naming each voice found but not playable **with its reason**.
  A voice whose audio is missing is reported, never silently dropped — the count
  of what an episode holds must not depend on what happens to be readable today.
- **Playback path:** which of URL and path is canonical, and how a Blob-backed
  store changes the answer, is `[voice-episode-binding spec § Playback path]`.
- **Refusals:** an episode that resolves to nothing returns an empty voice list
  with the resolution's `reason` — an empty episode is a fact, not an error.

**Styling of the response:** the spoken `text` of each voice travels with it.
Every live record carries `text`, so a caller can read an episode's voices
without fetching a single byte of audio, and choose what to play.

---

### Tool 2 · `voice_resolve_episode`

- **Behavior:** Turn what the agent knows into a folder name. The inputs it may
  offer, in the order the binding spec ranks them: an explicit `episode`
  reference; an existing `messageId` whose record already carries a binding; the
  session's declared origin; the working directory.
- **Resolution order:** **owned by
  `[voice-episode-binding spec § Discovery resolution order]`.** This tool
  consults that order; it does not define one, and an implementation that
  hard-codes a different order is wrong even if it works.
- **Reference grammar:** `ep<NNN>[.<II>][/<segment>]` and its resolution to a
  folder name are owned by
  `[episode-addressing spec § The Address Grammar · Notation]`, including that
  `ep62` and `ep062` are the same address and that `.1` is never written. This
  tool accepts the notation and delegates its interpretation. Under iteration,
  each making is its own folder at its own number and its own wheel node —
  `[episode-addressing spec § The Wheel Key Under Iteration]` — so a resolution
  returns exactly one folder name, never a family.
- **Inputs:** `episode?`, `cwd?`, `sessionId?`, `messageId?`.
- **Returns:** `EpisodeResolution` — `episode`, `nodeId`, `method`, `reason`, and
  `alternatives`.
- **The honest null:** `episode: null` with `method: "unresolved"` is a valid,
  expected answer and the correct one whenever the resolvers disagree or none
  matches. A resolver that guesses produces a binding that looks identical to a
  true one, and nothing downstream can tell them apart. This is the same failure
  the voice layer already refuses in `resolveOrigin`, where a partial declaration
  becomes `reach: "unknown"` rather than a plausible address.
- **Why `reason` is required:** a binding written by a guess is indistinguishable
  from a binding written by a match, unless the account travels with it.

---

### Tool 3 · `voice_publish_to_episode`

- **Behavior:** Resolve the episode, then produce the audio through the Miadi
  server's publish route, with the binding written into the record as it is
  created. The tool returns a playable reference alongside the record, so the
  voice is hearable in the same turn it was spoken.
- **Inputs:** `text` (required), `origin` (**required**), `episode?`, `persona?`,
  `lang?`, `source?`.
- **Returns:** `PublishToEpisodeResult` — the `VoiceMessage`, the resolution, and
  the `PlayableVoice`.
- **Binding at creation, not after:** this is the structural point of the tool.
  The 93 unaddressable records exist because binding was a later act that never
  came. A voice published through this tool cannot enter that state.
- **What happens when the episode does not resolve:** the enforcement decision —
  refuse, publish unbound, or require confirmation — is
  `[voice-episode-binding spec § Enforcement decision table]`. This tool
  implements that table's verdict and states which row it took in its response.
- **Origin passthrough:** `origin` is handed to the voice layer untouched. Fields
  the server stamps (`serverHost`, `serverUser`, `reach`, `attested`) are the
  voice layer's and cannot be supplied by a caller — a publisher never talks its
  way into `steerable`.
- **Origin is required, and the tool schema says so** *(2026-08-04)*. William,
  looking at a card this server had just published: *"nobody is capable of
  calling the API without supplying what is necessary in terms of the
  multiplexing for being steered back to have a discussion with them."* The
  required-field rule and its refusal text belong to `@miadi/voice`
  (`checkOriginInput`, `ORIGIN_CONTRACT_HELP`) and are enforced at three depths:
  the tool's own input schema, the publish route, and `produce()` — the single
  funnel into the ledger, so a gate cannot be walked around by adding a door
  upstream. `multiplexer: "none"` is a legal stored shape and an **illegal
  declaration**: it names precisely the voice nobody can answer.
  This package holds no second copy of the rule; its `superRefine` mirrors only
  the required-field lists, which is stated in the code where it happens.
- **The declaration is probed, not trusted** *(2026-08-05)*. Requiring the field
  taught agents to produce a value, not to read one: `cf66ab5d` declared herdr
  pane `wH:p2` in session `default` on the portal's own host and user, where no
  such workspace has ever existed, and the card drew a Steer button that led
  nowhere. When `reach` is `steerable` — same host, same user, the only case the
  server can check — `probeOriginTarget` asks the live inventory. `live` stamps
  `attested: "server"`; `absent` refuses the publish with what the inventory
  actually holds; `unprovable` publishes and records why nothing could be
  proven. The third state is load-bearing: an unreadable inventory proves
  nothing, and refusing on it would take voice down whenever a probe hiccuped.
  `attested: "server"` means the pane was SEEN, never that the persona occupies
  it — `occupantId` is recorded and compared by nothing, so the card reads
  `pane live` and the word `verified` stays unspent.
- **Refusals:** a missing or unanswerable `origin`, unknown persona (the voice
  layer's own gate), text over the layer's maximum, and any write attempted
  without the server's write token.

---

### Tool 4 · `voice_create_episode`

The tool the human named directly: the MCP *"would lead to creating, I supposed a
new episode."*

- **Behavior:** When no existing episode is adequate, mint one by invoking
  `mkepisode` with `MW_API_URL` set to the Chronicle wheel, then **prove each
  closing stage separately** and report what it proved. Optionally publish a
  `firstVoice` into the new vessel, which makes the episode audible at birth.
- **Inputs:** `number` (positive integer, must be free), `title`, `goal`,
  `references` (at least one `owner/repo#n`, ordered, repeatable),
  `audience?` (`community`, the default, or `public`), `firstVoice?`.
- **Returns:** `CreateEpisodeResult` — folder name, wheel node id, path, audience, the five
  `ClosingStageProof` entries, `owedActions`, and the first voice when one was
  published.
- **Invocation contract:**
  - `-n/--number` must be free; `mkepisode` never overwrites, merges or repairs,
    and refuses a number that already resolves. **Which number is free is not
    this tool's judgement** — allocation over the union of the local tree and
    `origin/main`, `max + 1`, and the refusal to back-fill are
    `[episode-addressing spec § Number Allocation · How the next number is chosen]`.
    This tool fetches and consults that rule; it never scans the local root alone.
  - `-r/--reference` is required and repeatable; the first becomes the card's
    `source_issue`.
  - `MW_API_URL` **must** be `http://127.0.0.1:8040`. `mkepisode` assumes no
    default url: unset and unflagged, the vessel is born invisible and writes no
    receipt at all, so nothing on disk records that it was never registered.
    That silence is the largest drift class in the chronicle.
  - `https://mw.tail3b11eb.ts.net` is Gaia's ceremony wheel, offline since
    2026-07-29. A Chronicle episode registered there is lost. An implementation
    **refuses** that host outright rather than warning about it.

---

### The closing gate is part of the tool, not after it

**A vessel is not closed by the command that made it.** `mkepisode` exits 0
whether registration succeeded, silently skipped, or failed — registration is
fail-open by design, so the gate belongs to the caller. An MCP that creates
episodes and reports success recreates exactly the drift this work exists to
resolve: on 2026-08-04 the chronicle held 147 vessels, 15 cards, and 10 receipts
— three records of the same episodes that must agree and do not.

Five stages, each proven separately. **Never report a later word than the stage
actually proven.**

| Stage | Proof (run it; read the output) | Who performs it |
|---|---|---|
| `created` | `ls "$ROOT/<name>/episode.yaml"` | the tool |
| `committed` | `git -C /srv/miadi/episodes log -1 --oneline -- "miadi-chronicle/<name>"` | the human |
| `pushed` | `git -C /srv/miadi/episodes rev-list --count origin/main..main` → must be `0` | the human |
| `registered` | `curl -sf -o /dev/null -w '%{http_code}' "$WHEEL/api/nodes/chronicle:<name>"` → `200` | the tool |
| `receipt-verified` | the receipt's `state` and `url` match what that curl just said | the tool |

`$ROOT` is the chronicle root; **the git root is one level up**. A `git` command
run with the wrong `-C` reports a clean tree for a chronicle it cannot see —
which is why `chronicleGitRoot` is a separate configuration value and not
derived by string manipulation.

**Stages 2 and 3 are the human's.** They stage named files and push; the tool
never runs `git add`, `commit` or `push`, and never `git add .` or `-A`. So the
tool reports them as `owed` and emits the exact commands in `owedActions`:

```bash
git -C /srv/miadi/episodes add \
  "miadi-chronicle/<name>/episode.yaml" \
  "miadi-chronicle/<name>/.mw-registration.json"
```

The receipt is a dotfile, not gitignored, and easy to leave behind — which is why
it is named in the owed command rather than assumed.

**An unpushed vessel has not claimed its number.**
`[episode-addressing spec § Number Allocation]` extends the closing gate
backward: for allocation, *pushed* is the first stage that counts. So while
stage 3 reads `owed`, the episode this tool just minted holds a number another
host may still take — and if it does, the folder is renamed **before any content
lands**, because after content exists the folder name is frozen: it is the wheel
key. This tool therefore states the number as *claimed on push*, never as
allocated, and a caller that publishes a large first voice into an unpushed
vessel has narrowed its own room to rename.

**`owed` is a first-class state.** A tool that omits a stage it did not perform
reads as if the stage passed. A tool that says `owed` and hands over the command
has told the truth and left the next motion with the human.

**A pending or lying receipt is a debt, never a record.** `state: pending` means
the vessel is invisible. `state: registered` with no node on the wheel is worse:
it asserts something false, and nothing downstream can distinguish it from a true
one. The tool returns the receipt's real state; if the wheel is genuinely down,
the honest answer is `pending`, truthfully dated, with the retry owed.

---

### Tool 5 · `voice_list_episode_voices`

- **Behavior:** Resolve the episode, then enumerate its bound voices with
  optional filters — `query` as a substring of the spoken text, `persona`,
  `lang`, `listened`. Newest first.
- **Inputs:** `episode?`, `query?`, `persona?`, `lang?`, `listened?`, `limit?`.
- **Returns:** the resolution, the total before `limit`, and the voices.
- **Why text search works at all:** every live ledger record carries `text`
  (100/100, verified). Search is over the corpus itself, not over filenames.
- **The two-corpus question** — what to do with voices that belong to no episode,
  and how the voice corpus and the episode corpus relate as wholes — is
  `[voice-episode-binding spec § The two-corpus resolution]`. This tool
  presents that resolution's outcome and defines none of it.

---

### Tool 6 · `voice_episode_closing_status`

- **Behavior:** Read-only. Re-run all five proofs for a named episode and report
  what each command **actually said**, never a summary of what it should say.
  Name any drift shape found.
- **Inputs:** `episode`.
- **Returns:** `ClosingStatusResult` — the five proofs, the drift shape names, and
  the commands owed to redeem them.
- **Drift shapes** are the chronicle reconciler's vocabulary: `GHOST-NODE`,
  `UNCOMMITTED-VESSEL`, `UNPUSHED-VESSEL`, `DIRTY-VESSEL`, `LYING-RECEIPT`,
  `PENDING-RECEIPT`, `POISONED-RECEIPT`, `UNREGISTERED-VESSEL`.
- **Repair is not this tool's:** drift is repaired one vessel at a time, by its
  owner, on the human's word. A bulk sweep is not a fix — it is a second, larger
  event with no one to answer for it. This tool reports and stops.

---

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Hearing the episode you are inside

- **User Intent**: Hear what has been spoken into the work at hand.
- **Current Reality**: The agent is at a shell inside an episode folder. A
  hundred MP3s exist; nothing connects the directory to any of them.
- **Natural Progression Steps**:
  1. The agent calls `voice_play_episode` with no `episode`.
  2. The resolver reads the working directory, matches the folder name, and
     returns the episode with `method: "cwd"` and the reason it matched.
  3. The bound voices come back as playable URLs with their spoken text.
- **Achieved Outcome**: Audio plays, and the agent can say which episode it is
  hearing and why.
- **Supporting Features**: the resolver, the playback references, the text
  travelling with each voice.

**Creative Advancement Scenario**: Speaking into an episode that does not exist yet

- **User Intent**: Leave a spoken note about work that has just begun.
- **Current Reality**: No episode covers it; the nearest resolves at low
  confidence and would be a guess.
- **Natural Progression Steps**:
  1. `voice_resolve_episode` answers `episode: null`, `method: "unresolved"`,
     with the near misses listed as alternatives.
  2. The agent calls `voice_create_episode` with a number, title, goal and at
     least one `owner/repo#n` reference, plus a `firstVoice`.
  3. The vessel is minted and registered; the voice is published bound to it.
  4. The result names `created` and `registered` as proven, `committed` and
     `pushed` as owed, and hands back the exact `git add` command.
- **Achieved Outcome**: An episode that is audible at birth, and a human holding
  the two commands that finish it — no claim of a closure that did not happen.
- **Supporting Features**: the honest null, the five-stage ledger, `owedActions`.

**Creative Advancement Scenario**: The corpus becoming more addressable as it grows

- **User Intent**: Find the moment someone explained a decision out loud.
- **Current Reality**: 7 of 100 records can name their episode, and only by
  accident.
- **Natural Progression Steps**:
  1. Every voice published through `voice_publish_to_episode` carries its binding
     from creation.
  2. `voice_list_episode_voices` searches the spoken text of an episode directly.
  3. Each search returns from the bound set, which is larger than it was.
- **Achieved Outcome**: The proportion of addressable voice rises with use rather
  than through a migration.
- **Supporting Features**: binding-at-creation, text-carrying records.

---

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `MIADI_API_URL` | `http://127.0.0.1:3335` | Miadi server holding the voice routes |
| `MIADI_API_TOKEN` | — | Bearer token for write-gated routes (`/api/voice/publish`) |
| `MW_API_URL` | `http://127.0.0.1:8040` | Chronicle wheel. Never Gaia's ceremony wheel |
| `MIADI_CHRONICLE_ROOT` | `/srv/miadi/episodes/miadi-chronicle` | Episode folders |
| `MIADI_CHRONICLE_GIT_ROOT` | `/srv/miadi/episodes` | Git root — **one level above** the chronicle root |
| `MIADI_MKEPISODE_PATH` | — | A `mkepisode.js` to run in place of the installed `mkepisode` |

Audio storage selection (`ASSEMBLY_VOICE_AUDIO_DIR`, `BLOB_READ_WRITE_TOKEN`) and
KV credentials belong to the server process, never to this one.

---

## Data shapes

Declared in TypeScript in the implementing package's `src/types.ts`:
`EpisodeFolderName`, `EpisodeNodeId`, `EpisodeRef`, `EpisodeResolutionMethod`,
`EpisodeResolution`, `PlayableVoice`, `PlayEpisodeResult`,
`PublishToEpisodeInput`/`Result`, `ListEpisodeVoicesInput`/`Result`,
`ClosingStage`, `ClosingStageProof`, `CreateEpisodeInput`/`Result`,
`ClosingStatusResult`.

`VoiceMessage`, `VoiceLang`, persona identity and origin shapes are
`@miadi/voice`'s and are imported, never re-declared.

---

## Boundaries

This specification does **not** define:

- the binding contract, playback path, enforcement decision table, discovery
  resolution order, or two-corpus resolution — `[voice-episode-binding spec]`;
- episode naming, numbering, iteration, or the addressing grammar —
  `[episode-addressing spec]`;
- TTS production, persona identity, or origin attestation — `@miadi/voice`;
- the medicine wheel's ontology or its write surface — this server never POSTs
  or PUTs to the wheel; the only wheel write in the whole surface is the one
  `mkepisode` performs during Tool 4.

## Dependencies not yet landed

At authoring time (2026-08-04) `[voice-episode-binding spec]` had not yet been
written to `rispecs/voice-episode-binding/`. Four contracts are cited above and
must be read from it before Tools 1, 2, 3 and 5 are implemented: the playback
path, the discovery resolution order, the enforcement decision table, and the
two-corpus resolution. Until then the tools have a shape and no verdicts, which
is the correct state for a scaffold — and the reason these rules are cited here
rather than invented.

🌸: The voices were never lost, only unaddressed — and an address is the smallest
thing you can give someone that lets them arrive.
