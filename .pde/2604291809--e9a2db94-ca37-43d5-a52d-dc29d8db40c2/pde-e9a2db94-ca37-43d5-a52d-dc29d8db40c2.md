# Prompt Decomposition

> Engine: **copilot** (gpt-5.4-mini)

## Four Directions

### 🌅 EAST — Vision

- Define the desired improvement-review outcome for the application session [92%]
- Align the orchestration prep with the referenced issues and prior PDE context [90%]

### 🔥 SOUTH — Analysis

- Study repository context and investigate improvement areas across the application [96%]
- Inspect plugin directories for reusable orchestration patterns [89%]

### 🌊 WEST — Validation

- Return a complete structured recommendation list [95%]
- Validate the launch prep against the referenced PDE and issues [88%]

### ❄️ NORTH — Action

- Prepare the interactive Copilot launch scripts and supporting docs [98%]
- Start subagents to perform the deep dive [94%]

## Original Prompt

> we are about to start a sessiontodo the work, your first job is to take on subagents to study the
>   context and prepare the session that will do the job by preparing the required launch scripts for the
>   copilot session that will do the job using the model 'gpt-5.4'
> 
>   Here is what I am thinking to launch :
> 
>   <input>Do a deep dive to identify area of improovements the work on in the application, do a complete review and come back to me with a structured list of recommendations that you find.
> 
> Potential plugins todo the job: 
> * /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/* 
> * /workspace/repos/jgwill/miadi-orchestration-kit/*
> 
> Context:
> * jgwill/Miadi#239 jgwill/Miadi#240 jgwill/Miadi#241
> * PDE into '/src/Miadi/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120'
> 
> </input>
> 
> Into ./.pde/2604291809--90706a5d-d54c-41b2-8de2-a8bb6d976c33--orchestration-prep/ you will prepare the script to launch the copilot session interactively with additional recommended documentation

## Primary Intent

**Action:** prepare
**Target:** Copilot session orchestration launch scripts and supporting documentation in ./.pde/2604291809--90706a5d-d54c-41b2-8de2-a8bb6d976c33--orchestration-prep/
**Urgency:** session
**Confidence:** 97%

## Secondary Intents

1. **launch** — subagents to study repository context and identify improvement areas _(explicit)_
   - depends on: prepare orchestration launch scripts and session context first
2. **analyze** — the application for a complete review of areas of improvement _(explicit)_
   - depends on: subagents gather context and relevant source/docs
3. **produce** — a structured list of recommendations _(explicit)_
   - depends on: analysis of the application is complete
4. **use** — model gpt-5.4 for the launched Copilot session _(explicit)_
   - depends on: launch script preparation
5. **inspect** — potential plugins under /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/* and /workspace/repos/jgwill/miadi-orchestration-kit/* _(explicit)_
   - depends on: context gathering for orchestration prep
6. **reference** — GitHub issues jgwill/Miadi#239, #240, and #241 plus the PDE at /src/Miadi/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120 _(explicit)_
   - depends on: context gathering for the session
7. **prepare** — additional recommended documentation for the interactive session _(implicit)_
   - depends on: launch script and context analysis

## Context Requirements

### Files Needed
- CLAUDE.md
- README.md
- ROADMAP.md
- .pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120
- stories/multiverse_3act_2512012121/episodes/.github/copilot-instructions.md
- /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/*
- /workspace/repos/jgwill/miadi-orchestration-kit/*

### Tools Required
- bash
- task
- view
- rg
- glob

### Assumptions
- A new orchestration-prep folder should be created under ./.pde/
- The launched Copilot session should be interactive
- The session should use the gpt-5.4 model
- Subagents are expected to do the investigative work before the main session runs
- The user wants a deep review of the application focused on improvements

## Expected Outputs

### Artifacts
- .pde/2604291809--90706a5d-d54c-41b2-8de2-a8bb6d976c33--orchestration-prep/launch-script.sh
- .pde/2604291809--90706a5d-d54c-41b2-8de2-a8bb6d976c33--orchestration-prep/session-notes.md
- .pde/2604291809--90706a5d-d54c-41b2-8de2-a8bb6d976c33--orchestration-prep/context-pack.md

### Updates
- session orchestration prep documentation
- launch scripts for the Copilot session
- recommended-docs list for the session

### Communications
- structured recommendation report
- session launch instructions
- context handoff notes

## Action Stack

- [ ] Establish the orchestration-prep session folder and launch plan
- [ ] Gather and review the referenced context, issues, PDE, and plugin sources (depends on: Establish the orchestration-prep session folder and launch plan)
- [ ] Derive the desired improvement themes and session goals (depends on: Gather and review the referenced context, issues, PDE, and plugin sources)
- [ ] Create the interactive Copilot launch script and supporting documentation (depends on: Derive the desired improvement themes and session goals)
- [ ] Check that the prep materials match the requested model, scope, and handoff needs (depends on: Create the interactive Copilot launch script and supporting documentation)

## Ambiguity Flags

- **"The exact contents of the 'additional recommended documentation' are unspecified."**
  - Suggestion: Clarify whether this should include README/ROADMAP excerpts, issue summaries, or a handoff brief.
- **"The scope of 'complete review' is broad."**
  - Suggestion: Clarify whether the review should cover architecture, UX, code quality, reliability, or all of these.
- **"It is unclear whether the orchestration prep should create only scripts or also agent prompts and notes."**
  - Suggestion: Specify whether the output should include agent instructions, prompt templates, or only executable launch scripts.
