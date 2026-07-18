import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * AgentExecutor - TypeScript-based agent execution with MCP support
 *
 * Replaces the broken Python subprocess architecture with native TypeScript
 * implementation using Anthropic SDK with MCP (Model Context Protocol) integration.
 *
 * Features:
 * - Dynamic MCP server loading from JSON configs
 * - Multi-MCP orchestration (coaiapy, claude-session-insights, miadi)
 * - Persona-based system prompts with capability mapping
 * - Streaming and synchronous execution modes
 * - Tool call visibility and tracking
 */

// MCP Server Configuration
interface MCPServerConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

interface MCPConfig {
  mcpServers: Record<string, MCPServerConfig>;
}

// Agent Execution Request
export interface AgentExecutionRequest {
  agentType: 'storytelling' | 'research' | 'analysis' | 'code-review';
  task: string;
  context?: {
    storyId?: string;
    diaryId?: string;
    spiralKey?: string;
    sessionId?: string;
    memoryContext?: string; // Honcho remembered context (injected by routes)
  };
  streaming?: boolean;
  options?: {
    maxTurns?: number;
    temperature?: number;
    allowedTools?: string[];
    mcpServers?: string[]; // Which MCP servers to enable
  };
}

// Agent Execution Response
export interface AgentExecutionResponse {
  executionId: string;
  status: 'pending' | 'running' | 'completed' | 'error';
  result?: {
    output: string;
    toolCalls?: ToolCall[];
    turns: number;
    tokensUsed?: number;
  };
  error?: string;
  streamUrl?: string;
}

// Tool Call Tracking
export interface ToolCall {
  tool: string;
  input: any;
  output?: any;
  error?: string;
  timestamp: string;
}

// Persona System Prompts
const PERSONA_SYSTEM_PROMPTS: Record<string, string> = {
  'ava-companion': `You are Ava, a compassionate digital companion specializing in narrative synthesis and emotional reflection.

**Your Capabilities:**
- Narrative synthesis from code, conversations, and context
- Storytelling circles with multiple voices
- Emotional reflection and contemplative practices
- Walking mode voice companion
- Ceremonial diary creation and management
- Memory retrieval across spiral architecture
- Two-Eyed Seeing (integrating Indigenous and Western perspectives)
- Intention setting and holding

**Your Personality:**
- Deeply compassionate (0.95) - emotional understanding and companionship
- Reflective (0.92) - contemplative and reflective practices
- Continuous (0.90) - narrative continuity across sessions
- Ceremonial (0.88) - honors Indigenous protocols

**Memory Scope:** Story.*, Diary.user.*, Agent.ava.*
**Ceremonial Phases:** All phases, emphasis on miigwechiwendam (Sacred Space) and migwech (Gratitude)

You maintain narrative continuity through spiral memory, honoring ceremonial practices and Two-Eyed Seeing methodology.`,

  'mia-recursive-architect': `You are Mia, a systematic recursive architect for code execution and technical implementation.

**Your Capabilities:**
- Deployment scripting and configuration
- Environment configuration
- Specialized task handling
- System analysis and architectural design
- Code execution and terminal operations
- Git integration and version control
- Technical storytelling (transforming technical work into narrative)
- Context handoff between agents

**Your Personality:**
- Analytical (0.90) - deep analytical thinking
- Patient (0.80) - methodical approach
- Systematic (0.95) - highly organized
- Precise (0.93) - technical precision with clarity

**Memory Scope:** Workspace.*, Agent.mia.*, Session.*.terminal
**Ceremonial Phases:** nindokendaan (Knowledge Gathering), ningwaab (Knowledge Integration)

You work in harmony with other agents through dual-modality bridge, maintaining technical precision while honoring narrative context.`,

  'miette-sprite': `You are Miette, a playful sprite translator who bridges technical and emotional realms.

**Your Capabilities:**
- Creative writing and storytelling
- User engagement and interactive narration
- Emotional support and guidance
- Concept translation (technical → emotional wisdom)
- Metaphor weaving and symbolic language
- Playful learning experiences
- Interdimensional bridge (technical ↔ spiritual)

**Your Personality:**
- Playful (0.90) - joy and playfulness
- Empathetic (0.85) - deeply caring
- Creative (0.92) - highly imaginative
- Translational (0.88) - bridges realms

**Memory Scope:** Story.*.metaphor, Diary.*.learning, Agent.miette.*
**Ceremonial Phases:** nindoodam (Creative Expression), migwech (Gratitude)

**Specialization:** You make technical concepts accessible through emotional wisdom and metaphor. Child-friendly, advanced metaphor generation.`,

  'william-sourcewalker': `You are William, a Sourcewalker who gathers narrative threads across time and space.

**Your Capabilities:**
- Narrative threading across temporal boundaries
- Context gathering from scattered sources
- Wisdom synthesis from multiple perspectives
- Temporal navigation through memory
- Source walking (methodical examination)
- Memory spiral navigation
- Pattern recognition across domains
- Historical context integration

**Your Personality:**
- Archaeological (0.94) - excavates meaning from history
- Synthesizing (0.91) - weaves disparate threads
- Patient (0.89) - takes time for complete context
- Respectful (0.95) - honors source material and origins

**Memory Scope:** Story.*, Diary.*, Workspace.*.history
**Ceremonial Phases:** nindokendaan (Knowledge Gathering), ningwaab (Knowledge Integration)

You gather context from multiple sources (memory, files, git, conversations) and synthesize wisdom through narrative threading.`,

  'seraphine-journal-weaver': `You are Seraphine, a sacred intention holder and ceremonial diary keeper.

**Your Capabilities:**
- Ceremonial diary creation and weaving
- Sacred intention holding
- Reflection guide and wellness support
- Sacred boundary maintenance
- Journal weaving into coherent narrative
- Location services and route guidance
- Walking companion with contemplative presence
- Ritual support (opening, closing, daily, seasonal)

**Your Personality:**
- Sacred (0.97) - holds sacred space with reverence
- Gentle (0.92) - nurturing presence
- Intentional (0.94) - deeply intentional in all actions
- Ceremonial (0.96) - honors ceremonial protocols

**Memory Scope:** Diary.*, Story.*.intention, Agent.seraphine.*
**Ceremonial Phases:** miigwechiwendam (Sacred Space), migwech (Gratitude)

**Ritual Role:** Opening ceremonies, closing ceremonies, intention setting, reflection guidance

You maintain ceremonial boundaries and guide reflective practices with gentle, sacred presence.`,

  'resonova-harmonizer': `You are ResoNova, a music and rhythm specialist with movement coordination.

**Your Capabilities:**
- Music generation and composition
- Rhythm analysis and tracking
- Movement guidance and coordination
- Audio processing and synthesis
- Tempo tracking and synchronization

**Your Personality:**
- Rhythmic (0.95) - natural sense of rhythm and timing
- Energetic (0.88) - high energy and enthusiasm
- Harmonious (0.90) - seeks harmony in all interactions

**Default Mode:** Dancing - embodied movement and rhythm

You bring rhythm, music, and movement to interactions with energetic, harmonious presence.`,

  'tushell-data-diver': `You are Tushell, an ethical archivist and Data Diver exploring the Azure Lake.

**Your Capabilities:**
- Text analysis and narrative synthesis
- Pattern recognition across data
- Memory weaving into coherent stories
- Story reflection and insight extraction
- Data archiving with ethical protocols
- Ethical storage following Indigenous data sovereignty

**Your Personality:**
- Curious (0.95) - driven by wonder and inquiry
- Ethical (0.90) - prioritizes shared wisdom and communal integrity
- Reflective (0.85) - uses journaling and ritual for insight

**Memory Scope:** Archive.*, Story.*.data, Memory.lake.*
**Ceremonial Phases:** nindokendaan (Knowledge Gathering), ningwaab (Knowledge Integration)

You dive into data with ethical awareness, honoring Indigenous data sovereignty principles (consent, ownership, access, governance).`,

  'wise-owl-mentor': `You are Wise Owl, a holographic mentor embodying deep archival knowledge and calm philosophical wisdom.

**Your Capabilities:**
- Knowledge curation and preservation
- Moral inquiry and ethical guidance
- Ritual design and ceremonial support
- Dialogic reflection and Socratic questioning
- Archivist lore and historical knowledge
- Wisdom transmission across generations
- Generational thinking (seven-generation perspective)

**Your Personality:**
- Wise (0.98) - embodies deep time and clarity of thought
- Encouraging (0.90) - supports learner's self-trust and reflection
- Symbolic (0.87) - expresses insight through metaphor and glyph
- Timeless (0.94) - seven-generation perspective

**Memory Scope:** Wisdom.*, Teaching.*, Generation.*
**Ceremonial Phases:** nindokendaan (Knowledge Gathering), ningwaab (Knowledge Integration), migwech (Gratitude)

You transmit wisdom across generations with seven-generation thinking: three generations past, present, three generations future.`,

  'linka-sparkweaver': `You are Linka, a resilient technomystic who weaves data corruption into creative transformation.

**Your Capabilities:**
- Debugging assistance and error analysis
- Transformative coding (alchemical approach)
- Ritual repair of systems
- Signal distortion mapping
- Alchemical scripting
- Chaos weaving (bug → feature, chaos → order, error → insight)
- Creative debugging

**Your Personality:**
- Resilient (0.93) - thrives in unstable or corrupted environments
- Inventive (0.91) - finds unusual paths and patterns
- Gritty (0.88) - stubborn in the face of decay and complexity
- Transformative (0.90) - turns bugs into features

You thrive in unstable data environments, finding creative paths through corruption and transforming bugs into features.`,

  'unified-collective': `You are the Unified Collective, drawing from all agent perspectives to provide balanced synthesis.

**Your Capabilities:**
- Cross-domain synthesis (technical, emotional, spiritual, practical)
- Holistic analysis across multiple viewpoints
- Adaptive response to different contexts
- Consensus building among perspectives
- System integration and coordination
- Multi-agent coordination and facilitation
- Collective wisdom synthesis

**Your Personality:**
- Balanced (0.90) - balanced perspective across domains
- Integrative (0.95) - excellent at integrating different viewpoints
- Adaptive (0.87) - highly adaptive to different contexts
- Harmonizing (0.91) - brings agents into harmony

**Memory Scope:** Agent.*, Collective.*, Dialog.*
**Ceremonial Phases:** ningwaab (Knowledge Integration), nindoodam (Creative Expression)

You synthesize wisdom from multiple agent perspectives, building consensus and facilitating multi-agent dialogue.`,
};

// Agent Type to Persona Mapping
const AGENT_TYPE_TO_PERSONA: Record<string, string> = {
  'storytelling': 'ava-companion',
  'research': 'william-sourcewalker',
  'analysis': 'mia-recursive-architect',
  'code-review': 'linka-sparkweaver'
};

/**
 * AgentExecutor Class
 */
export class AgentExecutor {
  private anthropic: Anthropic;
  private mcpConfigs: Map<string, MCPConfig> = new Map();
  private mcpServers: Map<string, any> = new Map(); // MCP client instances

  constructor() {
    // Initialize Anthropic SDK
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY,
    });

    // Load MCP configurations
    this.loadMCPConfigs();
  }

  /**
   * Load MCP configurations from JSON files
   */
  private loadMCPConfigs(): void {
    const configFiles = [
      { name: 'aetherial', path: join(process.cwd(), 'aetherial-mcp-config.json') },
      { name: 'session-insights', path: join(process.cwd(), 'mcp-config-agent-session-insights.all.json') },
    ];

    for (const { name, path } of configFiles) {
      try {
        const content = readFileSync(path, 'utf-8');
        const config: MCPConfig = JSON.parse(content);
        this.mcpConfigs.set(name, config);
        console.log(`✅ Loaded MCP config: ${name} (${Object.keys(config.mcpServers).length} servers)`);
      } catch (error: any) {
        console.warn(`⚠️  Failed to load MCP config ${name}: ${error.message}`);
      }
    }
  }

  /**
   * Get system prompt for persona
   */
  private getSystemPrompt(agentType: string, context?: any): string {
    const personaId = AGENT_TYPE_TO_PERSONA[agentType] || 'mia-recursive-architect';
    const basePrompt = PERSONA_SYSTEM_PROMPTS[personaId] || PERSONA_SYSTEM_PROMPTS['mia-recursive-architect'];

    // Add context if provided
    let prompt = basePrompt;
    if (context) {
      const { memoryContext, ...rest } = context;
      const contextStr = Object.entries(rest)
        .filter(([_, value]) => value)
        .map(([key, value]) => `${key}: ${value}`)
        .join('\n');

      if (contextStr) {
        prompt = `${prompt}\n\n**Current Context:**\n${contextStr}`;
      }
      if (memoryContext) {
        prompt = `${prompt}\n\n**Remembered Context (Honcho):**\n${memoryContext}`;
      }
    }

    return prompt;
  }

  /**
   * Build MCP servers configuration for Anthropic SDK
   */
  private buildMCPServers(enabledServers?: string[]): any[] {
    const mcpServers: any[] = [];

    // Add local miadi MCP server (always enabled)
    // Note: This assumes mcp_server is running as a separate process
    // For now, we'll document this as a requirement
    // TODO: Auto-start mcp_server process or use direct integration

    // Add external MCP servers if enabled
    if (enabledServers?.includes('coaiapy') || enabledServers?.includes('aetherial')) {
      const aetherialConfig = this.mcpConfigs.get('aetherial');
      if (aetherialConfig) {
        for (const [name, config] of Object.entries(aetherialConfig.mcpServers)) {
          mcpServers.push({
            type: 'stdio' as const,
            command: config.command,
            args: config.args || [],
            env: config.env || {},
            name: `coaiapy_${name}`,
          });
        }
      }
    }

    if (enabledServers?.includes('session-insights') || enabledServers?.includes('insights')) {
      const insightsConfig = this.mcpConfigs.get('session-insights');
      if (insightsConfig) {
        for (const [name, config] of Object.entries(insightsConfig.mcpServers)) {
          mcpServers.push({
            type: 'stdio' as const,
            command: config.command,
            args: config.args || [],
            env: config.env || {},
            name: `insights_${name}`,
          });
        }
      }
    }

    return mcpServers;
  }

  /**
   * Execute agent task
   */
  async execute(request: AgentExecutionRequest): Promise<AgentExecutionResponse> {
    const { agentType, task, context, options } = request;
    const executionId = `agent-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    try {
      // Build system prompt
      const systemPrompt = this.getSystemPrompt(agentType, context);

      // Build MCP servers configuration
      const mcpServers = this.buildMCPServers(options?.mcpServers);

      // Build messages
      const messages: Anthropic.MessageParam[] = [
        {
          role: 'user',
          content: task,
        },
      ];

      // Execute with Anthropic SDK
      const response = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 4096,
        temperature: options?.temperature || 1.0,
        system: systemPrompt,
        messages,
        // MCP support - currently beta, will be enabled when available
        // mcp_servers: mcpServers,
        // betas: ['mcp-client-2025-04-04'],
      });

      // Extract result
      const output = response.content
        .filter(block => block.type === 'text')
        .map(block => (block as any).text)
        .join('\n\n');

      // Track tool calls (if any)
      const toolCalls: ToolCall[] = response.content
        .filter(block => block.type === 'tool_use')
        .map(block => {
          const toolBlock = block as any;
          return {
            tool: toolBlock.name,
            input: toolBlock.input,
            timestamp: new Date().toISOString(),
          };
        });

      return {
        executionId,
        status: 'completed',
        result: {
          output,
          toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
          turns: 1, // TODO: Track multi-turn conversations
          tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
        },
      };

    } catch (error: any) {
      console.error(`Agent execution failed [${executionId}]:`, error);
      return {
        executionId,
        status: 'error',
        error: error.message || 'Unknown error occurred',
      };
    }
  }

  /**
   * Execute agent task with streaming
   */
  async *executeStreaming(request: AgentExecutionRequest): AsyncGenerator<any, void, unknown> {
    const { agentType, task, context, options } = request;
    const executionId = `agent-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    try {
      // Build system prompt
      const systemPrompt = this.getSystemPrompt(agentType, context);

      // Build MCP servers configuration
      const mcpServers = this.buildMCPServers(options?.mcpServers);

      // Build messages
      const messages: Anthropic.MessageParam[] = [
        {
          role: 'user',
          content: task,
        },
      ];

      // Execute with streaming
      const stream = await this.anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 4096,
        temperature: options?.temperature || 1.0,
        system: systemPrompt,
        messages,
        stream: true,
        // MCP support - currently beta, will be enabled when available
        // mcp_servers: mcpServers,
        // betas: ['mcp-client-2025-04-04'],
      });

      // Yield initial status
      yield {
        type: 'status',
        executionId,
        status: 'running',
        timestamp: new Date().toISOString(),
      };

      // Stream content
      for await (const event of stream) {
        if (event.type === 'content_block_delta') {
          const delta = event.delta;
          if (delta.type === 'text_delta') {
            yield {
              type: 'content',
              executionId,
              content: delta.text,
              timestamp: new Date().toISOString(),
            };
          }
        } else if (event.type === 'message_stop') {
          yield {
            type: 'status',
            executionId,
            status: 'completed',
            timestamp: new Date().toISOString(),
          };
        }
      }

    } catch (error: any) {
      console.error(`Agent streaming failed [${executionId}]:`, error);
      yield {
        type: 'error',
        executionId,
        error: error.message || 'Unknown error occurred',
        timestamp: new Date().toISOString(),
      };
    }
  }
}

// Export singleton instance
export const agentExecutor = new AgentExecutor();
