# QMD Queries

Date: 2026-04-28

Script used: `/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh`

Default remote context reported by the script:

- `remote_host=eury`
- `mode=search`
- `collections=wikis-md,GUILLAUME-md,iaip-artefacts-md,miadi-md,llms-txt`

## Broad-First Queries

### 1. `transcript inquiry`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "transcript inquiry"
```

What surfaced:

- `qmd://iaip-artefacts-md/iaip-inquiry-ecosystem-260113-g7xddkt7qo6pt0xorslyna/content.md:3` - inquiry ecosystem material around podcasts and attached production/dialogue files.
- `qmd://iaip-artefacts-md/podcast-inquiry-ecosystem/podcast.md:24` - podcast protocol treats dialogue as relational, guided by Creative Orientation, and not as a simple transcript.
- `qmd://miadi-md/skills/rise-pde-session-multi-agents/references/ceremonial-technology.md:53` - Four Directions orchestration places data gathering, field notes, and transcripts in West/experiential practice.

Use in findings:

- Grounded the placement claim that transcripts are not just attachments; they belong in experiential practice while still requiring later inquiry, planning, reflection, and return.

### 2. `ceremony technology`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "ceremony technology"
```

What surfaced:

- `qmd://iaip-artefacts-md/.../ceremonial-technology-guidelines.md:1` - repeated guideline documents defining ceremonial technology.
- `qmd://miadi-md/skills/rise-pde-session-multi-agents/references/ceremonial-technology.md:3` - ceremonial technology is framed as tools/protocols/software that serve relational accountability rather than extraction.

Use in findings:

- Grounded the claim that transcript/PDE/issue/STC handling should be designed as accountable ceremony, not just workflow automation.

### 3. `miadi agent`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "miadi agent"
```

What surfaced:

- `qmd://miadi-md/miadi-code/miadi-agent/a2a/readme.md:1` - Miadi-Agent A2A runtime specs frame A2A as a runtime boundary.
- `qmd://miadi-md/miadi-code/miadi-agent/status.md:1` - Miadi-Agent runtime status.
- `qmd://miadi-md/a2a/05-miadi-agent-runtime-extension-spec.md:1` - runtime extension pointer.
- `qmd://miadi-md/miadi-code/miadi-agent/spec.md:1` - indexed copy of the Miadi-Agent Runtime RISE Specification.

Use in findings:

- Confirmed that the QMD corpus mirrors the live miadi-agent boundary framing and A2A continuation concern.

## Narrower Follow-Ups

### 4. `PDE STC`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "PDE STC"
```

What surfaced:

- `qmd://miadi-md/miadi-code/status.md:13` - Miadi-Code feature parity status lists STC workspace commands, dashboard, and multiline input as complete.
- `qmd://miadi-md/milestone-chart-routing-rispec.md:40` - milestone-aware chart routing connects PDE metadata, Redis, GitHub hooks, and STC chart routing.
- `qmd://miadi-md/github-hooks/migration.md:76` - GitHub hooks migration says STC creation from PDE replaces manual STC creation.
- `qmd://miadi-md/miadi-code/spec.md:21` - Miadi-Code spec lists PDE and Structural Tension Charting as core surfaces.

Use in findings:

- Grounded the claim that transcript-derived PDEs can mature into STC seeds and issue/chart routing rather than being separate content artifacts.

### 5. `preserve transcript`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "preserve transcript"
```

What surfaced:

- `qmd://iaip-artefacts-md/rch-app-2602169733-transcript-72b4b6ef92704ee6be6b18bff2dda1d4/perplexity-output.md:17` - concern that no single agent's per-message salience mechanism can reliably preserve important lines; need multi-level coordination and a coordinating agent.
- `qmd://iaip-artefacts-md/.../follow-up-agentflowv2-001.md:47` - ceremonial rhythm preserves important lines through repetition/deepening; coordinating agent's job is vision alignment.
- `qmd://miadi-md/archived-phase7-status-2025-10-25.md:40` - mentions ceremony transcript processing.
- `qmd://miadi-md/edgehub-ava/agent-system/02-agent-modes-spec.md:360` - collaborative note-taking and transcription mode.

Use in findings:

- Grounded the salience-loss and continuity risks, especially the need for transcript preservation plus coordinating inquiry rather than one-session chat memory.

### 6. `session management`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "session management"
```

What surfaced:

- `qmd://miadi-md/skills/mcp/02-session-management-spec.md:1` - a RISE skill spec for session management.
- `qmd://iaip-artefacts-md/jg251227-inquiries-sessions-session-management-ea-dm2xrcxsqcehjjjjlwtwig/story-circle-holding.md:1` - story circle and research integration documentation.
- `qmd://iaip-artefacts-md/.../251230-anemoi-inquiry-prompt.md:1` - A2A communication patterns for terminal agent session management.
- `qmd://miadi-md/miadi-code/stc/spec.md:44` - MultiChartContextManager and hierarchical STC charting.

Use in findings:

- Grounded continuity as a session/artifact/research-integration problem, not only a runtime memory setting.

### 7. `issue STC`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "issue STC"
```

What surfaced:

- `qmd://iaip-artefacts-md/deep-search-miadi-stckin-copilot-orchestration-kit-2604251232-a4b4ed72-13a4-453d-9585-1c2fbcc5533a/copilot-wave2-session.md:23` - STC hook family paths: `stcgoal`, `stcissue`, `stcmastery`.
- `qmd://iaip-artefacts-md/.../issue-proposal.md:1` - proposed child issue.
- `qmd://miadi-md/stc-bot-monitoring/status.md:15` - bot detection scans issue/PR/comment bodies for STC bot commands.
- `qmd://iaip-artefacts-md/.../wave2-implementation-report.md:5` - initial `@stckin` support as part of the same STC bot family.

Use in findings:

- Grounded the issue/STC ceremony implication: GitHub issues are already a structural surface for STC bots, so transcript-derived issue drafts need ceremony-aware seed fields.

### 8. `PDE transcript`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "PDE transcript"
```

What surfaced:

- `qmd://llms-txt/llms-ceremony-pipeline.md:9` - "The Ceremony Pipeline: From Raw Experience to Living Specification", derived from IAIP mapping and PDE-first architecture practice.
- `qmd://iaip-artefacts-md/claude.md:60` - `mcp-pde` as completeness safeguard at session start to catch implicit intents.
- `qmd://miadi-md/skills/rise-pde-session-multi-agents/references/ceremonial-technology.md:32` - `medicine-wheel-prompt-decomposition` as PDE/intention exploration.
- `qmd://iaip-artefacts-md/rch-miaco-literature-landscape-2604171131-34d76a56-c908-4caf-aa7b-1476d865dc07/...:7` - miaco pipeline: decompose -> emit inquiry -> ground locally via QMD -> enrich current reality -> advance with directional governance.

Use in findings:

- Grounded the proposed transcript-to-living-spec ceremony and the need to place transcript inquiry before execution.

### 9. `transcript STC`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "transcript STC"
```

What surfaced:

- `qmd://llms-txt/llms-ceremony-pipeline.md:31` - Phase 2 transcription: sensory data becomes text; goal is faithful representation, not interpretation.
- `qmd://iaip-artefacts-md/claude.md:12` - NCP/STC connection: narrative can generate a form of tension.
- `qmd://iaip-artefacts-md/.../system-integration.md:151` - sources/output reference transcripts from an operational system.

Use in findings:

- Grounded the distinction between preserving/transcribing and interpreting/summarizing.

### 10. `human interface`

Exact command:

```bash
/usr/local/src/mightyeagle/scripts/remote_qmd_query_eury.sh "human interface"
```

What surfaced:

- `qmd://miadi-md/miadi-code/pde/structural-thinking-interactive-protocol-rispec.md:21` - current specs do not address interactive annotation protocol where a human edits AI-generated questions in-line and the system learns.
- `qmd://iaip-artefacts-md/rispecs/ceremonial-dynamics-engine-rispecs.md:26` - common narrative log, shared ceremony interface, creative orientation enforced at engine level.
- `qmd://miadi-md/miadi-code/pde/spec.md:21` - PDE type and module structure.

Use in findings:

- Grounded the proposed Miadi UI lanes: transcript, inquiry, annotation, ceremony, and action.

## Supporting QMD Document Slices Fetched

These were fetched after the search pass to tighten interpretation. They are not additional broad-first queries, but they shaped the synthesis:

```bash
ssh -o BatchMode=yes mia@eury 'cd /home/mia/workspace/repos/miadisabelle/mia-qmd && /home/mia/.bun/bin/bun src/cli/qmd.ts get llms-txt/llms-ceremony-pipeline.md:1 -l 120'
ssh -o BatchMode=yes mia@eury 'cd /home/mia/workspace/repos/miadisabelle/mia-qmd && /home/mia/.bun/bin/bun src/cli/qmd.ts get miadi-md/skills/rise-pde-session-multi-agents/references/ceremonial-technology.md:1 -l 110'
ssh -o BatchMode=yes mia@eury 'cd /home/mia/workspace/repos/miadisabelle/mia-qmd && /home/mia/.bun/bin/bun src/cli/qmd.ts get miadi-md/miadi-code/pde/structural-thinking-interactive-protocol-rispec.md:1 -l 130'
ssh -o BatchMode=yes mia@eury 'cd /home/mia/workspace/repos/miadisabelle/mia-qmd && /home/mia/.bun/bin/bun src/cli/qmd.ts get miadi-md/miadi-code/pde/spec.md:1 -l 130'
ssh -o BatchMode=yes mia@eury 'cd /home/mia/workspace/repos/miadisabelle/mia-qmd && /home/mia/.bun/bin/bun src/cli/qmd.ts get miadi-md/milestone-chart-routing-rispec.md:1 -l 110'
ssh -o BatchMode=yes mia@eury 'cd /home/mia/workspace/repos/miadisabelle/mia-qmd && /home/mia/.bun/bin/bun src/cli/qmd.ts get miadi-md/github-hooks/migration.md:60 -l 60'
```

Most important supporting details:

- The Ceremony Pipeline asks what raw experience wants to become, receives raw input before filtering, transcribes faithfully, runs PDE, supports polyphonic review, classifies placement, executes only mature items, and returns learning into memory/ecology.
- Ceremonial Technology Development defines software ceremony as relational accountability, not extraction, and maps transcripts to West/experiential practice.
- Structural Thinking as Interactive Protocol makes human annotation a first-class correction and learning loop.
- PDE spec v2 positions PDE as intent extraction, dependency analysis, Medicine Wheel mapping, workflow generation, execution planning, persistence, structural validation, and partner-agent review.
- Milestone chart routing links PDE lineage, GitHub events, and STC chart routing.
- GitHub hooks migration frames PDE as the first act of each agent chain and STC creation from PDE as the replacement for manual STC creation.
