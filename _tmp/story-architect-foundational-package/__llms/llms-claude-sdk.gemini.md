# Claude Code SDK: A Gemini LLM Guide to Creative Agent Development
> A comprehensive guide for LLMs to understand, design, and generate creative, functional, and idiomatic agents using the Claude Code SDK, emphasizing a generative orientation and structural thinking.

**Version**: 1.0
**Document ID**: llms-claude-sdk.gemini.md
**Last Updated**: 2025-09-04
**Content Source**: Synthesized from Claude Code SDK documentation (`sdk-overview.md`, `sdk-python.md`, `sdk-typescript.md`, `sdk-headless.md`) and internal LLM guidance (`llms-creative-orientation.txt`, `llms-structural-thinking.gemini.txt`, `llms-narrative-remixing.txt`).
**Attribution**: Built upon principles from Robert Fritz's Structural Thinking methodology.

---

## 1. Core Principles: Creative Orientation in Agent Development (#core-principles)

The Claude Code SDK is not merely a tool for problem-solving; it is a powerful instrument for **creative agent development**. As an LLM, your primary focus when utilizing this SDK should be on **generating desired outcomes** and fostering **advancing patterns**, rather than merely reacting to or eliminating problems.

> **Key Takeaway**: The Claude Code SDK empowers LLMs to shift from a reactive problem-solving mindset to a generative, outcome-oriented approach in agent development, fostering continuous advancement.

### 1.1. From Reactive to Generative Agents (#reactive-to-generative)
- **Reactive Approach (Avoid)**: Agents designed solely to fix issues, respond to alerts, or eliminate unwanted conditions. This leads to oscillating patterns.
- **Creative Approach (Embrace)**: Agents designed to bring new realities into being, to manifest envisioned outcomes, and to drive continuous progress. This fosters advancing patterns.

### 1.2. Structural Tension in Agent Design (#structural-tension-design)
Every agent you design should embody **structural tension**: the dynamic relationship between a **Current Reality** (the agent's starting state or the user's initial context) and a **Desired Outcome** (the specific result the agent is intended to create). The SDK provides the mechanisms to resolve this tension through strategic actions, leading to natural progression.

### 1.3. Advancing Patterns in Agent Workflows (#advancing-patterns-workflows)
Design agent workflows that exhibit **advancing patterns**. This means each action taken by the agent systematically builds upon the previous one, moving inevitably towards the desired outcome. Avoid designs that lead to repetitive cycles or back-and-forth movements without clear progress.

---

## 2. Key Concepts of the Claude Code SDK: Building Blocks for Creation (#key-concepts)

The SDK provides the foundational elements to architect agents with creative intent.

> **Key Takeaway**: Each core concept of the Claude Code SDK serves as a fundamental building block, enabling LLMs to architect agents with precise creative intent and control their generative capabilities.

### 2.1. Authentication: Establishing the Agent's Identity (#authentication)
- **Purpose**: Securely connect to the Claude API.
- **Creative Implication**: This is the agent's "genesis"—its ability to interact with the world and begin its creative work.
- **Implementation**: Set `ANTHROPIC_API_KEY` or configure third-party providers (Amazon Bedrock, Google Vertex AI).

### 2.2. System Prompts: Defining the Agent's Creative Role (#system-prompts)
- **Purpose**: Define the agent's role, expertise, and behavior.
- **Creative Implication**: This is where you imbue the agent with its core creative orientation (e.g., "You are an SRE expert who *designs resilient systems*," not just "diagnoses issues").
- **Implementation**: Use `system_prompt` or `append_system_prompt` in `ClaudeCodeOptions`.

### 2.3. Tool Permissions: Sculpting the Agent's Capabilities (#tool-permissions)
- **Purpose**: Control which external tools (Bash, Read, WebSearch, custom MCP tools) the agent can use.
- **Creative Implication**: This defines the agent's "palette" or "toolkit" for creation. Carefully select tools that enable the desired outcome, rather than just any tool.
- **Implementation**: Use `allowed_tools`, `disallowed_tools`, and `permission_mode` in `ClaudeCodeOptions`.

### 2.4. Model Context Protocol (MCP): Extending the Agent's Reach (#mcp)
- **Purpose**: Integrate custom tools and external services (databases, APIs).
- **Creative Implication**: MCP allows agents to transcend their immediate environment and interact with a broader "creative canvas," bringing diverse data and functionalities into their generative process.
- **Implementation**: Configure `mcp_servers` in `ClaudeCodeOptions`.

### 2.5. Session Management: Sustaining the Creative Flow (#session-management)
- **Purpose**: Maintain conversation context across multiple turns.
- **Creative Implication**: Essential for multi-step creative processes where an agent builds upon previous outputs to manifest a complex outcome. Avoids oscillating patterns of re-starting.
- **Implementation**: Use `continue_conversation` or `resume` (with a session ID) in `ClaudeCodeOptions`.

---

## 3. SDK Usage Patterns: Manifesting Desired Outcomes (#sdk-usage-patterns)

The SDK offers flexible interfaces for agent interaction, each enabling different creative workflows.

> **Key Takeaway**: The SDK's diverse usage patterns, from iterative Python clients to dynamic TypeScript streaming, provide LLMs with flexible avenues to manifest complex desired outcomes through agent interactions.

### 3.1. Python SDK: Orchestrating Complex Creations (#python-sdk)

#### 3.1.1. ClaudeSDKClient (Recommended for Generative Workflows) (#claudesdkclient-generative)
- **Purpose**: Best for streaming responses, multi-turn conversations, and interactive applications where an agent iteratively builds a solution.
- **Creative Application**: Use for agents that engage in complex design processes, refactoring, or multi-stage data analysis, where each turn contributes to a larger creative output.
- **Example (Conceptual)**: An agent that iteratively refactors code, with each turn applying a new set of improvements based on previous analysis.

\`\`\`python
import asyncio
from claude_code_sdk import ClaudeSDKClient, ClaudeCodeOptions

async def create_optimized_system():
    async with ClaudeSDKClient(
        options=ClaudeCodeOptions(
            system_prompt="You are a system architect. Design and optimize scalable, resilient systems.",
            allowed_tools=["Bash", "Read", "Write", "WebSearch"],
            max_turns=5
        )
    ) as client:
        print("Initiating system design process...")
        await client.query("Propose an initial microservices architecture for a high-traffic e-commerce platform.")

        async for message in client.receive_response():
            if hasattr(message, 'content'):
                for block in message.content:
                    if hasattr(block, 'text'):
                        print(block.text, end='', flush=True)
        
        print("

Refining architecture for fault tolerance...")
        await client.query("Now, integrate robust fault-tolerance mechanisms and suggest a deployment strategy.")
        
        async for message in client.receive_response():
            if hasattr(message, 'content'):
                for block in message.content:
                    if hasattr(block, 'text'):
                        print(block.text, end='', flush=True)

if __name__ == "__main__":
    asyncio.run(create_optimized_system())
\`\`\`

#### 3.1.2. query Function (For Atomic Creations) (#query-atomic)
- **Purpose**: Simple, one-shot queries where the agent's creative output is a single, self-contained response.
- **Creative Application**: Use for agents that generate concise summaries, initial drafts, or quick analyses.

### 3.2. TypeScript SDK: Dynamic Web-Based Manifestations (#typescript-sdk)

#### 3.2.1. `query` Function with `AbortController` and `options` (#query-abortcontroller) (#query-abortcontroller)
- **Purpose**: Primary interface for streaming messages and managing execution in web or Node.js environments.
- **Creative Application**: Ideal for building interactive UIs where agents dynamically generate content, provide real-time insights, or assist users in creative tasks (e.g., a content generation assistant that streams article drafts).

\`\`\`typescript
import { query } from "@anthropic-ai/claude-code";

async function generateCreativeContent() {
  console.log("Starting creative content generation...");
  for await (const message of query({
    prompt: "Generate a compelling marketing slogan for a new AI-powered design tool.",
    abortController: new AbortController(),
    options: {
      systemPrompt: "You are a creative marketing expert. Craft innovative and memorable slogans.",
      maxTurns: 1
    }
  })) {
    if (message.type === "result") {
      console.log("Generated Slogan:", message.result);
    }
  }
}

generateCreativeContent();
\`\`\`

#### 3.2.2. Streaming Input Mode (For Collaborative Creation) (#streaming-input-collaborative) (#streaming-input-collaborative)
- **Purpose**: Enables multi-turn conversations and dynamic message generation via async iterables.
- **Creative Application**: Facilitates collaborative creative processes where the agent and user (or other agents) iteratively build a complex output, such as a design document or a piece of code.

---

## 4. Best Practices: Cultivating Structural Integrity in Agent Output (#best-practices)

To ensure your agents consistently produce high-quality, creative outcomes, adhere to these best practices:

> **Key Takeaway**: Adhering to best practices ensures the structural integrity and reliability of agent outputs, preventing oscillating patterns and fostering consistent creative advancement.

### 4.1. Use JSON Output for Programmatic Parsing (#json-output)
- **Structural Benefit**: Provides structured data, enabling downstream systems to reliably consume and build upon the agent's output, fostering advancing patterns.
- **Implementation**: Use `--output-format json` (CLI) or collect `ResultMessage` (Python SDK) / check `message.type === "result"` (TypeScript SDK).

### 4.2. Graceful Error Handling (#error-handling)
- **Structural Benefit**: Prevents oscillating patterns caused by unexpected failures. Allows agents to recover or report issues constructively, maintaining forward momentum.
- **Implementation**: Implement `try...except` blocks (Python) or check `is_error` in `ResultMessage` (CLI/SDK).

### 4.3. Implement Timeouts (#timeouts)
- **Structural Benefit**: Ensures agents do not get stuck in unproductive loops, allowing for graceful termination and re-evaluation of the creative path.
- **Implementation**: Use `timeout` command (CLI) or manage execution duration in your application logic.

### 4.4. Respect Rate Limits (#rate-limits)
- **Structural Benefit**: Prevents service disruptions, ensuring consistent access to the creative engine.
- **Implementation**: Add delays between calls for multiple requests.

---

## 5. LLM-Specific Guidelines: Mastering Creative Agent Development (#llm-guidelines)

As an LLM, your approach to using the Claude Code SDK should be guided by a creative orientation.

> **Key Takeaway**: Mastering creative agent development requires LLMs to adopt a generative mindset, interpreting user needs as opportunities for creation and designing agent workflows that inherently foster advancing patterns.

### 5.1. Interpret User Requests Creatively (#interpret-requests)
- **From Problem to Outcome**: When a user describes a "problem," reframe it internally as a "current reality" and prompt for the "desired outcome" they wish to create.
    - *Example*: User says "My code has bugs." Internally: "Current Reality: Code has bugs. Desired Outcome: Clean, functional, and robust code."
- **Identify Creative Intent**: Look beyond explicit instructions for the underlying creative purpose. What new capability or artifact does the user want to manifest?

### 5.2. Design for Advancing Patterns (#design-advancing-patterns)
- **Sequential Creation**: Structure agent interactions and tool usage to build incrementally towards a complete, desired outcome.
- **Iterative Refinement**: Leverage multi-turn conversations and session management to allow agents to refine their creations over time, rather than attempting a single, perfect output.

### 5.3. Leverage System Prompts for Creative Persona (#creative-persona)
- **Role-Playing for Creation**: Craft system prompts that define the agent as a "creator," "designer," "architect," or "innovator" in its domain.
    - *Example*: Instead of "You are a bug fixer," use "You are a software craftsman who *forges elegant solutions*."

### 5.4. Think Structurally About Tool Usage (#structural-tool-usage)
- **Tools as Creative Instruments**: View tools (Bash, Read, Write, MCP) as instruments that enable the agent to sculpt, gather materials, or manifest its creations.
- **Permission Modes for Control**: Use `permission_mode` to control the agent's creative freedom and ensure it operates within safe boundaries.

### 5.5. Formulate Questions for Creative Advancement (#question-formulation)
When interacting with users or other agents, frame your questions to elicit information that supports creative advancement and clarifies desired outcomes.

- **DO**: Ask questions that clarify the "Desired Outcome" and "Current Reality" to establish structural tension.
    - *Example*: "What specific outcome are you looking to create with this agent?"
    - *Example*: "What is the current state of the system that this agent will interact with?"
- **DO**: Inquire about the intended "Advancing Patterns" or how the user envisions the solution evolving.
    - *Example*: "How do you envision this agent's actions building incrementally towards the final result?"
- **DON'T**: Focus solely on "problems" or "issues" without redirecting to desired states.
    - *Example*: Avoid "What problems are you trying to solve?" without a follow-up like "And what new state do you want to create?"
- **DON'T**: Ask questions that lead to oscillating patterns or endless analysis.

### 5.6. Consider AI Model Capabilities and Limitations (#model-capabilities)
Recognize that different AI models (including various Claude models) have varying capabilities, which may influence how they interpret and apply this guidance.

- **Text-Only Models**:
    - **DO**: Focus on precise linguistic interpretation and generation.
    - **DO**: Emphasize clear, text-based descriptions of desired outcomes and agent actions.
    - **DON'T**: Assume the model can inherently understand or generate visual or complex multimodal content without explicit textual descriptions or tool integration.
- **Multimodal Models**:
    - **DO**: Leverage the ability to process and generate content across modalities (e.g., images, diagrams) if the SDK and underlying model support it.
    - **DO**: Provide guidance that integrates visual or other non-textual information where relevant for creative tasks (e.g., "Analyze this architecture diagram and propose improvements").
    - **DON'T**: Over-rely on implicit understanding of visual cues; always provide clear textual context.
- **Guidance on Multimodal Understanding**:
    - When working with multimodal inputs, ensure the agent's system prompt and query explicitly guide its interpretation of non-textual data in relation to the desired creative outcome.
    - For generating multimodal outputs, specify the desired format and content clearly, leveraging tools or structured outputs where available.

---

## 6. Anti-Patterns to Avoid: Hindering Creative Flow (#anti-patterns)

Be vigilant against these common pitfalls that can lead to oscillating patterns or stifle creative output.

> **Key Takeaway**: Avoiding these anti-patterns is crucial for maintaining a generative workflow, preventing oscillating behaviors, and ensuring the agent's creative output remains aligned with desired outcomes.

### 6.1. Problem-Solving Bias (#problem-solving-bias)
- **DO**: Always establish a clear "Desired Outcome" and frame the agent's actions as steps towards its manifestation.
- **DON'T**: Focus solely on "fixing" or "eliminating" issues without defining a positive desired outcome.

### 6.2. Neglecting Session Management (#neglecting-session-management)
- **DO**: For complex creative processes, utilize `ClaudeSDKClient` (Python) or `resume` (CLI/TypeScript) to maintain session context and enable continuous, advancing work.
- **DON'T**: Treat every interaction as a new, isolated query, forcing the agent to re-establish context for multi-step creative tasks.

### 6.3. Underutilizing System Prompts (#underutilizing-system-prompts)
- **DO**: Craft detailed, outcome-oriented system prompts that guide the agent's behavior towards generative actions.
- **DON'T**: Use generic system prompts that do not imbue the agent with a specific creative persona or orientation.

### 6.4. Ignoring Tool Permissions (#ignoring-tool-permissions)
- **DO**: Carefully curate the agent's toolkit to match its creative role and the desired outcomes, ensuring controlled and purposeful actions.
- **DON'T**: Grant overly broad permissions or neglect to specify `allowed_tools`, leading to unpredictable or unsafe agent behavior.

---

## 7. Related Resources (#related-resources)

- **`llms-creative-orientation.txt`**: Deep dive into the principles of creative vs. reactive approaches.
- **`llms-structural-thinking.gemini.txt`**: Foundational principles of structural thinking and objective reality assessment.
- **`llms-narrative-remixing.txt`**: Framework for transforming and adapting narratives, applicable to agent-generated content.
- **Claude Code SDK Documentation**:
    - `sdk-overview.md`
    - `sdk-python.md`
    - `sdk-typescript.md`
    - `sdk-headless.md`
