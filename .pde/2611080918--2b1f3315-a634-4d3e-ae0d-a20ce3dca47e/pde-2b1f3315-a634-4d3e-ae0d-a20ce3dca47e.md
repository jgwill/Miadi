# Prompt Decomposition

> Engine: **claude** (opus)

## Four Directions

### 🌅 EAST — Vision

- All factory Anthropic calls that matter record traces at the service level through the Langfuse gateway [93%]
- Story Studio chats can be saved, named and reloaded, so a conversation about a story keeps its history [72%] _(implicit)_
- A saved chat's session identifier matches its Langfuse session, so a chat opens directly on its trace [65%] _(implicit)_
- Ava chat is on the latest model and traced, ready for later use [80%]
- Role-based users can supply their own Langfuse user ID in a later phase [85%]

### 🔥 SOUTH — Analysis

- Read how each accepted call site builds its client, streams and traces [90%] _(implicit)_
- Examine the hand-written trace and prompt version link in the desk agents' turn [90%]
- Find what the build lattice context does and how it calls a model [65%] _(implicit)_
- Determine whether lib/agent-executor.ts has any live caller [80%] _(implicit)_
- Determine how Story Studio holds chat context and history today [75%] _(implicit)_

### 🌊 WEST — Validation

- Direct-call behaviour stays unchanged when LANGFUSE_GATEWAY_KEY is unset [90%]
- Desk agents' turn functionality and its prompt version link survive the migration [88%]
- Traces from routed calls appear in the Engineering project under the service key [85%] _(implicit)_
- Excluded routes remain untouched in the diff [90%]

### ❄️ NORTH — Action

- Create the shared gateway helper with direct-call fallback [93%]
- Migrate Story Studio agents, the desk call sites and Ava chat to the helper [90%]
- Add tracing to the build lattice context [62%] _(implicit)_
- Upgrade Ava chat to the latest model [80%]
- Open the first PR [75%] _(implicit)_

## Original Prompt

> Context: Guillaume and a Claude Code session explored the Langfuse AI Gateway. An organization service key is set as LANGFUSE_GATEWAY_KEY, the gateway host as LANGFUSE_GATEWAY_HOST, recording to the Engineering project under Usage capture. The session proposed a first PR routing the factory's direct Anthropic SDK calls through the gateway, behind a shared helper that falls back to direct calls when the key is unset. Call sites listed to him: Story Studio agents (app/ncp/lib/agent-turn.ts), desk translate, desk page transcription, desk revise proposal, desk agents' turn (app/ncp/desk/lib/turn.ts, hand-written trace linked to a prompt version), Ava chat (app/api/ava/chat/route.ts), lib/agent-executor.ts, plus older OpenAI routes (app/api/ai, app/api/openai), Gemini, the review service and Groq transcription.
> 
> Guillaume's message, voice-transcribed, kept verbatim:
> 
> Agent executor. I think this is an early prototype. Either we severely upgrade it or deprecate it if there's no use.
> 
> For the build lattice context, I'm looking at your message. I remember something about building that. I guess it would be probably useful to have some tracing if I use it, because when I look at what you're talking about, what it might do, it sounds interesting.
> 
> 
> The Story Studio agents, yes, it ensures about a story. That's definitely something we want to have a trace. And I suspect that when we trace, and there's probably a context, a chat history, when we chat inside of the studio, and we would want trace about that. And given that, I would maybe take the opportunity to plan at least or envision upgrading that aspect so that we can keep the chat history. So basically, we would load up. We would be capable of saving our chat, give them name. They would have a session identifier that would optimally match, if we can, the one that is in LangFuse, so that when we talk about a story, we are capable of keeping our history. And obviously, we would migrate the code or do whatever is necessary for using this gateway.
> 
> Interesting. The gate, the translate, the desk translate text, yes. And also the desk transcribe a photograph page. Indeed, I didn't know that we had that. As well as the desk revise a proposal also. And the desk agent turn. I don't know about that one. There seems to be a handwritten link to its prompt version. So look in that one, and as long as we don't break functionality. The next one is the Ava chat. Obviously, we do not use Ava chat a lot, but it could be upgraded to the latest model, and we would trace, obviously, would be interesting to be capable of chatting with her and use that feature later on.
> 
> You obviously found the other provider's route, which is something very old. It's really been a while since we actually used that. And this workflow engine route that you're talking about just after that, I never really used it. It's even probably either we replace it fully or we deprecate it or we remove it. But I think for now we would not touch it, except if you see that there could be something relevant to add anything in the OpenAI credential, but I wouldn't force it.
> 
> There is another one about Gemini that obviously we won't touch. As well as we won't touch the review service and other thing about transcribing.
> 
> I'm going over the rest of what you say you would put first in the PR. So far, everything makes sense. You know, it was pretty awesome to click your trace in the terminal and be directly opening at the right place. It was just amazing. I'm not planning to leave the organization in LangFuse, but if it's best to actually create a key that is a service key, I could do it right away. But is it the moment where we can think about enabling some user that has a specific role inside of the systems to be able to supply their own LangFuse user ID if they want to trace? But nah, that could be that would be in subsequent phases, but definitely there would be tracing at the service level of the factory, so feels like I'm going to generate a service key right away. It's done. I replaced the variable, so it would be a service one. So I think you have something to start the work, my friend.
> 

## Primary Intent

**Action:** route
**Target:** the factory's direct Anthropic SDK calls through the Langfuse AI Gateway, behind a shared helper that falls back to direct calls when LANGFUSE_GATEWAY_KEY is unset
**Urgency:** immediate
**Confidence:** 93%

## Secondary Intents

1. **trace** — Story Studio agents (app/ncp/lib/agent-turn.ts), including the studio chat context and history _(explicit)_
   - depends on: shared gateway helper
2. **envision** — Story Studio chat history upgrade: save chats, name them, reload them, and keep history per story _(implicit)_
   - depends on: understanding how Story Studio holds chat context today
3. **match** — the saved chat session identifier to the Langfuse session identifier, if feasible _(implicit)_
   - depends on: Story Studio chat history design and gateway tracing
4. **route** — desk translate, desk page transcription and desk revise proposal through the gateway _(explicit)_
   - depends on: shared gateway helper
5. **inspect** — the desk agents' turn (app/ncp/desk/lib/turn.ts) and its hand-written trace linked to a prompt version _(explicit)_
6. **route** — the desk agents' turn through the gateway without breaking functionality _(explicit)_
   - depends on: inspection of app/ncp/desk/lib/turn.ts and shared gateway helper
7. **route and upgrade** — Ava chat (app/api/ava/chat/route.ts) to the gateway with tracing and the latest model _(explicit)_
   - depends on: shared gateway helper
8. **add tracing** — the build lattice context _(implicit)_
   - depends on: locating the build lattice context code and shared gateway helper
9. **decide** — whether to severely upgrade or deprecate lib/agent-executor.ts, based on whether it has any use _(explicit)_
   - depends on: survey of lib/agent-executor.ts callers
10. **exclude** — older OpenAI routes (app/api/ai, app/api/openai), the workflow engine route, Gemini, the review service and Groq transcription from this work _(explicit)_
11. **consider** — an OpenAI credential addition to the gateway only if something relevant appears, without forcing it _(implicit)_
   - depends on: reading the older OpenAI routes only as far as needed to judge relevance
12. **defer** — letting users with a specific role supply their own Langfuse user ID for tracing, to subsequent phases _(explicit)_
13. **verify** — that the service key now in LANGFUSE_GATEWAY_KEY records factory traces at the service level _(implicit)_
   - depends on: at least one call site routed through the gateway
14. **open** — the first PR for the gateway routing _(implicit)_
   - depends on: routed call sites verified

## Context Requirements

### Files Needed
- app/ncp/lib/agent-turn.ts
- app/ncp/desk/lib/turn.ts
- app/api/ava/chat/route.ts
- lib/agent-executor.ts
- desk translate, desk page transcription and desk revise proposal route files (paths not given)
- build lattice context code (path not given)
- Story Studio chat context and history code (path not given)
- node_modules/next/dist/docs/ guide for any changed route

### Tools Required
- Anthropic SDK
- Langfuse AI Gateway (LANGFUSE_GATEWAY_KEY, LANGFUSE_GATEWAY_HOST)
- Langfuse trace inspection on the Engineering project
- git
- gh
- pnpm test runner

### Assumptions
- LANGFUSE_GATEWAY_KEY now holds an organization service key rather than a personal key
- LANGFUSE_GATEWAY_HOST is set and reachable
- Gateway calls record to the Engineering project under Usage capture
- The listed call sites are the full set of direct Anthropic SDK calls in the factory
- lib/agent-executor.ts is an early prototype that may have no use
- Story Studio has a chat context and history that can be traced
- A saved chat identifier can match the Langfuse session identifier
- The desk agents' turn can move to the gateway while keeping its link to a prompt version
- The older provider routes and the workflow engine route are effectively unused
- Guillaume will stay in the current Langfuse organization

## Expected Outputs

### Artifacts
- shared gateway helper module (path to be chosen)
- Story Studio chat history vision document (location to be chosen)

### Updates
- app/ncp/lib/agent-turn.ts
- app/ncp/desk/lib/turn.ts
- app/api/ava/chat/route.ts
- desk translate route
- desk page transcription route
- desk revise proposal route
- build lattice context model call

### Communications
- GitHub issue on jgwill/Miadi for commit traceability, if none exists for this branch
- First PR from feature/llm-gateway-factory-calls
- Recommendation to upgrade or deprecate lib/agent-executor.ts

## Action Stack

- [ ] Fix the first PR scope from the accepted and excluded call sites
- [ ] Read each accepted Anthropic call site, including the build lattice context, and record its client setup, streaming and tracing (depends on: Fix the first PR scope from the accepted and excluded call sites)
- [ ] Inspect the hand-written trace and prompt version link in app/ncp/desk/lib/turn.ts (depends on: Read each accepted Anthropic call site, including the build lattice context, and record its client setup, streaming and tracing)
- [ ] Determine whether lib/agent-executor.ts has any live caller (depends on: Fix the first PR scope from the accepted and excluded call sites)
- [ ] Determine how Story Studio holds chat context and history today (depends on: Read each accepted Anthropic call site, including the build lattice context, and record its client setup, streaming and tracing)
- [ ] Create the shared gateway helper with direct-call fallback when LANGFUSE_GATEWAY_KEY is unset (depends on: Inspect the hand-written trace and prompt version link in app/ncp/desk/lib/turn.ts)
- [ ] Route Story Studio agents through the shared helper (depends on: Create the shared gateway helper with direct-call fallback when LANGFUSE_GATEWAY_KEY is unset)
- [ ] Route desk translate, desk page transcription and desk revise proposal through the shared helper (depends on: Route Story Studio agents through the shared helper)
- [ ] Route the desk agents' turn through the shared helper and keep its prompt version link (depends on: Route desk translate, desk page transcription and desk revise proposal through the shared helper)
- [ ] Route Ava chat through the shared helper and upgrade it to the latest model (depends on: Route the desk agents' turn through the shared helper and keep its prompt version link)
- [ ] Route the build lattice context through the shared helper (depends on: Route Ava chat through the shared helper and upgrade it to the latest model)
- [ ] Verify direct-call behaviour is unchanged with LANGFUSE_GATEWAY_KEY unset (depends on: Route the build lattice context through the shared helper)
- [ ] Verify gateway calls record to the Engineering project with the service key (depends on: Verify direct-call behaviour is unchanged with LANGFUSE_GATEWAY_KEY unset)
- [ ] Verify the desk agents' turn keeps its prompt version link and records no duplicate trace (depends on: Verify gateway calls record to the Engineering project with the service key)
- [ ] Write the Story Studio chat history vision covering saved, named, reloadable chats with Langfuse-matched session identifiers (depends on: Determine how Story Studio holds chat context and history today)
- [ ] Record a recommendation to upgrade or deprecate lib/agent-executor.ts (depends on: Determine whether lib/agent-executor.ts has any live caller)
- [ ] Record per-role user-supplied Langfuse user IDs as a later phase
- [ ] Open the first PR for the gateway routing (depends on: Verify the desk agents' turn keeps its prompt version link and records no duplicate trace)

## Ambiguity Flags

- **"Agent executor: 'Either we severely upgrade it or deprecate it if there's no use'"**
  - Suggestion: Check for live callers. Keep it out of the first PR and record a recommendation: deprecate if no caller exists.
- **"'I would maybe take the opportunity to plan at least or envision upgrading' the Story Studio chat history"**
  - Suggestion: Treat this as a written vision in this work, and build chat persistence in a later PR.
- **"Storage for saved and named Story Studio chats is unspecified"**
  - Suggestion: Survey the existing Story Studio persistence and propose the store in the vision document.
- **"'a session identifier that would optimally match, if we can, the one that is in LangFuse'"**
  - Suggestion: Have the factory generate the chat session identifier and pass it to Langfuse as the session ID, after confirming the gateway accepts one.
- **"'the build lattice context' was named without a path, and tracing is conditioned on 'if I use it'"**
  - Suggestion: Locate the code from the earlier session's list. Include it if it is a direct Anthropic call, otherwise record it for a later PR.
- **"'this workflow engine route' has no path in the listed call sites"**
  - Suggestion: Identify it only to confirm it stays out of the diff.
- **"'except if you see that there could be something relevant to add anything in the OpenAI credential, but I wouldn't force it'"**
  - Suggestion: Add no OpenAI credential in the first PR unless an accepted call site needs one.
- **"'as long as we don't break functionality' on the desk agents' turn does not say how the hand-written trace coexists with gateway capture"**
  - Suggestion: Keep the prompt version link and confirm one call produces one trace. If the two cannot coexist, leave this call site direct and report why.
- **"'upgraded to the latest model' for Ava chat names no model"**
  - Suggestion: Use the latest Claude model available through the gateway and confirm its behaviour with the existing Ava chat parameters.
- **"The helper's fallback covers an unset key only, and gateway failure at runtime is unspecified"**
  - Suggestion: Decide whether a gateway error fails the call or falls back to direct, and state the choice in the PR.
- **"'we won't touch the review service and other thing about transcribing' does not name the transcribing item"**
  - Suggestion: Read it as Groq transcription from the listed call sites, which keeps desk page transcription in scope because Guillaume accepted it separately.
- **"Voice transcription artifacts: 'it ensures about a story' and 'The gate, the translate'"**
  - Suggestion: Read them as 'it is about a story' and 'desk translate'.
