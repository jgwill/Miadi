# 📱 Mobile Payload — #180 Voice Routing System Design
*Generated: 2026-03-12T22:18:25.957Z*

## 🌅 Vision
- self-contained mobile document that enables productive voice routing discussion anywhere
- decision points clearly marked so mobile review drives action on return

## ⚡ Tension
User wants to leave with this payload soon — time-sensitive → create: portable mobile discussion document for #180 voice routing system design; Artifact: .pde/2603121622--74e1fcbe-dfc7-4c36-8cd3-f2854edeefe2/mobile-payload-180.md; Communication: Comment on #180 with mobile payload link

## 📍 Current Reality
- User wants to leave with this payload soon — time-sensitive
- Existing PDE decompositions (0d80e28b, 783e9cc6, 104a7bd8) are accessible
- Document should be readable on a mobile device (phone screen)
- Discussion document implies decision points need to be highlighted

## 🎯 Actions (0/8 complete)

### 🔥 1. Gather existing PDE decompositions (0d80e28b, 783e9cc6, 104a7bd8) and #180 issue body
- [ ] **SOUTH** — Pending

### ❄️ 2. Draft session registry schema section with MCP capability interface
- [ ] **NORTH** — Pending

### ❄️ 3. Draft routing engine pipeline section (4 stages with data flow)
- [ ] **NORTH** — Pending

### ❄️ 4. Draft handoff package lifecycle section (4 phases with triggers)
- [ ] **NORTH** — Pending

### ❄️ 5. Draft ingest API endpoints section (5 endpoints with method/path/payload)
- [ ] **NORTH** — Pending

### ❄️ 6. Draft PDE→routing integration section showing utterance→decomposition→routing flow
- [ ] **NORTH** — Pending

### 🌊 7. Mark decision points with ⚡ markers throughout all sections
- [ ] **WEST** — Pending

### 🌊 8. Format final document for mobile readability
- [ ] **WEST** — Pending

## ⚡ Decisions Needed

- [ ] **Existing PDE decompositions (0d80e28b, 783e9cc6, 104a7bd8) may not be in current .pde/ directory**
  - 💡 Check if these IDs exist in .pde/ or if they're in a different workspace/branch
- [ ] **Level of technical detail for mobile payload — schema pseudocode vs. prose descriptions**
  - 💡 Default to concise TypeScript interfaces + prose explanations, optimized for phone screen width
- [ ] **Whether mobile payload should include LangGraph orchestration details or defer those**
  - 💡 Include as optional/deferred section since #180 marks it as optional

## 📋 Key Intents
- document: session registry schema with MCP capabilities (id, name, project, status, mcp_capabilities, receive_message, get_context, list_tools) *(95%)*
- document: routing engine pipeline: decompose_utterance → propose_routing → apply_feedback → finalize_units_for_ingestion *(95%)*
- document: handoff package lifecycle (generate on departure, fetch on mobile, update with feedback, review on return) *(95%)*
- document: 5 ingest API endpoints (/ingest/raw, /handoff/current, /handoff/update, /sessions/list, /sessions/ingest) *(90%)*
- explain: how PDE decomposition powers the routing engine's utterance analysis *(90%)*
- reference: existing PDE decompositions (0d80e28b, 783e9cc6, 104a7bd8) from #180 *(85%)*
- structure: document for mobile readability (short sections, clear headers, scannable format) *(85%)*
