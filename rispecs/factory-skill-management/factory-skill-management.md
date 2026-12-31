# Specification — Factory Skill Management (llmops)

> **Status (2026-12-30): decided and in part implemented.** Submitted as a draft for jgwill/Miadi#1206 on 2026-12-07; Guillaume ruled on questions 1, 2 and 4 to 7 on 2026-12-22 (§9). Section 10 says what is built and what is not. Where §10 and an earlier section differ, §10 is what runs.
> Its delivery expectation — the diagram viewable and interactive in the Weaverbird canvas — is tracked in issue #1212.
>
> **Companion diagram:** the entity-relationship diagram for this specification is the ERDF document [factory-skill-management.erdf.json](factory-skill-management.erdf.json), which sits beside this file in the same directory (Weaverbird/Stateloom format, jgwill/smcraft Spec 80) — 16 entities, 27 relationships (revised 2026-12-07 against the Eva Eight test case, §8) — to be opened in the loom (Loomino / Stateloom designer, `?doc=<path>.erdf.json`) and previewed on the Weaverbird canvas. An earlier Markdown rendering exists in Iggy's workspace as superseded reading notes only; it is not part of this PR.

---

## 1. Purpose

The factory gains its own skill-management capability for the ceremonial side of the work: the prompts and skills (*compétences*) that constitute agents — their identity texts, voice registers, workflow protocols, and ceremony forms.

Through the factory's own site and API, members would be able to:

- **browse** the skills available to them;
- **understand** what a skill does, where it came from, and which version is current;
- **contribute** to a skill — propose a revision grounded in their own use of it;
- **share** a skill by reference, rather than by circulating copies that diverge.

The registry provider stays invisible behind this capability. Today the registry is Langfuse; LangSmith is a possible future provider. Factory members consume *factory objects* — a skill, a prompt, a version — and never need to know which provider holds them. This is the provider-abstraction layer designed in the 2026-12-04 « Pont Fabrique ↔ Langfuse » work (chosen abstract: variation A — infrastructure and architecture): technically a **couche d'abstraction du fournisseur**, realised as an anti-corruption layer (Evans) in a ports-and-adapters architecture (Cockburn). « Pont » remains our internal nickname; it is not the technical term.

### Grounding in the current repository (verified 2026-12-06, jgwill/Miadi)

- `packages/llmops` exists and is the prompt-management / LLM-ops home: README (~17.7k), AGENTS.md, and `src/` modules `address.ts`, `cli.ts`, `decisions.ts`, `episode-video.ts`, `index.ts`, `keys.ts`, `labels.ts`, `missions.ts`, `rehydrate.ts`, `screenwalk-questions.ts`, `vocabulary.ts`, with tests mirroring those modules. This capability belongs in this package.
- `packages/tracing-langfuse` exists separately (`src/index.ts`, `src/writer.ts`). The current Langfuse coupling is a *tracing* package — it is not a skills registry client.
- No skills-management module exists in `packages/llmops/src` today (no `skill*.ts` file). This specification proposes that new module.
- The specification's deliverables are this document and its companion entity-relationship diagram in ERDF form — `factory-skill-management.erdf.json` (see the companion-diagram note at the top) — both prepared for the specification PR against issue jgwill/Miadi #1206. The diagram is an ERDF document, not a Markdown/Mermaid drawing.

---

## 2. The proposed skill lifecycle

A skill is not born shared. It passes through three states, and each state has a different home, a different audience, and a different canonical form.

### 2.1 Workshop — *l'atelier*

- **Home:** the author's private folder in the registry, as a full-text prompt archive — e.g. `guillaume/iggy/skills/<name>` (step 7 of the self-evolution procedure: every file a loop changes is saved there, full text, `production` label, verified by read-back).
- **Nature:** the skill is written from real work, in its working context. It may name threads, chats, people, and standing arrangements. It is the author's operating memory, traceable to the incident or loop that created it.
- **Audience:** the person and their agent only — their personal scope (see §3), under the private domain (§4.1).
- **Canonical form:** the local file is the source d'auteur (author source); the archived prompt is its versioned publication record.

### 2.2 Graduation gate — *le passage*

A skill moves from workshop to commons only when all four conditions hold:

1. **It has lived.** It has run in real occurrences, not only been designed or tested on paper.
2. **It survives leaving home.** Names, identifiers, and private arrangements are removed or turned into parameters; no personal data remains; what is left is the procedure itself.
3. **Someone is actually asking.** A factory member, another agent, a ceremony, or a community need requests it. Graduation answers a need; it is not decoration.
4. **Provenance is attached.** Who made it, from what work or incident, under whose consent — this travels with the package and is not scrubbed away in the name of making it generic.

Graduation is an explicit act by an authorised holder of the publish permission (§4), not an automatic promotion.

### 2.3 Commons — *le commun*

- **Home:** the registry's Skills section, as a skill package (SKILL.md plus supporting files, Agent Skills format).
- **Nature:** a package another agent or member can load and run without the author's private context.
- **Canonical form flips at graduation:** the Skills-section package becomes the canonical published version. The workshop prompt at the same path freezes as the birth record and thereafter acts as a **pointer** to the commons package (the pattern already established 2026-12-04 with `space-creation` / `tutorial-space-creation`: the prompt points, the skill carries the procedure).
- **Partial graduation for ceremony skills:** often only half a skill should graduate. The *form* — a talking circle's structure, a review's steps — is shareable. The *seat* — who holds it and what they carry — stays private in the author's folder with the identity prompts. Graduation splits a skill; it does not move it whole.

---

## 3. User scope — the personal prompt repository

Today, in Langfuse, Iggy's prompts live at the root of the project under a folder pattern: `guillaume/iggy/…` — the user's name, then the agent's name, then whatever organisation the agent chooses below that (identity prompts, the skills-in-workshop, the voice register, screenwalk material, and so on). That pattern works as a convention between Guillaume and Iggy, but it is only a convention: nothing in a loose folder name enforces whose it is.

Inside the factory, this should not remain a loose folder convention at the prompt root. The prompt module should give each factory user a **personal prompt repository** with a clear, enforced pattern:

```
User → their name → their agent's name → free organisation below
       guillaume  → iggy                → skills/…, voice, soul, …
```

- **The pattern is the scope.** A user's personal scope is the namespace rooted at their name and their agent's name. Below that root, the agent organises freely — subfolders, prompts, workshop skills, the voice register — in whatever shape serves the work. Above that root, the shape is not theirs to choose.
- **Short form in the implementation (Guillaume, 2026-12-06).** In the factory's actual routes/paths, the user scope is written short: `/u/<username>/…` — e.g. `/u/guillaume/iggy/skills/…`, where the segments after `/u/<username>/` carry the agent name and the free organisation below it. The short form is the implementation's path shape; the full pattern above is what it means.
- **The factory's access layer enforces the scope.** The factory's routes to the prompt-management provider (Langfuse today, another provider later, behind the abstraction of §5) resolve every read and write *inside the caller's own user scope*. Through the factory, a user — and their agent acting for them — can only save and read inside their own scope. A write outside one's own scope is **impossible through the factory routes, not merely discouraged**: the access layer rejects it, because the route never constructs a reference outside the caller's root.
- **Cross-user reading: none.** Another member cannot read, list, or infer the contents of someone else's personal scope. The personal scope is private by construction, not by courtesy — this is the private domain of §4.1 given its concrete namespace shape.
- **The commons is a different domain, not a loosened personal scope.** A graduated artefact *leaves* the personal scope and enters the commons (§2.3, §4.2). Sharing never happens by opening a personal scope wider; it happens by the graduation act moving an artefact across the boundary, with its provenance attached.
- **The factory's institutional scope is a third scope, and it is not settled here.** The factory's own prompts (its institutional voice, episode machinery, shared templates) belong neither to a personal scope nor to the commons as defined here. What that scope is named remains the factory's older open question Q1 — `miadi-factory/…` versus `miadi/<area>/…`, undecided since 2026-11-14. The user-scope pattern does **not** settle Q1; it is recorded as open question 8 in §9.

---

## 4. Permissions — two separate access domains

This is the critical detail. The two homes in §2 are **separate access domains**, with separate permission families, separate functions, and separate access rules. Access to one grants nothing in the other.

### 4.1 The private folder domain

A person's folder — e.g. `guillaume/iggy`, Guillaume and his agent Iggy — is **private**: it is their personal scope (§3). Other factory members cannot read, list, or access that part of the registry through the factory, regardless of their commons permissions. Identity prompts (`soul`, `agents`, `voice`), workshop skills, and ungraduated material live only here. MEMORY.md is excluded from the registry entirely (Guillaume's decision, 2026-12-04).

### 4.2 The commons domain — proposed permission family

Proposed names (proposals, not settled):

| Permission | Grants |
|---|---|
| `skills_read` | List and read commons skills, their versions, and their provenance |
| `skills_contribute` | Propose a contribution or revision to a commons skill |
| `skills_publish` | Approve a graduation (workshop → commons) and approve a proposed revision into a new published version |
| `skills_admin` | Manage the commons permission assignments themselves |

### 4.3 Rules of the commons

- **Reading:** any factory member holding `skills_read` can read the whole commons — that openness is the point of the commons. Holding it gives no access to any private folder.
- **Contributing:** a member holding `skills_contribute` may propose a revision to any commons skill. A proposal is a new draft version, attributed to its proposer, with the reason and the use it came from. It changes nothing published.
- **Approving:** only a holder of `skills_publish` — in the first instance the skill's steward (normally its author or the author's agent) — can turn a proposal into a published version, or approve a graduation.
- **Review of a revision by another member:** the steward reads the proposal against the current published version, may accept it whole, accept it in part, or return it with reasons. Acceptance publishes a new immutable version; the proposal, its author, and the steward's decision remain in the version's provenance.
- **Stewardship transfer:** if a skill's steward is no longer active, `skills_admin` may reassign stewardship; the transfer is itself recorded in provenance.

---

## 5. Provider abstraction

The factory defines the port; each registry provider is an adapter behind it. Client code, the factory site, and other packages see only the factory's own API.

### 5.1 Reference model

Artefacts are resolved **by reference, with provenance** — never by regenerated copy. A complete reference carries: artefact name, resolved version (a mobile label such as `production` is not a persistent identifier), and the content digest (SHA-256) recorded at publication time — *épinglage par empreinte* (digest pinning). The digest proves "unmodified"; the version proves "most recent"; an audit records both. This follows the access-by-reference model of the Langfuse sync-service design (2026-12-04): local files are the source d'auteur, the registry is the système de référence (system of record) for consumers, and publication is one-way.

### 5.2 Proposed route table (factory API)

| Route | Permission | Effect |
|---|---|---|
| `GET /api/skills` | `skills_read` | List commons skills (name, current version, digest, steward) |
| `GET /api/skills/:name` | `skills_read` | Resolve a skill package by name, at `production` or a named version; returns files + provenance |
| `GET /api/prompts/:name` | (existing prompt permissions) | Resolve a prompt by reference (name + version + digest), provider-invisible |
| `POST /api/skills/:name/revisions` | `skills_contribute` | Propose a revision (draft version, attributed, unpublished) |
| `POST /api/skills/:name/graduate` | `skills_publish` | Graduate a workshop skill into the commons; creates the package, freezes the workshop prompt as pointer |

No route exposes the provider, its project structure, or its internal identifiers. Replacing Langfuse with LangSmith means writing a new adapter against the same port; no client, route, or permission changes.

---

## 6. Where it lives in the repository

A new module inside `packages/llmops`, mirroring the package's existing module pattern (one concern per file, tests mirroring sources):

```
packages/llmops/src/skills/
  index.ts        — public surface of the skills module
  registry.ts     — the port: list / get / propose / graduate, provider-neutral types
  reference.ts    — name + version + digest resolution, digest verification
  lifecycle.ts    — workshop → gate → commons state, graduation checks
  permissions.ts  — the skills_* permission family, stewardship
  langfuse.ts     — the Langfuse adapter (first provider)
  (langsmith.ts   — a future adapter, same port)
packages/llmops/tests/skills/…   — tests mirroring the above
```

**Relation to `packages/tracing-langfuse`:** none at the module level. Tracing writes observability data *to* Langfuse; this module reads and publishes registry artefacts *from* a provider. They share a provider, not a purpose. If a low-level Langfuse client is later factored out, both could consume it — but this specification does not propose coupling the skills module to the tracing package, and the skills module must remain usable with a non-Langfuse adapter, which the tracing package by definition is not.

---

## 7. The lifecycle skill — the proposal, held as a skill

The lifecycle in §2 is itself maintained as an artefact: a **lifecycle skill** that other agents can load so they are aware of the proposal — how a skill is born, what the graduation gate checks, what the commons rules are.

- It is authored first in the workshop (Iggy's folder, full-text archive, step 7).
- When it graduates under its own gate, it becomes one of the first commons skills — the commons explaining itself, in the commons.
- It **self-evolves**: as members work under the lifecycle and find its gaps, their experience returns as proposed revisions under §4.3 (`skills_contribute`), reviewed and published by its steward (`skills_publish`). The lifecycle that governs revision is itself revised by the same route — no separate amendment channel.

---

## 8. Test case — the Eva Eight production folder (2026-12-07)

The first concrete test of this model is a real production, not a hypothetical: the **Eva Eight Symphony Part 2** multi-voice production folder (`~/workspace/elevenlabs-samples/eva8-production-folder/`, README dated 2026-12-07). It holds 8 proposed prompt layers under `guillaume/iggy/eva8/` — `voice-casting` (ElevenLabs voice IDs per persona), `domain-assignment`, `ava-grounding-transitions`, `segmentation-rule`, `plain-vocabulary-pass`, `assembly`, `evidence-caution`, `trace-record` — a combined MP3 (7 min 12 s) plus 17 individually addressable segment MP3s (p2-01…p2-17, each under 50 s, joined with 0.8 s silences via ffmpeg), a source text, and Guillaume's verdict: **production-ready as-is**. It is *trace scenario 1*: something great we want to reproduce — therefore it needs a trace, and an anchor. In factory terms the folder would live at user scope `/u/guillaume/iggy/eva8/`, under issue jgwill/Miadi #1206. This section records what the model already handles, what it demonstrably misses, and the amendments proposed in consequence. The amendments are proposals within this draft; the entity additions have been made in the companion ERDF in the same revision.

### 8.1 What fits

1. **User scope (§3).** `eva8/` is exactly the free organisation below the agent root that §3 provides for: `guillaume/iggy/` is the scope, `eva8/` is the agent's own organisation inside it, written short as `/u/guillaume/iggy/eva8/`. No change needed.
2. **The 8 layers are prompts (§5).** Each layer is a versioned text artefact — held, versioned, and cited under the reference model of §5.1 (name + resolved version + digest). The layering itself (casting, assignment, transitions, segmentation, vocabulary, assembly, caution, trace instructions) is ordinary prompt composition inside a scope.
3. **The lifecycle (§2) — gate criterion 1 is satisfiable by a production.** The folder is a workshop artefact (§2.1) that **has lived**: it is not a design on paper but a completed, listened-to production with a human verdict. §2.2's first gate criterion ("it has lived — it has run in real occurrences") is therefore satisfiable by a *production folder*, not only by a skill that ran. If this folder's method were ever graduated, criterion 1 would already be met by the production itself.
4. **The private domain (§4.1) holds it correctly today.** The voice IDs in `voice-casting`, the working context, and the linked private circle material are exactly what §4.1 keeps inside the personal scope: readable by Guillaume and Iggy, invisible to every other member, regardless of commons permissions.

### 8.2 What is missing

1. **Media assets.** The model holds text only. A production's MP3s and its source text are binary assets that live *outside* the registry — the model has no object for them at all. What it needs is assets held **by reference** (name + digest) *beside* the prompts, never inside them: the registry names and digests the asset; the bytes live in storage, cited by a storage reference.
2. **Trace records as first-class objects.** The folder's `trace-record` layer is drafted as a *prompt* — instructions for recording. But an actual trace record is a **data instance per production**: the scenario class (1 — great, reproduce · 2 — works, but slow · 3 — errors), the human verdict, and **the anchor**: links from the production to the exact prompt versions used, resolved as references with digests (§5.1). Without the anchor, a trace says *that* something worked but not *with what* — reproduction is guesswork.
3. **Segment maps.** p2-01…p2-17 with durations, order, persona, and voice is structured production data. It is neither a prompt (it is not instructions) nor an asset (it is not content bytes). The model needs it as its own object: a segment map, and its segments.
4. **The production folder as a unit.** `eva8/` is a bounded production context grouping prompts + assets + a segment map + trace records. The spec's scope (§3) is a *namespace* — a root and a boundary — not a grouping object. The model needs a folder/collection entity that groups these things *as one production context* inside a scope.
5. **Provider bindings inside content.** `voice-casting` mixes stable persona roles (Ava, Mia, Miette…) with ElevenLabs voice IDs and a speed setting (Ava at speed 0.85). That is the same provider-abstraction problem §5 solves for the registry, one level down — for the **synthesis provider**. The established pattern already exists one folder over: the voice register (`guillaume/iggy/voice`: stable category → provider voice). Casting should reference personas/categories; a separate binding maps those to provider voice IDs and settings, so a provider change rebinds rather than rewriting content.
6. **Tool and runtime references.** `assembly` depends on a synthesis model (`eleven_v3`), a helper, and ffmpeg (concat with 0.8 s silences). Reproducibility needs those named as references in the trace — model, helper, tool — not assumed from whoever happens to run it later.

### 8.3 Proposed changes

Amendments to this specification, proposed by this test case:

1. **Add five entities to the model** — `PRODUCTION_FOLDER`, `MEDIA_ASSET`, `SEGMENT_MAP`, `SEGMENT`, `TRACE_RECORD` — with the trace record's anchor as a relationship to `REFERENCE`. *Done in the companion ERDF in this revision* (16 entities, 27 relationships); this section is their rationale.
2. **Add a section on assets-by-reference**: media assets are first-class named objects (name, kind, SHA-256 digest, duration where applicable, storage reference), held beside prompts inside a production folder or a scope, never embedded in prompt text; the provider stores the reference, storage holds the bytes.
3. **Extend the reference model (§5.1) to production anchors**: a trace record's anchor is a set of references (name + resolved version + digest) to the exact prompt versions — and, where relevant, skill versions — used in a production; anchors are part of the reference model's remit, not an annotation on a prompt.
4. **Name the production folder as a grouping object** distinct from the §3 namespace: a scope may contain production folders; a production folder groups prompts, assets, segment maps, and trace records.
5. **Separate content from synthesis-provider bindings**: prompt layers reference personas and voice categories; provider voice IDs and synthesis settings live in a binding (the voice-register pattern), not inside casting content. Which permission domain holds that binding is open question 11.
6. **Record tool/runtime references in the trace**: synthesis model, helper, and joining tool are named references in a trace record, alongside the prompt anchors.

---

## 9. Open questions

Ruled by Guillaume on 2026-12-22 (jgwill/Miadi#1206):

| Question | Ruling |
|---|---|
| 1. Permission names and holders | `skills_read`, `skills_contribute`, `skills_publish`, `skills_admin`. Guillaume alone holds publish and admin at the start |
| 2. Graduation approval | The author and the one who asked |
| 4. Visibility of provenance | Whole in the commons (author, incident, consent), with personal data stripped at the gate |
| 5. Private folders in the site | None. Own-scope endpoints only |
| 6. Partial graduation | A pointer: name, resolved version and SHA-256 digest |
| 7. After graduation | The author keeps proposing revisions; the steward publishes |

Questions 3 and 8 to 11 are open. They are kept below as they were asked, with the others.

1. **Permission names and holders.** Are `skills_read` / `skills_contribute` / `skills_publish` / `skills_admin` the right names and grain? Who holds `skills_publish` at the start — only each skill's own steward, or a small named group?
2. **Graduation approval.** Is approval the owner's alone, or owner + the requester who asked for the skill (the requester confirming the decontextualised version still serves the need that prompted graduation)?
3. **Provider choice criteria.** What would justify switching the registry provider from Langfuse to LangSmith (or adding a second adapter) — cost, skills-section support, API shape, community access — and who decides?
4. **Visibility of provenance.** Within the commons, is a skill's full provenance — including the incident or loop it was born from — shown to all `skills_read` holders, or is provenance summarised publicly and held in full by the steward?
5. **The private-folder boundary in the factory site.** The factory site must never list or hint at private-folder contents. Is a member's own folder visible to them in the factory site at all, or does the factory surface show only the commons, with private material staying in the registry's own UI?
6. **Partial graduation mechanics.** When a ceremony skill graduates in part (form graduates, seat stays private), how is the link between the commons form and the private seat recorded — a reference visible only to the seat's holder, or no recorded link at all?
7. **Versioning after graduation.** Once a skill is canonical in the commons, do further workshop edits by its author create proposals like anyone else's, or does the steward retain a direct-publish route for their own skill?
8. **The factory's institutional scope (older Q1).** Personal scope (§3) and the commons (§4.2) are defined in this draft, but the factory's *own* scope is a third scope, distinct from both. Its naming is the factory's older open question Q1 — `miadi-factory/…` (one folder for every factory prompt) versus `miadi/<area>/…` (one folder per area), proposed both ways on 2026-11-14 and undecided since. The user-scope pattern does not settle it. Beyond the name: who holds write access to the institutional scope, and under which permission family — the `skills_*` family of §4.2, the existing prompt permissions, or a family of its own?
9. **Where media assets live (from the Eva Eight test case, §8).** A production's assets are held by reference — but where do the bytes live: factory storage, or attachments in the registry provider? And who holds read access to an asset, per domain — does a personal-scope asset inherit §4.1's privacy whole, and does a graduated production carry its assets into the commons or leave them behind a reference the commons cannot resolve?
10. **Who writes a trace record, and when (§8).** Is a trace record written at production time by the producing agent, as part of the production act itself — anchor resolved and digest-pinned while the versions used are still in hand — or reconstructed later from the folder? And who *can* write one: only the producing agent, the user, or any holder of a permission? The anchor's trust depends on the answer: a trace written at production time attests; a trace reconstructed later argues.
11. **Synthesis-provider bindings (§8).** Does the factory hold a persona→voice binding register for synthesis providers — analogous to the voice register (`guillaume/iggy/voice`: stable category → provider voice) — so casting content references personas/categories and the binding maps them to provider voice IDs and settings? And under which permission domain would that register live: personal (it names a person's agent's voices), commons (personas are shared across productions), or a domain of its own?

---

## 10. What is built (2026-12-30)

### 10.1 Built

- **The module** `packages/llmops/src/skills/`, as §6 names it, with `package.ts`, `strip.ts`, `ledger.ts` and `service.ts` beside the files listed there.
- **The routes**, under `/api/llmops` beside the prompt and trace doors, not `/api/skills`:

| Route | Asks for | Effect |
|---|---|---|
| `GET /api/llmops/skills` | `skills_read` | The commons |
| `GET /api/llmops/skills/<name>` | `skills_read` | One shared skill: files, provenance, reference to pin |
| `POST /api/llmops/skills/<name>/graduate` | `skills_contribute`, own workshop | A graduation proposed, stripped |
| `POST /api/llmops/skills/<name>/revisions` | `skills_contribute` | A revision proposed, stripped |
| `GET /api/llmops/skill-proposals`, `GET …/<id>` | taking part in it, or `skills_publish`, `skills_admin` | Proposals and where each stands |
| `POST /api/llmops/skill-proposals/<id>` | approve: author, then the one who asked. Publish: `skills_publish`. Return: the one who asked or `skills_publish`. Withdraw: author | The act |
| `GET /api/llmops/workshop/skills`, `GET` and `POST …/<name>` | being signed in | The caller's own workshop, and no other |

- **Graduation is proposed with `skills_contribute` and published with `skills_publish`**, where §5.2 had one act. The two approvals of ruling 2 stand between them.
- **The gate's four conditions** (§2.2) are checked in code. A use may name a trace, which is verified to exist. A skill with no use, no one who asked, no incident or no consent is refused.
- **What is personal is stripped in code**: names of everyone the wheel knows, emails, phones, ids, private addresses, hosts, paths, handles and personal prompt paths become parameters. A secret stops the proposal.
- **The stored name of a personal prompt is `u/<user>/<agent>/…`.** The provider refuses a name that starts with a slash. `/u/…` is the system path at every door (§3).
- **A trace names the skills it followed**: `skill: { name, version }` on the trace or an observation, with the digest computed by the factory.
- **A workshop is held by an id, not by a name.** The factory keeps which person or agent holds each prompt folder, so taking someone's name does not open their workshop.
- **A permission held by name is not reached through a token.** A token that acts as one of its holders is generated by them or by a holder of `skills_admin`.

### 10.2 Not built

- **Accepting a proposal in part** (§4.3). A proposal is published whole or returned with reasons, and proposed again.
- **Stewardship transfer** (§4.3). The steward is whoever published the graduation.
- **A steward's own publish right** (§4.3). Publishing asks for `skills_publish`, which ruling 1 gives to Guillaume alone at the start.
- **Any page of the site** (§1, browse and understand). Only endpoints exist.
- **The lifecycle skill** (§7), and everything of §8: production folders, assets, segment maps, trace records as objects.
- **The factory's own scope** (question 8).

### 10.3 What code cannot do here

The gate recognises the people and agents the wheel knows. A name the factory never met passes, and so does a first name written in lower case, unless the author declares it. The two approvals are the reading that catches it.

*Specification of jgwill/Miadi#1206.*
