# What's New

## January 30, 2026 - Major Update

### Miadi-Code Integration: A New CLI & Multi-Chart Context System

A significant new component, `miadi-code`, has been integrated into the repository. This includes:

*   **New CLI Tool (`src/cli.ts`)**: A robust command-line interface for interacting with the system.
*   **Multi-Chart Context System (`src/context/multi-chart-context.ts`)**: A foundational system enabling complex multi-chart management.
*   **Charting & Registry**: New functionalities for chart paths, configuration, and a chart registry (`src/chart-paths.ts`, `src/config.ts`, `src/registry/chart-registry.ts`).
*   **Engine & Prompt Intelligence**: Introduction of new engines for features and runners (`src/engines/features.ts`, `src/engines/runner.ts`), alongside enhanced prompt intelligence (`src/prompt/intelligence.ts`).
*   **Langchain Tracer & MCP Client**: Integration of Langchain tracing for observability (`src/langchain/tracer.ts`) and a COAIA Client for MCP interaction (`src/mcp/coaia-client.ts`).
*   **Core Utilities**: New modules for formatting, session management, types, and universe processing (`src/formatting.ts`, `src/session.ts`, `src/types.ts`, `src/universes/processor.ts`).
*   **Updated Documentation**: Several new Markdown files related to implementation progress, mission details, roadmap, and test chart integration.

### STI Dashboard (Interactive CLI TUI)

A new visual layer, the **Structural Tension Interface (STI) Dashboard**, has been added to `miadi-code`. 

*   **Launch Command**: Use `/dashboard` or `/ui` within the CLI.
*   **Features**: Real-time visualization of Desired Outcome, Action Steps, Narrative Beats, and Current Reality.
*   **Interactivity**: Integrated menu for adding observations and action steps directly from the terminal.
*   **Status**: Currently in **Prototype**. Known issues include persistence race conditions (requires ~1.5s for server sync) and potential input bleeding in certain terminal environments.

---

## Technical Enhancements
*   **Full Listener Isolation**: The CLI engine now correctly pauses and isolates `stdin` while the dashboard is active.
*   **Data Adapter Layer**: Implemented server-to-client data mapping to handle complex graph-based chart structures.
*   **Enhanced PDE Granularity**: Refined the Prompt Decomposition Engine to capture multi-word targets and filter non-descriptive pronouns.

