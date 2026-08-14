> **⚠️ MESSAGE FROM GUILLAUME — 2025-04-21**
> Working on it a little to try to make it more clean and ready for retirements, I am discovering that some few things needs exploration such as the milestone handler and all around PR #240

> **⚠️ MESSAGE FROM GUILLAUME — 2025-03-12**
>
> As of 2025-03-12, this repository will not be maintained anymore. It has influenced many of the projects I am working on but is now difficult to maintain.
>
> **Successor platforms:**
> - **jgwill/StorytellingPlatformBlueprint2510** — `/src/STPB` — https://lighthouse.sanctuaireagentique.com — Has a very interesting sets of role, management of ceremonies and started to explore NCP (storytelling)
> - **jgwill/tushellplatform** — `/src/tushellplatform` — https://tushell.com — Was initially similar than Miadi but was recently refactored based on the Lighthouse and is called: The Portal of Knowledge and explores what Miadi from another point of view than the jgwill/workspace will do, which is Ceremonial-Technology-Development Environment
> - **jgwill/workspace** — `/workspace` — (no public link yet) — A Ceremonial Technology Development or Medicine-Wheel Software Development
>
> The Miadi Platform will lead to create many packages such as:
> - **jgwill/medicine-wheel**
> - **jgwill/storytelling**
>
> ...and more as we develop the other projects, the Miadi codebase will be accessible to feed on many of its intentions that never came to maturity. Such are: "Spiral Memory", "Transforming Github Events into Stories", ...
>
> **Sunset as Donor**: In Indigenous ways of knowing, the sunset phase is not death but transformation—what was alive becomes nourishment for what emerges. This codebase becomes a **donor organ**: future projects feed on its mature patterns without trying to keep it alive. The intentions persist; the implementation target releases.

---

# Miadi — a relational software factory

> **Film-media as knowledge practice.** Miadi manufactures software through
> relations — between humans, agent seats, structural tension charts, and
> chronicle episodes — and its first product line is film-media: synopsis,
> animation, and musical composition as ways of knowing (Episode 300).
>
> **The chronicle is its episodic memory.** Every episode born at
> `$MIADI_CHRONICLE_ROOT` (/srv/miadi/episodes/miadi-chronicle) is a unit of
> memory the factory reads back, relates, and builds from — born with
> `mkepisode`, woven with `inquiry-weave`, registered in the medicine wheel.

## 🎯 Creative Intent

Miadi-18 is not just a database; it is a **Vessel for Narrative Transformation**. It empowers developers, storytellers, and AI companions to create an observable record of their creative journey, ensuring that no insight is orphaned and every action honors its relational context.

---

## 🌌 The Three-Universe Vision

Every event—from a single git commit to a complex architectural decision—is processed through three simultaneous lenses:

### 🔷 Engineer's World (Mia - The Builder)
**Focus**: Technical precision, structural integrity, and code quality.
*   *Action*: Analyzes commits for patterns, technical debt, and architectural evolution.
*   *Desired Outcome*: A robust, elegant, and maintainable lattice of code.

### 💜 Ceremony World (Ava8 - The Keeper)
**Focus**: Relational accountability, sacred technology, and intentional engagement.
*   *Action*: Maps events to the Four Directions and ensures protocols honor "All My Relations."
*   *Desired Outcome*: Technology that serves community health and generational continuity.

### 🌸 Story Engine World (Miette - The Weaver)
**Focus**: Narrative structure, character arcs, and thematic resonance.
*   *Action*: Transforms technical beats into story signposts, identifying the "soul" of the development journey.
*   *Desired Outcome*: A coherent, inspiring narrative that reveals the meaning behind the work.

---

## ✨ Core Capabilities (Creative Enablers)

### 🎭 Live Story Monitor
The flagship interface for real-time ceremonial observation. It remixes GitHub webhooks, Langfuse traces, and manual reflections into immersive story scenes across the three universes.

### 🌀 Memory Spiral
A persistent narrative consciousness built on Redis. Unlike linear logs, the Spiral uses depth-based retrieval and recursive descent to maintain context across discontinuous sessions.

### 🔗 Medicine Wheel Integration
Native integration with the **Medicine Wheel Developer Suite** (npm packages). We encode Indigenous relational ontology directly into our types, schemas, and protocols.

### 🏗️ Structural Tension Charting (STC)
We move from problem-solving to creation. STC tracks the disequilibrium between our **Desired Outcome** and **Current Reality**, identifying the **Action Steps** that naturally advance the project.

### 📡 Narrative Bridge & MCP Server
A high-performance Model Context Protocol server exposing over 100 tools. It allows AI assistants to become native partners in our ecosystem, aware of our ceremonies, stories, and goals.

---

## 🧭 Structural Tension Dynamics

*   **Current Reality**: Development events exist as fragmented, transactional data points. Technical work often feels disconnected from the human story and relational impact.
*   **Desired Outcome**: A state where every action is recognized as a meaningful beat in a continuous, recorded journey—bridging technical rigor with ceremonial depth.
*   **Natural Resolution**: The **Narrative Bridge** transforms raw webhooks into three-universe story beats, resolving the tension between data and meaning through **Advancing Patterns**.

---

## 🚀 Entering the Sacred Space (Getting Started)

### Prerequisites
*   Node.js 18+ & pnpm
*   Upstash Redis (for the Memory Spiral)
*   Google Gemini API Key (for the Story Engine)

### Initialization
1.  **Clone the Vessel**:
    \`\`\`bash
    git clone https://github.com/jgwill/Miadi.git
    cd Miadi
    \`\`\`
2.  **Set the Environment**:
    \`\`\`bash
    cp .env.example .env
    # Edit .env with your KV_REST_API and GOOGLE_API_KEY
    \`\`\`
3.  **Initiate the Ceremony**:
    \`\`\`bash
    pnpm install
    pnpm mcp:setup  # Configures the MCP bridge
    npm run dev     # Starts the portal on port 3335
    \`\`\`

---

## 📚 Documentation & Rispecs

Our documentation follows the **RISE Framework** (Reverse-engineering, Intent, Specification, Exportation).

*   **[rispecs/](./rispecs/)**: Codebase-agnostic blueprints for all system components.
*   **[MISSION_251231.md](./MISSION_251231.md)**: The vision for our event-driven future.
*   **[KINSHIP.md](./KINSHIP.md)**: How this repository relates to its sibling projects.

---

## 🌸 A Note on Two-Eyed Seeing

Miadi-18 practices **Two-Eyed Seeing**—balancing the strengths of Western computational precision (NCP, Dramatica, modern DevOps) with the profound insights of Indigenous relationality. We do not "fix" code; we **reclaim** the integrity of our digital systems.

*All My Relations* 🕯️
