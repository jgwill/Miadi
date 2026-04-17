# Prompt Decomposition

> Engine: **claude**

## Four Directions

### 🌅 EAST — Vision

- Vision: a Personal Assistant platform (OpenClaw-based) that a developer converses with, backed by miadi-server intelligence [87%]
- Vision: miadi-pi-mono package as the portable bridge — installs anywhere, knows how to speak to MIADI_API_URL with STC hooks fully wired [78%] _(implicit)_
- Vision: /workspace/repos always-fresh via webhook-triggered auto-pull, forming a live QMD-queryable environment [85%]
- Vision: state-machine-aware app creation (smcraft pattern) as a core Miadi capability [80%] _(implicit)_

### 🔥 SOUTH — Analysis

- Analysis: mia-code evolved independently — no server coupling, terminal-first. miadi-code evolved as API/portal client. These are NOT the same thing and must not be conflated [97%]
- Analysis: What did the miadi-server actually receive and process? Inventory: github webhooks, internal webhooks, QMD queries, agent actions [88%]
- Analysis: forgewright rispecs as model for how QMD + rise-pde-session-multi-agents bootstraps a new project [82%] _(implicit)_
- Analysis: OpenClaw infrastructure review — channels, extension points, pi-mono coupling, webhook ingestion capability [85%]

### 🌊 WEST — Validation

- Validation: which experiments in miadi-server actually worked? (auto-pull webhook is confirmed good) [88%]
- Validation: does OpenClaw actually satisfy the PA vision, or is it a forced fit? [80%]
- Validation: are newsessionuuid / stc / stcissue / stcgoal / stcmastery hooks implementable cleanly in pi-mono extension model? [75%] _(implicit)_
- Validation: review two active sessions for overlap, contradiction, or duplicated effort [75%] _(implicit)_

### ❄️ NORTH — Action

- Action: review all repos in Harness Architecture Discovery list — annotate each (keep / retire / migrate) [92%]
- Action: write the mia-code vs miadi-code distinction as a clear reference document [90%]
- Action: create rispecs for miadi-pi-mono package with hook surface area defined [78%] _(implicit)_
- Action: update CLAUDE.md with current repo landscape reflecting today's clarity [85%]

## Original Prompt

> Ok, this is my file, Guillaume to help organize all that and stir both the 2 sessions that are in here working....
> 
> 
> # 1. 
> 
> I had a vision that I must focus on what I want to keep in the future from the actual `/src/Miadi`
> 
> 
> # 2. 
> 
> * I have observed that 'miadi-code' is confused by my input of what will happen into the `/a/src/mia-code/` versus `/a/src/Miadi/miadi-code`.  Bot evolved separatly, mia-code was designed not to be related to a server/api when miadi-code was meant to be working with the various endpoints that the app/api etc + pages are working on (so that human (and even AI Entity that act as AGent within Chrome-Browser) could access various pages and interact with a web portal). Therefore, the perceived bridge that already exists IS NOT what we would use.  A very deep analysis would have to occur to see what the server-miadi receives (like github webhook, various internal webhook that we designed to make the miadi-server having some form of intelligence and be capable to work on some coding action within the server space.  I NEVER REACHED WHAT I WANTED THERE but I got few experimentations that tells me I want that. ex. when we push code to a repo that has the miadi-webhook, the /workspace/repos/<owner>/<repo> pull its changes automatically and clone it when we install the webhook making the local space always up to date with all project/repo ; not that this is perfect but that sets up an interesting environment to work with QMD (indexing all CLAUDE.md, ./rispecs/ (RISE Framework) etc so we can effectively have fresh data in this place.)
> * * What the example of what happen  with webhook does is it makes a great setup for picking up in all project to create new ones. `/workspace/repos/miadisabelle/forgewright/` was an example that was designed from QMD queries from an agent.  As first step, `/workspace/repos/miadisabelle/forgewright/rispecs` was created then we delegated to an implementation agent probably with the `skills/rise-pde-session-multi-agents/` that spawn agents and did a good start of what could be used for the new miadi (as part of it).  It is related to `/workspace/repos/jgwill/smcraft` that in all the processing, designing state-machine as part of creating apps seems what we need to be capable todo.
> 
> # 3. mia-openclaw
> 
> * When I started using OpenClaw original, I said to myself that what is in here could really be a "Personal Assistant" that you want to have conversation with for developping.  Therefore, is openclaw as it is the good platform to extend and receive all these webhooks and what was implemented into the Miadi v1, I dont know !  Does it have a very complete and maintained infrastructure that extends to channels and offers very interesting possibilities ? Yes.  Does it have a good sets of dependencies (such as 'pi-mono', so it will use its package 'coding-agent' if we want to implement code, therefore, all extensions, widgets or whatever we would do to our own pi-mono (that would be modeled on 'miadi-code' NOT 'mia-code' would have all we need to develop and have a relationship with a web portal/developer place.).  Working on terminal would also have a connection with the actual platform, so you are capable to setup something like MIADI_API_URL, MIADI_API_TOKEN , My vision is that we install the 'miadi-pi-mono' package, which will have what it needs to interact like  I intended it with `/src/Miadi/.github-hooks` like 'newsessionuuid','stc','stcissue','stcgoal','stcmastery' that I never got fully what I wanted hapenning...)
> 
> 
> 
> ## CONCLUSION
> 
> * For today, for sure, all the current repos that were looked for the "Harness Architecture Discovery" are to be reviewed

## Primary Intent

**Action:** review
**Target:** all repos identified in Harness Architecture Discovery
**Urgency:** immediate
**Confidence:** 90%

## Secondary Intents

1. **clarify** — what to keep from /src/Miadi for future platform _(explicit)_
2. **analyze** — distinction between mia-code (/a/src/mia-code) and miadi-code (/a/src/Miadi/miadi-code) _(explicit)_
3. **document** — miadi-server webhook architecture — what it receives, what was experimented, what is desired _(explicit)_
   - depends on: analyze mia-code vs miadi-code distinction
4. **evaluate** — OpenClaw as Personal Assistant / PA platform for extending Miadi v1 capabilities _(explicit)_
   - depends on: document miadi-server webhook architecture
5. **spec** — miadi-pi-mono package — what it must expose to interact with .github-hooks (newsessionuuid, stc, stcissue, stcgoal, stcmastery) _(implicit)_
   - depends on: evaluate OpenClaw as PA platform
6. **review** — forgewright (/workspace/repos/miadisabelle/forgewright) and smcraft (/workspace/repos/jgwill/smcraft) as candidate patterns for new Miadi _(implicit)_
   - depends on: clarify what to keep from /src/Miadi
7. **coordinate** — two active sessions operating in this space — align their outputs _(implicit)_
   - depends on: review repos identified in Harness Architecture Discovery
8. **define** — QMD indexing role — CLAUDE.md + rispecs as fresh-data source for agent queries across /workspace/repos _(implicit)_
   - depends on: document miadi-server webhook architecture

## Context Requirements

### Files Needed
- /a/src/Miadi-18/CLAUDE.md
- /a/src/Miadi/miadi-code/
- /a/src/mia-code/
- /a/src/Miadi/.github-hooks/
- /workspace/repos/miadisabelle/forgewright/rispecs/
- /workspace/repos/jgwill/smcraft/
- skills/rise-pde-session-multi-agents/

### Tools Required
- mcp-pde
- Glob
- Read
- Grep
- Agent (Explore)

### Assumptions
- Two Claude Code sessions are currently active in this repo space and need steering
- mia-code was designed as terminal-only, not API/portal dependent
- miadi-code was designed to interact with Miadi server endpoints and web portal
- OpenClaw has pi-mono as a dependency and coding-agent package
- The auto-pull webhook (push → /workspace/repos pull) was implemented and partially validated
- forgewright was successfully bootstrapped via QMD agent queries from rispecs
- smcraft holds state-machine patterns needed for future app creation workflow
- The 'Harness Architecture Discovery' session identified a set of repos (not yet listed explicitly)

## Expected Outputs

### Artifacts
- miadi-pi-mono package concept spec (rispecs or .pde)
- mia-code vs miadi-code distinction document

### Updates
- /a/src/Miadi-18/CLAUDE.md — update with current repo landscape and what is kept vs retired
- Harness Architecture Discovery repo list — annotated with keep/retire/migrate decision

### Communications
- GitHub issue: define miadi-pi-mono package scope and hooks parity
- GitHub issue: OpenClaw evaluation as Miadi PA platform

## Action Stack

- [ ] Review and list all repos identified in Harness Architecture Discovery session
- [ ] Analyze mia-code (/a/src/mia-code) vs miadi-code (/a/src/Miadi/miadi-code) — read both, map their divergence clearly (depends on: Review and list all repos identified in Harness Architecture Discovery session)
- [ ] Inventory miadi-server webhook processing — what was implemented, what worked, what desired state was never reached (depends on: Analyze mia-code vs miadi-code)
- [ ] Review forgewright rispecs as bootstrap pattern model (depends on: Review and list all repos identified in Harness Architecture Discovery session)
- [ ] Review smcraft for state-machine app creation patterns relevant to new Miadi (depends on: Review and list all repos identified in Harness Architecture Discovery session)
- [ ] Evaluate OpenClaw as PA platform — channels, extensions, pi-mono, webhook ingestion (depends on: Inventory miadi-server webhook processing)
- [ ] Define what to keep from /src/Miadi — annotate repo list with keep/retire/migrate decisions (depends on: Analyze mia-code vs miadi-code, Inventory miadi-server webhook processing)
- [ ] Write mia-code vs miadi-code distinction document for future agents (depends on: Analyze mia-code vs miadi-code)
- [ ] Validate OpenClaw fit — does it actually satisfy the PA vision or is it forced? (depends on: Evaluate OpenClaw as PA platform)
- [ ] Spec miadi-pi-mono: hooks surface (newsessionuuid, stc, stcissue, stcgoal, stcmastery), MIADI_API_URL contract (depends on: Validate OpenClaw fit)
- [ ] Coordinate two active sessions — align outputs, remove duplication, assign distinct focus areas (depends on: Define what to keep from /src/Miadi)
- [ ] Update CLAUDE.md with current repo landscape and decisions made today (depends on: Define what to keep from /src/Miadi)

## Ambiguity Flags

- **"2 sessions that are in here working"**
  - Suggestion: Identify the two active Claude Code sessions by their session IDs or working directories so coordination is precise
- **"Harness Architecture Discovery — which repos were identified?"**
  - Suggestion: Provide or locate the output document from that session listing the repos under review
- **"I NEVER REACHED WHAT I WANTED THERE — desired end state for miadi-server intelligence is described but not formally specified"**
  - Suggestion: Write a crisp desired-state statement: 'miadi-server can X when Y happens' before the analysis begins
- **"mia-openclaw original — which fork or version is the baseline?"**
  - Suggestion: Confirm repo path or URL for the OpenClaw instance being evaluated
- **"review scope for today — deep architectural analysis or surface-level inventory?"**
  - Suggestion: Clarify: is today's output a decision list (fast) or a full technical analysis (slow)?
