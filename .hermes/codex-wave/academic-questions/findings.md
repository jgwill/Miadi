# Findings: Transcript Inquiry Ceremony and Miadi Runtime Evolution

Date: 2026-04-28

Scope: This report reads the specified live loci through RISE: Reverse-engineer -> Intent-extract -> Specify -> Export. It treats the Kherix<->MiaClaw remote session as evidence of an unresolved placement problem: transcript-driven inquiry is not only content intake, and not only agent execution. It is a ceremony that links conversation, transcript preservation, PDE inquiry scaffolding, issue/STC authoring, and runtime continuity.

## RISE Trace

**Reverse-engineer.** The miadi-agent spec already names Miadi-Agent as a "living, conversational service" with a stable runtime layer that can converse, execute delegated work, preserve continuity, keep parity with Miadi-Code, and remain replaceable as a forked boundary (`/usr/local/src/mightyeagle/rispecs/miadi-code/miadi-agent/SPEC.md:11-20`). It also names PDE, STC, dashboard, multiline input, and A2A as related surfaces (`SPEC.md:24-35`). The runtime planning brief adds the second contract pressure: orchestration across agent providers and a transcript/artifact contract (`/usr/local/src/mightyeagle/.hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md:60-74`).

**Intent-extract.** The live system wants an interface where raw conversation or transcript material can become structured inquiry without losing its original relation. RISE asks what the system enables users to create, not what problem it removes (`/usr/local/src/mightyeagle/lib/coaia-narrative/llms/llms-rise-framework.txt:48-61`). Here the desired outcome is a reusable ceremony for moving from transcript to inquiry scaffold to issue/STC seed to runtime evolution.

**Specify.** The implied missing spec is a "Transcript Inquiry Ceremony" or "Conversation-to-STC Pipeline" contract. It should define intake artifact, faithful transcription, PDE decomposition, human annotation, sense-making/placement, issue/STC seed fields, execution eligibility, transcript/artifact storage, and return/closure.

**Export.** The export target is not one generic research note. It should become at least four specs: a research positioning note, a human-interface spec, a transcript/artifact contract, and an issue/STC seed template. This follows RISE's export guidance for technical documentation, UX requirements, and development-team creative advancement scenarios (`llms-rise-framework.txt:249-282`).

## Core academic questions

**AQ1: What is the epistemic status of a transcript inside Miadi?**

Already specified: The miadi-agent spec requires prompt understanding, preservation of implicit requirements, session continuity, logs/traces, and inspectable artifacts (`SPEC.md:84-112`). It does not yet state whether transcripts are evidence, testimony, memory, relational material, or task input.

Implied: The QMD result `llms-txt/llms-ceremony-pipeline.md` frames raw input as "living material" and names transcription as faithful representation before interpretation. This makes transcript handling an epistemic question: Miadi must decide whether a transcript is a source to preserve, a decomposition input, a consent-bearing relation, or all three.

**AQ2: How does Miadi prevent transcript inquiry from collapsing into task extraction?**

Already specified: RISE warns against reactive, elimination-oriented framing and defines structural tension as current reality, desired outcome, and natural resolution (`llms-rise-framework.txt:63-82`). The Indigenous Research Paradigm lists "Extraction Default" and "Premature Resolution" as anti-patterns (`/workspace/llms/docs/indigenous-research-paradigm.md:59-65`).

Implied: The QMD ceremony pipeline says sense-making must ask "what are you?" and explicitly warns not to convert every reflection into a task. That is directly relevant to MiaClaw's pattern: preserve transcript, scaffold inquiry, draft issue, shape STC seed fields. The conversion must be gated by discernment, not automation.

**AQ3: Can structural tension charting be treated as research method rather than only planning notation?**

Already specified: Miadi-Agent must understand STC/workspace state and preserve desired outcome vs. current reality framing (`SPEC.md:89-97`). Relational Science states that Structural Tension Charts function as ceremonial technology (`/workspace/llms/docs/relational-science.md:35-45`), and Indigenous Research Paradigm says structural dynamics are ceremonial technology (`indigenous-research-paradigm.md:7-19`).

Implied: STC seeds derived from transcripts should not be just project-management summaries. They should retain epistemic stance: what was heard, what relation produced it, what ambiguity remains, and what obligations carry forward.

**AQ4: What validates transcript-derived knowledge: correctness, usefulness, or relational accountability?**

Already specified: The runtime planning brief asks for success/failure status, artifact paths, continuation payloads, traces/logs, and lifecycle states (`runtime-fork-session-brief-updated.md:60-74`). Medicine Wheel research makes Wilson alignment, OCAP, consent, ceremony logs, and relational completeness computable concerns (`/workspace/llms/docs/medicine-wheel-research.md:11-19`, `medicine-wheel-research.md:41-50`).

Implied: A transcript-to-issue ceremony should distinguish engineering validation from relational validation. A syntactically correct issue may still be epistemically unsafe if consent, ownership/access, representation, or source obligations are missing.

**AQ5: What counts as continuity when conversation becomes runtime evolution?**

Already specified: Miadi-Agent must preserve continuity across sessions and maintain session continuity in interactive operator conversation (`SPEC.md:15-20`, `SPEC.md:99-102`). The planning brief assigns session continuity and trace emission to the runtime, while Miadi owns routing, persistence, and issue/spec traceability (`runtime-fork-session-brief-updated.md:93-105`).

Implied: QMD search for `preserve transcript` surfaced a concrete concern: single-agent per-message salience is not enough to preserve important lines, and a coordinating agent/infrastructure layer is needed. Continuity is therefore not just chat memory; it is transcript preservation plus queryable memory plus ceremony-aware placement.

**AQ6: How should multi-agent inquiry avoid anchoring and salience loss?**

Already specified: The deep-research locus prescribes broad-first search, MECE decomposition, gap analysis, and batch synthesis to avoid anchoring (`/workspace/repos/miadisabelle/workspace-openclaw/skills/deep-research/SKILL.md:27-43`, `SKILL.md:168-180`). It also explicitly says to start with short broad queries and narrow progressively (`SKILL.md:102-104`, `SKILL.md:121-125`).

Implied: For transcript inquiry, Miadi needs a similar research discipline inside the product: broad transcript scan, named inquiry angles, human annotation, follow-up probes, contradiction capture, and synthesis into issue/STC artifacts.

## Indigenous / relational research implications

Already specified: Relational Science says knowledge is relational, research transforms the researcher, and accountability extends beyond project timelines (`/workspace/llms/docs/relational-science.md:7-15`). Its reorientation table rejects knowledge-as-neutral-data and replaces linear methodology with cyclical accountable ceremony (`relational-science.md:19-28`). Indigenous Research Paradigm adds epistemological, ontological, axiological, and methodological shifts: knowledge is community-held, beings exist in webs of relation, value centers responsibility/respect/reciprocity, and method moves from extract-analyze-publish to relate-ceremony-transform (`indigenous-research-paradigm.md:23-55`).

Already specified: Medicine Wheel research gives a technical shape for these obligations: `ontology-core` carries Wilson alignment and OCAP tracking, `ceremony-protocol` carries ceremony logs/governance/consent, and `prompt-decomposition` makes PDE an intention-exploration practice (`medicine-wheel-research.md:11-19`). Its Four Directions multi-agent model places inquiry/bias detection in East, planning/consent in South, transcripts/field notes in West, and reflection/ceremony logs/Wilson alignment in North (`medicine-wheel-research.md:61-70`).

Implied for Miadi: transcript intake needs data sovereignty fields even when the transcript is not Indigenous knowledge. At minimum, source, consent, allowed use, representation cautions, access level, steward, and return path should be explicit. If Indigenous concepts or ceremonies are used in naming, interface design, or STC seed logic, the platform needs a counter-extraction guardrail. Academic Positioning names this as deep disagreement when foundational assumptions about knowledge, reality, or method diverge (`/workspace/llms/docs/academic-positioning.md:7-12`) and positions the portfolio as protecting relational/ceremonial/structural-tension paradigms from problem-solving bias (`academic-positioning.md:58-65`).

Named implication: **Relational transcript provenance**. A transcript should carry more than `source_url` and `created_at`. It should carry relation, permission, representation limits, transformation history, and closure obligations.

Named implication: **Delayed conversion**. A transcript can be preserved and scaffolded without immediately becoming a GitHub issue. Indigenous Research Paradigm's delayed-resolution protocol says genuine current reality assessment is ceremonially required (`indigenous-research-paradigm.md:77-81`).

Named implication: **Two-eyed validation**. Miadi should validate transcript-derived artifacts with both engineering metrics and relational checks. The Medicine Wheel docs explicitly allow algorithmic efficiency and Indigenous governance to coexist in the same technical space (`medicine-wheel-research.md:41-50`).

## Human-interface implications for Miadi platform

Already specified: Miadi-Agent is intended to let the platform hold an actual discussion with the agent in its own space, making the agent a living participant rather than a dead folder (`SPEC.md:143-149`). The capability baseline includes interactive operator conversation, human-in-the-loop refinement, service integration, logs, traces, and inspectable artifacts (`SPEC.md:99-112`).

Already specified: The runtime brief says Miadi owns user-facing routing, service integration, issue/spec traceability, orchestration entry surfaces, persistence, and surrounding product concerns, while the runtime owns bootstrap, lifecycle, continuity, provider dispatch, logging, and trace emission (`runtime-fork-session-brief-updated.md:93-105`).

Implied: The interface should not be a plain chat box with attachments. It needs at least five lanes:

1. Transcript lane: preserve raw transcript and faithful transcription.
2. Inquiry lane: show PDE decomposition, implicit intents, ambiguities, and dependency structure.
3. Annotation lane: let the human correct, reject, expand, and reposition generated questions.
4. Ceremony lane: show direction/state, consent/access, Wilson/OCAP or equivalent accountability checks, and unresolved tensions.
5. Action lane: draft issue, shape STC seed fields, dispatch runtime work, pause for human review, and return results.

QMD evidence strengthens this. The `human interface` query surfaced `miadi-md/miadi-code/pde/structural-thinking-interactive-protocol-rispec.md`, where the observed value was not the AI's answers but the structured questions that the human could annotate. Its proposed round trip is: AI generates questions, human annotates in-place, the system reads annotations, extracts learning, and repeats or advances. That is a direct interface model for transcript-driven Miadi.

Named interface question: **Where does ambiguity live on screen?** If ambiguity is hidden inside model memory, the platform will drift toward extraction. If ambiguity is visible as an editable artifact, the user can steer the ceremony.

Named interface question: **What is the minimum viable ceremony UI?** A pragmatic first version could be transcript viewer + PDE scaffold + annotation editor + issue/STC seed preview + return log. It should not require building the whole Medicine Wheel dashboard before testing the flow.

## Transcript/PDE/issue/STC ceremony implications

Already specified: Miadi-Agent's parity baseline already includes prompt decomposition, workspace-aware execution, chart-driven planning, conversation, delegation, logs/traces, and service integration (`SPEC.md:80-112`). The runtime brief explicitly asks for a transcript/artifact contract and stable artifact layout across providers (`runtime-fork-session-brief-updated.md:68-74`, `runtime-fork-session-brief-updated.md:114-120`).

QMD surfaced a candidate ceremony pipeline:

1. Intake: raw voice, text, screenshots, conversation excerpts enter without filtering.
2. Transcription: sensory material becomes faithful text before interpretation.
3. PDE decomposition: explicit and implicit intents, dependencies, ambiguities, and directions are extracted.
4. Polyphonic/human review: annotations correct and enrich the scaffold.
5. Sense-making: classify each item as reflection, task, issue candidate, spec candidate, or open question.
6. Placement: route to memory, `.pde/`, `rispecs/`, GitHub issue, or relational anchor.
7. Execution: dispatch only mature items; create STC from mature PDE decompositions; draft structurally framed issues.
8. Return: feed results back into memory, ecology, and long-term continuity.

The QMD `PDE transcript` and `transcript STC` searches made this more concrete. They surfaced `llms-txt/llms-ceremony-pipeline.md`, where the pipeline is named as "Raw Experience to Living Specification"; `miadi-md/skills/rise-pde-session-multi-agents/references/ceremonial-technology.md`, where PDE is "intention exploration as EAST practice"; and `miadi-md/github-hooks/migration.md`, where PDE is the first act of every agent chain and STC creation from PDE replaces manual STC creation.

Candidate first-pass STC seed fields:

- `source_transcript_id`
- `source_excerpt_refs`
- `transcription_status`
- `human_steward`
- `consent_or_access_level`
- `representation_cautions`
- `explicit_intents`
- `implicit_intents`
- `ambiguities_held`
- `current_reality`
- `desired_outcome`
- `structural_tension`
- `issue_candidate_title`
- `issue_body_draft`
- `action_steps`
- `open_questions`
- `ceremony_direction`
- `runtime_dispatch_eligible`
- `return_path`

Candidate reusable ceremony template:

```text
Preserve transcript -> scaffold inquiry -> annotate/correct -> classify placement
-> draft issue candidate -> shape STC seed -> decide execution/pause
-> return learning into QMD/memory/spec trace.
```

## Open contradictions or epistemic risks

**Risk 1: Replaceable runtime vs. relational continuity.** The miadi-agent spec wants a replaceable runtime boundary (`SPEC.md:55-65`, `SPEC.md:157-161`). Relational accountability wants continuity of obligation beyond deliverables (`relational-science.md:11-15`). The runtime can be replaceable, but the transcript/provenance/ceremony ledger cannot be treated as disposable runtime internals.

**Risk 2: Provider parity vs. ceremony fidelity.** The brief wants parity across `claude-code`, `gemini`, `copilot`, `ava-pi-coding-agent`, and future providers (`runtime-fork-session-brief-updated.md:68-74`). If parity only normalizes lifecycle states, it may erase the ceremony-specific capacities: annotation round trip, delayed resolution, consent gating, and return.

**Risk 3: Transcript preservation vs. extraction.** Saving every transcript is not automatically relational. Without consent, access, and representation limits, preservation becomes accumulation. Without faithful raw preservation, summarization becomes epistemic loss.

**Risk 4: Issue drafting pressure.** GitHub issues are powerful because Miadi already has STC bot and issue/spec traceability surfaces. They are risky because issue shape can prematurely collapse reflections into action. The ceremony needs a "held question" outcome, not just task/issue outcomes.

**Risk 5: Human annotation as UI feature vs. human annotation as epistemic authority.** The structural-thinking QMD result shows human corrections can identify malformed questions, positional errors, and semantic extraction risks. Treating those annotations as optional comments would miss their role as first-class knowledge correction.

**Risk 6: Academic flattening.** Academic Positioning warns that some disagreements are paradigmatic, not merely empirical (`academic-positioning.md:7-25`). Miadi should not frame this work as generic "AI workflow UX" without naming relational methodology, ceremony, and structural tension as non-neutral epistemic commitments.

**Risk 7: Miadi service boundary vs. corpus migration signals.** The live spec treats Miadi-Agent as a runtime inside the Miadi service boundary. QMD migration material also discusses intelligence migrating toward OpenClaw hooks. This is not necessarily a conflict, but the ceremony contract should be portable across Miadi and OpenClaw rather than trapped in one app shell.

## Candidate research or spec questions to raise next

**RQ1: Transcript Ontology.** What object type is a transcript in Miadi: artifact, relation, memory, evidence, issue seed, PDE input, or ceremony record?

**RQ2: Transcript Governance.** What consent/access/provenance fields are required before a transcript can be decomposed, indexed, summarized, or converted into issue/STC form?

**RQ3: Placement Rule.** When does transcript material belong in memory, `.pde/`, `rispecs/`, GitHub issues, STC charts, QMD, or a relational anchor?

**RQ4: Annotation Round Trip.** What markup or UI affordance lets the human reject, correct, expand, or reposition AI-generated inquiry questions?

**RQ5: Issue/STC Seed Schema.** What minimum fields let a transcript-derived issue preserve current reality, desired outcome, ambiguity, evidence, relation, and action steps?

**RQ6: Runtime Artifact Contract.** What must every provider return so Miadi can preserve transcript, PDE, issue draft, STC seed, logs, continuations, and unresolved tensions in a stable layout?

**RQ7: Human Review Gates.** Which transitions require explicit human confirmation: transcription accepted, PDE accepted, issue candidate accepted, STC seed accepted, runtime dispatch accepted, closure accepted?

**RQ8: Relational Validation.** How should Wilson alignment, OCAP-like flags, consent, or representation cautions be computed or manually reviewed for non-Indigenous and Indigenous transcript sources?

**RQ9: QMD Memory Contract.** What gets indexed, at what granularity, with what privacy/access tags, and how does QMD avoid becoming an extraction archive?

**RQ10: Ceremony UI.** What first-screen Miadi interface can make transcript, inquiry scaffold, annotations, STC seed, and runtime state visible without overbuilding?

**RQ11: Provider Parity Definition.** Does a provider count as compatible only if it can execute tasks, or must it support pause/continue, artifact return, annotation review, and ceremony metadata?

**RQ12: Academic Counter-Position.** What paper or position note should make explicit that this is not generic agent UX, but a relational/ceremonial/structural-tension method for runtime evolution?
