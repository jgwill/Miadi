# Recursive Milestone Decomposition

Working name:
- Recursive Milestone Decomposition

Short name:
- RMD

What it is:
- A milestone-level PDE creates the parent context.
- Adding a new GitHub issue to that milestone triggers a child decomposition in the same long-lived agent session.
- The child PDE inherits milestone context but sharpens one implementation seam.

Why it matters:
- We use Miadi to develop Miadi.
- We turn issue creation into context-layer growth, not just backlog growth.
- We get reusable orchestration evidence for future Copilot / Claude / QMD workflows.

Suggested documentation pattern:
1. Parent milestone PDE
- source-of-truth for milestone intent
- records child issue additions

2. Child issue PDE
- problem seam
- local context inventory
- design and validation notes

3. Cross-link ledger
- issue number
- milestone number
- PDE path
- agent/session that decomposed it
- notable artifacts produced

Suggested fields to track for each child issue:
- issue_id
- milestone_id
- parent_pde
- child_pde
- decomposition_session
- trigger_time
- context_surfaces_used
- resulting_artifacts
- followup_needed

Current example:
- Parent milestone: #3 Medicine Wheel × Miadi — Full Integration (v0.2 lockstep)
- Parent issue/context observer: #248
- New child foundation issue: #249 Replace Miadi local Medicine Wheel shadow layer with package-backed adapters

Next enrichment move:
- detect and record the PDE folder created for #249
- append it to a simple ledger file so future sessions can replay the orchestration pattern
