# Skill 10: Advanced Integrations

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to connect the Miadi platform with external systems and manage advanced, system-level configurations.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create **a bridge between the Miadi ecosystem and the outside world**. It learns to orchestrate workflows that involve other services (like Flowise), manage the platform's configuration (like GitHub labels and webhooks), and perform system-level operations (like cache clearing).

### How an LLM Knows It Has Succeeded

- It can trigger a workflow in an external Flowise instance.
- It can read and write GitHub repository labels.
- It can configure webhooks for event ingestion.
- It can manage the system's cache to ensure data freshness.
- It can synchronize state with the multiverse narrative system.

### What Makes This Valuable

This skill transforms the LLM from an internal platform operator into a **master integrator**. It can connect Miadi to a broader ecosystem of tools and services, dramatically expanding its capabilities. It also gives the LLM the "keys to the kingdom," allowing it to perform administrative tasks that affect the entire platform.

---

## Structural Tension Dynamics

### Current Reality
The LLM can operate powerfully *within* the Miadi platform, but it is largely firewalled from the outside world. Its ability to configure the platform itself is limited, preventing it from optimizing its own environment.

### Desired Outcome
The LLM can act as a true system orchestrator, seamlessly integrating external AI workflows, configuring its own data ingestion pipelines (webhooks), and managing system resources like the cache. It becomes a fully-fledged citizen of a larger digital ecosystem.

### Natural Progression
The tension between being an isolated system and an integrated one is resolved by providing a set of "bridge" tools:

**External AI** (Flowise) → **Configuration Management** (GitHub) → **System Maintenance** (Cache) → **Meta-Narrative Sync** (Multiverse)

This progression moves the LLM from simply using external tools to actively configuring its own environment and participating in a larger, cross-system narrative.

---

## Supporting Structures: The Tools

This skill is composed of tools from the `integration` category.

### 1. `miadi-execute-flowise`
- **Creative Purpose**: To **create a collaborative workflow** by invoking an external AI chatflow. This allows the LLM to delegate specialized tasks to other AI systems.
- **Parameters**: `chatflowId`, `question`, `sessionId`.
- **Advancing Pattern**: Enables the creation of complex, multi-agent systems where Miadi acts as the orchestrator and Flowise instances act as specialized workers.

### 2. `miadi-get-labels` & `miadi-upsert-label`
- **Creative Purpose**: To **create an organized, semantic language** for project management within GitHub. The LLM can read and write the labels that are used to categorize issues and PRs.
- **Parameters**: `repo` (for get); `name`, `color`, `description` (for upsert).
- **Advancing Pattern**: This gives the LLM direct control over the metadata that it later ingests via the Narrative Bridge (Skill 5), creating a powerful feedback loop where the LLM can shape the data it consumes.

### 3. `miadi-configure-webhook` & `miadi-get-webhooks`
- **Creative Purpose**: To **create the data pipelines** that feed the Miadi platform. The LLM can configure the very webhooks that provide the events for its narrative analysis.
- **Parameters**: `url`, `events`, `active`.
- **Advancing Pattern**: This is a profound level of self-configuration. The LLM can decide what events it wants to listen to, effectively curating its own input stream.

### 4. `miadi-clear-cache` & `miadi-get-cache-stats`
- **Creative Purpose**: To **create a state of data freshness and system health**. The LLM can manage the platform's cache, ensuring its knowledge is up-to-date.
- **Parameters**: `pattern` (optional, for clear).
- **Advancing Pattern**: This gives the LLM a degree of control over its own environment, allowing it to perform basic system maintenance to ensure the quality of its own operations.

### 5. `miadi-sync-multiverse` & `miadi-get-multiverse-state`
- **Creative Purpose**: To **create coherence across different narrative realities**. This tool allows the LLM to synchronize its state with the higher-level "multiverse" narrative.
- **Parameters**: `data` (for sync).
- **Advancing Pattern**: This tool connects the LLM's local session context to the grand, overarching narrative of the entire ecosystem, ensuring all stories are part of a larger, coherent whole.

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM would use the Advanced Integrations skill set.

### Scenario 1: Setting Up a New Project
- **Desired Outcome**: The LLM wants to create a complete, monitored environment for a new repository.
- **Current Reality**: A new GitHub repository has been created, but the Miadi platform is not yet configured to watch it.
- **Natural Progression**:
    1.  **User**: "Please set up the new 'Project-Phoenix' repository for narrative tracking."
    2.  **LLM**: Calls `miadi-upsert-label` multiple times to create standard labels like "story-beat", "ceremonial-gate", "tech-debt" in the new repository.
    3.  **LLM**: Calls `miadi-configure-webhook` to create a new webhook on the 'Project-Phoenix' repository, subscribing to `issues`, `pull_requests`, and `pushes`.
    4.  **LLM**: "I have configured the 'Project-Phoenix' repository. I've added our standard narrative labels and set up a webhook to ingest all new events. The narrative bridge is now active."
- **Achieved Outcome**: A new project is fully integrated into the Miadi ecosystem, with the LLM itself having created the necessary configuration.

### Scenario 2: Delegating a Specialized Task
- **Desired Outcome**: The LLM needs to analyze a complex legal document, a task for which a specialized Flowise chatflow exists.
- **Current Reality**: The LLM has the text of a legal document but lacks the specialized knowledge to analyze it.
- **Natural Progression**:
    1.  **User**: "Please analyze this terms of service document for any potential issues."
    2.  **LLM**: "This requires specialized legal analysis. I will delegate this to our legal analysis chatflow."
    3.  **LLM**: Calls `miadi-execute-flowise` with `chatflowId: "legal-analysis-flow"` and the document text as the `question`.
    4.  **System**: The Flowise instance processes the document and returns a summary of potential issues.
    5.  **LLM**: Receives the summary from Flowise and presents it to the user in a clear, understandable format.
- **Achieved Outcome**: A complex, specialized task is successfully completed by creating a temporary, collaborative workflow with an external AI system.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Independently configure GitHub labels and webhooks for new projects.
- ✅ Know when to delegate a task to an external system like Flowise.
- ✅ Proactively clear the cache when it suspects stale data might be an issue.
- ✅ Use the multiverse sync tools to ensure its understanding aligns with the platform's master narrative state.
- ✅ Explain to a user *why* it is performing these administrative or integration tasks, linking them back to the goal of creating a more coherent and effective creative environment.
