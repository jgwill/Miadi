# Miadi SpecLang Draft L2 – Ambiguity Audit & BDD

> **Phase**: 2 of 3 – Clarification & Behaviour Definition
> **Subsystems Covered**: Webhook ETL, Session APIs, Workflow CLI, Story Generation, Narrative Performance

---

## 1. Ambiguity & Open Question Matrix
| ID | Area | Question | Context / Rationale | Priority |
|----|------|----------|---------------------|----------|
| Q1 | Webhook | How should duplicate delivery IDs be handled? | GitHub can retry; ensure idempotence. | High |
| Q2 | Webhook | What is the retention policy for raw `github:webhook:<ts>` keys? | Impacts storage; L1 notes TTL hygiene. | Med |
| Q3 | Session | Should `switch-persona` auto-end previous persona context or merge? | Multimodal narratives. | High |
| Q4 | Session | Max concurrent sessions per user? | Prevent abuse. | Low |
| Q5 | StoryGen | How many Redis keys are aggregated per story by default? | Controls narrative length. | Med |
| Q6 | StoryGen | Are private repository events filtered out? | Privacy compliance. | High |
| Q7 | Perf | What audio output formats are supported (mp3, wav, streaming)? | Device compatibility. | Med |
| Q8 | Perf | How does slider preset save/load interact with active playback? | UX expectation. | Low |

> These questions will be circulated for stakeholder answers or resolved via code exploration.

---

## 2. Behaviour-Driven Development (BDD) Scenario Drafts

### 2.1 Webhook Ingestion & ETL
\`\`\`gherkin
Feature: GitHub Webhook ingestion
  In order to capture repository activity safely
  As the Miadi system
  I want to validate, store, and transform webhook events idempotently.

  Scenario: Successful push event processing
    Given a valid GitHub signature header
    And a JSON payload of type "push"
    When the /api/workflow/webhook endpoint receives the request
    Then the raw payload is stored under a redis key starting with "github:webhook:"
    And the ETL transformer writes a structured key "Workspace.<owner>.<repo>:push.<timestamp>"
    And the structured event ID is appended to the "github:events:queue" list

  Scenario: Duplicate delivery ID replay
    Given a webhook delivery ID previously processed
    When the endpoint receives the same payload again
    Then the system responds with HTTP 200 OK
    And no duplicate keys are created in Redis
    And no duplicate queue entry is appended
\`\`\`

### 2.2 Session Lifecycle
\`\`\`gherkin
Feature: Session management
  In order to converse with agents contextually
  Users need to start, interact with, and end sessions reliably.

  Scenario: Start new session
    When the client POSTs to /api/session/start with a userId
    Then a session key is created in Redis with a UUID id
    And the response contains { "sessionId": <uuid> }
    And TTL is set to 24 hours

  Scenario: Switch persona mid-session
    Given an active session for user "U1"
    When the client PUTs to /api/session/switch-persona with persona "Teacher"
    Then the session key payload is updated with persona="Teacher"
    And previous content remains accessible
\`\`\`

### 2.3 Story Generation Pipeline
\`\`\`gherkin
Feature: Memory to Story conversion
  So that users can review project history in a narrative form
  The system should compose stories from selected Redis memory keys.

  Scenario: Default story length
    Given 50 memory keys matching pattern Workspace.* created in the past week
    When the client POSTs to /api/workflow/story-generate with topic="weekly-summary"
    Then the service aggregates at most 30 recent keys
    And calls the AI endpoint once
    And stores the result under Redis key Story.weekly-summary.<timestamp>
\`\`\`

### 2.4 Narrative Performance Playback
\`\`\`gherkin
Feature: Audio performance of stories
  Users want to listen to stories during walks.

  Scenario: Initialize playback session
    Given a valid story key exists in Redis
    When the client POSTs to /api/narrative-performance with the key
    Then a performance:<uuid> key is created with status="initialized"
    And the response returns the UUID

  Scenario: Update settings while playing
    Given a performance session in status="playing"
    When the client POSTs to /api/narrative-performance/update-settings with volume=0.8
    Then the performance key settings.volume equals 0.8
    And playback continues without restart
\`\`\`

---

## 3. Acceptance Criteria Consolidation
For each answered question, update the BDD scenarios and add explicit *Given/When/Then* steps until all critical paths are covered.

---

## 4. Next Steps
1. Validate open questions with CLAUDE-ledger insights & issue tracker.
2. Flesh out `.feature` files and push to repo.
3. Implement automated tests mapping to scenarios (Jest/Playwright for APIs & UI, Python Pytest for CLI).

---

## 5. Relation to LuminaCode (RISE) Principles

*   **Creative Orientation:** The BDD scenarios, by clarifying desired behaviors and outcomes, ensure that the system's development remains focused on enabling creative processes, such as generating stories and facilitating agent interactions, rather than merely fixing problems.
*   **Structural Tension Dynamics:** The ambiguity audit and BDD scenarios help to identify and articulate the tension between current ambiguities and desired clear behaviors. By resolving these ambiguities, the system moves towards a more coherent and predictable structure, reducing friction in the creative workflow.
*   **Advancing Patterns:** The process of defining clear behaviors and acceptance criteria through BDD ensures that each implemented feature contributes to an advancing pattern of functionality. This prevents repetitive cycles of misunderstanding or rework by establishing a solid foundation for development.
*   **Desired Outcome Definition:** The BDD scenarios explicitly define the expected outcomes of various system interactions, ensuring that development efforts are directly aligned with the overarching goals of the Miadi system, such as safe webhook ingestion, contextual session management, and reliable story generation.
*   **Ceremonial Technology:** By rigorously defining the system's behavior, especially in areas like session management and story generation, the BDD process contributes to building a robust and predictable platform. This predictability and reliability are essential for technology to be perceived as trustworthy and foundational, akin to ceremonial tools that perform their function consistently and with integrity.

---

> **Draft L2 ready** – awaiting stakeholder feedback & iteration.
