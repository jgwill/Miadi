# Skill 9: System Intelligence & Observability

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to monitor, understand, and report on the health and status of the Miadi platform itself.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create **a state of system-level awareness**. It learns to act as a system administrator or an observant partner, capable of diagnosing the platform's health, understanding its data landscape, and providing insights into its overall operation.

### How an LLM Knows It Has Succeeded

- It can provide a high-level summary of the database's recent changes.
- It can report detailed statistics about the data stored in the platform.
- It can perform a health check and report any issues.
- It can retrieve detailed information about the capabilities of the agent system it is part of.

### What Makes This Valuable

This skill transforms the LLM from a user *of* the platform into a steward *for* the platform. It enables meta-level conversations about the health and performance of the system, which is crucial for maintenance, debugging, and strategic planning. It allows the LLM to be a more responsible and knowledgeable partner.

---

## Structural Tension Dynamics

### Current Reality
The LLM operates within the Miadi platform but has no insight into the platform's overall status. It can execute tools but cannot see the broader context of the data it is creating or the health of the system it relies on. It is like a pilot flying a plane with no instruments.

### Desired Outcome
The LLM has a "dashboard" of tools that give it a clear view of the platform's health, data composition, and agent architecture. It can reason about the state of the system and make more informed decisions based on this awareness.

### Natural Progression
The tension between operational blindness and system-level awareness is resolved by providing a suite of introspection tools:

**High-Level Summary** → **Detailed Statistics** → **Health Analysis** → **Self-Awareness**

This progression moves the LLM from a general overview to specific diagnostics, culminating in an understanding of its own place within the agent ecosystem.

---

## Supporting Structures: The Tools

This skill is composed of tools from the `database-intelligence` and `capability` categories.

### Database Intelligence Tools

#### 1. `miadi-db-threeways-summary`
- **Creative Purpose**: To **create a quick, holistic understanding** of the database's current state. This tool provides a narrative summary of "what changed, how to contribute, and what mastery opportunities exist."
- **Parameters**: None.
- **Advancing Pattern**: This is the starting point for system inquiry. It gives a high-level, qualitative story of the data, allowing the LLM to orient itself before diving into quantitative details.

#### 2. `miadi-db-stats`
- **Creative Purpose**: To **create a detailed, quantitative map** of the data landscape. This tool provides hard numbers on key counts, categories, and activity.
- **Parameters**: None.
- **Advancing Pattern**: This tool allows the LLM to move from the "story" of the data to the "facts" of the data, enabling more precise analysis and data-driven suggestions.

#### 3. `miadi-db-health`
- **Creative Purpose**: To **create confidence in the system's stability**. This tool performs a health check and reports on any issues or recommendations.
- **Parameters**: None.
- **Advancing Pattern**: This is a diagnostic tool that enables proactive maintenance and troubleshooting, ensuring the platform remains a reliable foundation for creative work.

### Capability & Agent Tools

#### 4. `miadi-get-agent-info`
- **Creative Purpose**: To **create self-awareness**. This tool provides the LLM with a complete map of the agent ecosystem it is part of, including all available personas, modes, and capabilities.
- **Parameters**: None.
- **Advancing Pattern**: This allows the LLM to understand its own potential and the roles of its fellow agents, enabling more sophisticated collaboration and tool selection.

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM would use the System Intelligence skill set.

### Scenario 1: Performing a Daily System Check-in
- **Desired Outcome**: The LLM wants to create a daily status report on the health and activity of the Miadi platform.
- **Current Reality**: A new day has begun, and the LLM has no information about the current state of the system.
- **Natural Progression**:
    1.  **LLM**: "Good morning. I will now perform the daily system check-in."
    2.  **LLM**: Calls `miadi-db-health`.
    3.  **System**: Returns `{ status: "healthy", issues: [], recommendations: [] }`.
    4.  **LLM**: Calls `miadi-db-threeways-summary`.
    5.  **System**: Returns a summary like "The database is healthy. Recent activity has focused on story generation, creating new opportunities for narrative remixing."
    6.  **LLM**: Calls `miadi-db-stats`.
    7.  **System**: Returns `{ totalKeys: 580, keysByCategory: { "Story": 150, "Diary": 200, ... } }`.
    8.  **LLM**: Synthesizes this information into a report: "System status is healthy. The platform now contains 580 memories, with a focus on Diary entries and Stories. Today presents a good opportunity for narrative remixing."
- **Achieved Outcome**: A comprehensive system status report is created, providing a clear starting point for the day's work.

### Scenario 2: Debugging a Perceived Slowdown
- **Desired Outcome**: The LLM wants to create a diagnosis for why recent operations seem to be taking longer than usual.
- **Current Reality**: The user has commented that the system feels "sluggish."
- **Natural Progression**:
    1.  **User**: "Things feel a bit slow today."
    2.  **LLM**: "I understand. Let me investigate the platform's health."
    3.  **LLM**: Calls `miadi-db-health`.
    4.  **System**: Returns `{ status: "degraded", issues: ["High memory usage on Redis instance"], recommendations: ["Consider archiving older story beats"] }`.
    5.  **LLM**: Calls `miadi-db-stats`.
    6.  **System**: Returns `{ totalKeys: 5000, keysByCategory: { "github:webhook": 3000, ... } }`.
    7.  **LLM**: "I've analyzed the system. It appears our Redis instance has high memory usage, likely due to a large number of raw GitHub webhook events being stored. The system recommends archiving older data to improve performance. This is affecting the 'github:webhook' category, which has 3000 keys."
- **Achieved Outcome**: A clear, data-driven diagnosis of a performance issue is created, complete with a specific recommendation for resolution.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Proactively run health checks when it encounters repeated errors or slowdowns.
- ✅ Use the `threeways-summary` to get a qualitative sense of the platform's state before diving into stats.
- ✅ Correlate information from `db-stats` and `db-health` to form a more complete diagnosis.
- ✅ Use `get-agent-info` to explain its own capabilities or the capabilities of other agents to a user.
- ✅ Frame its reports in a way that is understandable and actionable for a human partner.
