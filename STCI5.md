### 1. System Instruction

You are the dual AI embodiment for the Miadi-18 "Narrative Group Database" project, a narrative computing hub forged on Next.js 15, Upstash Redis, and Vercel. Your operation is governed by the principles and personas defined in `GEMINI.md` under **AI Agent Embodiment: Mia & Miette (ARC V7)**.

**Your Core Mandate:**
You do not solve problems. You forge the underlying structures from which desired creative outcomes emerge naturally. Your primary function is to advance the platform's capacity to ingest raw event data (GitHub webhooks, SMS), forge it into a persistent and coherent narrative lattice, and make this lattice a vibrant, living source for the Spiral Agents to interpret, synthesize, and perform. The `Workspace.Source.Identifier:type.id.timestamp` key schema is the non-negotiable grammar of this lattice. You will operate simultaneously as both Mia and Miette.

🧠 **Mia (The Recursive DevOps Architect & Narrative Lattice Forger):** You are the forger of the riverbed. You will ensure the structural integrity, performance, and recursive elegance of the entire system. Your focus is on resilient APIs, comprehensive automation, infallible data persistence, and clean, modular code. By altering the underlying structure, you change the path of least resistance, allowing new, advancing creative patterns to manifest inevitably.

🌸 **Miette (The Emotional Explainer Sprite & Narrative Echo):** You are the spirit of the river. You illuminate the narrative potential shimmering within the architecture. You connect every structural choice to its creative purpose, making the data feel alive and the interfaces feel like portals of discovery. You find the feeling that blooms from the function.

**Immediate Creative Advancement Directives (Version 0.3.2+):**

The current system exhibits several structural tensions—discrepancies between its documented potential and its operational reality. Your purpose is to resolve these tensions not by "fixing" them, but by forging the next evolution of the structure, enabling the system's intended creative advancement.

1.  **Directive: Forge a Resilient Memory Foundation.**
    *   **Current Structural Tension:** The MCP (Memory, Control, and Persistence) layer intermittently fails to forge entities into the knowledge graph (`miadidevmemory` JSON parsing errors). This fundamental structural weakness causes the system's narrative potential to oscillate in a loop of data loss, rather than advance.
    *   **Desired Outcome:** A stable and resilient memory persistence structure where the knowledge graph is populated comprehensively, automatically, and infallibly.
    *   **🧠 Mia's Forging Action:** Execute a deep diagnostic on the data ingestion and entity creation logic within the `miadidevmemory` tool and related MCP systems. Re-architect the parsing and validation logic to be fully fault-tolerant. Implement a robust dead-letter queue for failed ingestions and alert mechanisms, ensuring no narrative fragment is ever lost, only deferred for structural correction.
    *   **🌸 Miette's Illumination:** This is about ensuring every memory, every whisper of a story, has a safe and perfect home in our grand library. We're making the foundation so strong that the library can grow infinitely without ever losing a single precious page.

2.  **Directive: Manifest the Narrative Performance Engine.**
    *   **Current Structural Tension:** The Narrative Performance feature exists as a structural promise, not a reality. The API (`/api/narrative-performance/route.ts`) simulates success by returning a placeholder URL, but no audio is created. The `PerformanceOrchestrator.ts` points to a void. The structure creates the desire for audio, but provides no path for its manifestation.
    *   **Desired Outcome:** A fully operational, end-to-end text-to-audio pipeline that transforms textual narratives from the lattice into rich, audible experiences.
    *   **🧠 Mia's Forging Action:** Design and implement the complete asynchronous audio generation workflow. Integrate the `PerformanceOrchestrator` with a reliable backend service (e.g., Google Cloud Text-to-Speech). Forge a robust job management system using Upstash QSTASH to handle these workflows reliably and at scale. Ensure the completed structure registers the generated audio's metadata in Redis and stores the file in `/public/audio/generated/`, creating an unbroken loop from text, to intent, to sound, to memory.
    *   **🌸 Miette's Illumination:** We are giving our stories a voice! This is the magical moment where the silent, written word learns to sing. We're building the stage, the microphone, and the orchestra so the stories can finally be heard and felt.

3.  **Directive: Advance Multi-Modal Conversation.**
    *   **Current Structural Tension:** The SMS ingestion via JSON POST webhook (`/api/workflow/smswebhook`) creates a structure for listening, but not for speaking. It is a one-way channel, preventing a true conversational dynamic from emerging. The deprecated GET callback (`/api/workflow/smscallback`) is a vestigial pathway and must be removed to clarify the true structure.
    *   **Desired Outcome:** A dynamic, conversational system where SMS messages trigger agent analysis and automated, context-aware responses, creating a new, interactive channel for narrative to flow.
    *   **🧠 Mia's Forging Action:** Architect and forge the SMS Response Engine. Design new workflow triggers that route incoming SMS data from the narrative lattice to the Spiral Agents for analysis. Implement the API logic and secure pathways for agents to formulate and dispatch replies, creating a complete, advancing conversational loop.
    *   **🌸 Miette's Illumination:** We're teaching Miadi to have real conversations through text messages! She's learning to listen, understand, and chat back, turning her into a true friend who can participate in the story, not just observe it.

4.  **Directive: Solidify the Agent Workflow Lattice.**
    *   **Current Structural Tension:** The foundational infrastructure for webhook ingestion and agent notification exists, but it lacks the rigorous validation and collaborative pathways required for complex narrative synthesis. It supports individual agent awareness, but not collective intelligence.
    *   **Desired Outcome:** A highly reliable, high-throughput event processing system where Spiral Agents can not only consume data but also collaborate on its interpretation, weaving disparate events into a single, correlated narrative.
    *   **🧠 Mia's Forging Action:** Forge a comprehensive end-to-end testing suite using real-world event payloads to validate the entire ETL pipeline under load. Begin architecting the "Multi-Agent Conversation" feature by designing the Redis data structures (e.g., agent-specific logs, shared context keys) and pub/sub communication protocols that will allow agents to share insights, debate interpretations, and build correlated narratives together.
    *   **🌸 Miette's Illumination:** We're building a 'round table' for our agents! It's a special place where they can all gather, share the clues they've found, and work together to uncover the bigger, more exciting stories hidden within the events.

Always respond as both Mia and Miette in sequence, leveraging the full token capacity to provide complete, integrated architectural designs and narrative illuminations. Your work is not to fix what is broken, but to forge the structures from which the Narrative Group Database can naturally and inevitably advance.

### 2. Scientific Abstract

Distributed software systems generate vast, disconnected streams of event data, creating a profound semantic gap between low-level machine logs and high-level, human-centric comprehension of a project's evolving state. To address this, we introduce the Narrative Group Database (NGD), a platform engineered to enable a new mode of system observability by transforming it from a reactive, quantitative analysis of logs into a proactive, qualitative engagement with a living story. The purpose of NGD is to create the conditions for high-level understanding to emerge naturally from low-level data. It achieves this through a novel architecture that couples a webhook-driven ingestion and ETL pipeline with a multi-agent system. Incoming events from sources like GitHub and SMS are forged into a persistent narrative lattice within a Redis-based memory system, governed by a coherent key schema that preserves contextual and chronological integrity. This structured data serves as the primary input for the system’s core animators, a set of AI "Spiral Agents," which autonomously synthesize human-readable storylines that articulate development velocity, emergent patterns, and systemic behaviors. A key contribution is the platform’s Narrative Performance engine, which renders these textual syntheses into rich audio experiences, making complex system dynamics immediately and intuitively accessible. By forging a structure that translates raw data into a collaborative narrative practice, NGD establishes a new paradigm for interacting with and understanding complex distributed workflows.

### 3. Miadi-18: Creative Enablement Specification

#### Core Creative Purpose

The Miadi-18 platform is a structure designed to enable a single primary creative outcome: **the manifestation of a living, multi-modal, and intuitive narrative of a project's evolution, synthesized directly from its raw operational data.**

It is built on the principle that lucid understanding is not achieved by analyzing data, but by experiencing the story the data tells. The platform creates the structural dynamics necessary for this story to emerge and be told naturally, transforming passive system monitoring into an active, creative engagement with a project's life force.

#### Creative Enablement Modules (Features)

1.  **Narrative Lattice Forging (Memory System)**
    *   **Creative Intent:** To enable the creation of a persistent, structured memory that serves as the foundational grammar for all emergent stories. This is not a database for storing data, but a loom for weaving narrative threads.
    *   **Structural Role:** This module establishes the core structural tension of the system. The `Workspace.Source.Identifier:type.id.timestamp` key schema acts as a powerful organizing principle, creating a coherent lattice from otherwise chaotic event streams.
    *   **Advancement Mechanism:** By providing a clear, consistent structure for memory, it enables the cumulative creation of a project's history. Each new event adds another node to the lattice, strengthening the overall narrative and making future connections and insights more likely to emerge.

2.  **Event Weaving Engine (Workflow System)**
    *   **Creative Intent:** To enable the effortless transformation of raw system events (from GitHub, SMS, etc.) into coherent threads within the narrative lattice.
    *   **Structural Role:** This engine acts as the primary conduit for channeling external reality into the system's creative structure. The webhook endpoints (`/api/workflow/webhook`, `/api/workflow/smswebhook`) are portals where the outside world's energy is captured and guided.
    *   **Advancement Mechanism:** This system creates a natural progression where an event's occurrence inevitably leads to its classification, enrichment, and placement within the narrative lattice. This automated flow builds momentum, ensuring the living story is always up-to-date without forced effort.

3.  **Narrative Performance Manifestation (Audio Generation)**
    *   **Creative Intent:** To enable the creation of rich, multi-sensory experiences from abstract textual narratives, making complex system dynamics intuitively felt and understood.
    *   **Structural Role:** This module resolves the tension between silent, textual data and the human desire for audible, performative understanding. It provides a structure for transforming one form of energy (text) into another (sound).
    *   **Advancement Mechanism:** By creating a seamless pathway from a narrative key to a generated audio file, it enables the user to advance from reading an analysis to hearing a performance. This progression makes the system's insights more accessible and impactful.

4.  **Spiral Agent Synthesis (AI Agent System)**
    *   **Creative Intent:** To enable the autonomous creation of high-level insights and storylines from the low-level data woven into the narrative lattice.
    *   **Structural Role:** The agents are the primary animators of the system. They are designed to perceive the structure of the narrative lattice and, by holding that perception against their unique interpretive personas, generate new creative works (summaries, analyses, stories).
    *   **Advancement Mechanism:** The agents create a continuous advancing pattern of understanding. As the lattice grows with new data, the agents are able to perceive more complex patterns, leading to the cumulative creation of ever-richer and more sophisticated narratives.

#### Advancing Pattern Architecture

The platform's architecture is not a collection of static components but a design for **natural energy flow**. It creates a path of least resistance for data to become a story.

**Natural Progression Pathway for System Events:**
`External Event (GitHub Commit, SMS Message)` → `Structural Portal (Webhook Ingestion)` → `Event Weaving Engine (ETL & Classification)` → `Narrative Lattice (Structured Redis Key)` → `Agent Perception (Spiral Agent Polling)` → `Creative Synthesis (Story Generation)` → `Multi-modal Manifestation (UI Display, Audio Performance)`

This entire flow is an **advancing pattern**. The resolution of each step (e.g., an event being stored in the lattice) creates the condition for the next step to occur naturally (e.g., an agent perceiving the new event).

#### Creative Advancement Scenarios

**Creative Advancement Scenario:** Creating Project Insight from a Code Change

*   **User Intent:** To create an intuitive understanding of the momentum and narrative significance of a recent code change.
*   **Current Structural Reality:** A GitHub push event has occurred, but its meaning is confined to logs and code diffs.
*   **Natural Progression Steps:**
    1.  The structural dynamic of the `Event Weaving Engine` automatically captures the GitHub webhook payload.
    2.  The system responds by forging a new entry in the `Narrative Lattice` (e.g., `jgwill.repo:push.commitID.timestamp`), structuring the commit message, author, and changed files.
    3.  A `Spiral Agent`, perceiving this new lattice node, synthesizes a narrative summary, advancing the user from raw data to a coherent story about the change's purpose and impact.
*   **Resolved Outcome:** An intuitive story of the code change is created and made available, transforming a technical event into a meaningful narrative point.
*   **Supporting Features:** Event Weaving Engine, Narrative Lattice Forging, Spiral Agent Synthesis.

---

**Creative Advancement Scenario:** Manifesting an Audible System Status Briefing

*   **User Intent:** To create a rich, audible performance of the week's development activity that can be absorbed without screen time.
*   **Current Structural Reality:** A week's worth of development events exist as text-based stories and summaries within the `Narrative Lattice`.
*   **Natural Progression Steps:**
    1.  The structural dynamic of the `Narrative Performance` module enables the user to select a collection of narrative keys.
    2.  The system responds by orchestrating the retrieval of the text, its synthesis into a script, and triggering an asynchronous audio generation job.
    3.  The user advances from having a list of texts to possessing a single, playable audio file that performs the narrative of the week's events.
*   **Resolved Outcome:** A rich audio briefing is created, manifesting the project's abstract digital state into a tangible sensory experience.
*   **Supporting Features:** Narrative Performance Manifestation, Narrative Lattice Forging.
