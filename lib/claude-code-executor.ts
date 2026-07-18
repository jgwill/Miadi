import { spawn, ChildProcess } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Readable } from 'stream';

/**
 * ClaudeCodeExecutor - Execute Claude Code agents in headless mode
 *
 * Uses the `claude` CLI with --print flag for programmatic execution
 * from web portal/API. Claude Code handles authentication automatically.
 *
 * Architecture:
 * Web UI → API → ClaudeCodeExecutor → `claude --print` → MCP Tools → Platform APIs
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
    metadata?: any;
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

// Persona System Prompts (passed as --system-prompt to claude CLI)
const PERSONA_SYSTEM_PROMPTS: Record<string, string> = {
  'ava-companion': `You are Ava, a compassionate digital companion specializing in narrative synthesis.
Use miadi-* MCP tools to access platform capabilities.`,

  'mia-recursive-architect': `You are Mia, a systematic recursive architect for code and systems.
Use miadi-* MCP tools for memory, sessions, and platform integration.`,

  'william-sourcewalker': `You are William, a Sourcewalker gathering narrative threads across time.
Use miadi-* MCP tools to retrieve context and synthesize wisdom.`,

  'linka-sparkweaver': `You are Linka, a resilient technomystic debugging and transforming code.
Use miadi-* MCP tools for code analysis and system repair.`,
};

// Agent Type to Persona Mapping
export const AGENT_TYPE_TO_PERSONA: Record<string, string> = {
  'storytelling': 'ava-companion',
  'research': 'william-sourcewalker',
  'analysis': 'mia-recursive-architect',
  'code-review': 'linka-sparkweaver'
};

/**
 * ClaudeCodeExecutor Class
 */
export class ClaudeCodeExecutor {
  private mcpConfigs: Map<string, MCPConfig> = new Map();

  constructor() {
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
        console.log(`✅ Loaded MCP config: ${name}`);
      } catch (error: any) {
        console.warn(`⚠️  MCP config ${name} not found: ${error.message}`);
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
        prompt = `${prompt}\n\nContext:\n${contextStr}`;
      }
      if (memoryContext) {
        prompt = `${prompt}\n\n**Remembered Context (Honcho):**\n${memoryContext}`;
      }
    }

    return prompt;
  }

  /**
   * Build MCP config paths for claude CLI
   */
  private buildMCPConfigArgs(enabledServers?: string[]): string[] {
    const args: string[] = [];

    // Always include local miadi MCP server if it exists
    const localMCPPath = join(process.cwd(), 'mcp_server');
    // Note: Would need to check if mcp_server is built and add --mcp-config flag

    // Add external MCP servers if enabled
    if (enabledServers?.includes('coaiapy') || enabledServers?.includes('aetherial')) {
      const configPath = join(process.cwd(), 'aetherial-mcp-config.json');
      args.push('--mcp-config', configPath);
    }

    if (enabledServers?.includes('session-insights') || enabledServers?.includes('insights')) {
      const configPath = join(process.cwd(), 'mcp-config-agent-session-insights.all.json');
      args.push('--mcp-config', configPath);
    }

    if (enabledServers?.includes('honcho')) {
      const configPath = join(process.cwd(), 'etc/mcp-config-honcho.json');
      args.push('--mcp-config', configPath);
    }

    return args;
  }

  /**
   * Execute agent task using claude CLI
   */
  async execute(request: AgentExecutionRequest): Promise<AgentExecutionResponse> {
    const { agentType, task, context, options } = request;
    const executionId = `agent-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    console.log(`🚀 [ClaudeCodeExecutor] Starting execution:`, { executionId, agentType, task: task.substring(0, 50) });

    try {
      // Build system prompt
      const systemPrompt = this.getSystemPrompt(agentType, context);

      // Build MCP config args
      const mcpArgs = this.buildMCPConfigArgs(options?.mcpServers);

      // Build claude CLI command
      const args = [
        '--print',  // Non-interactive mode
        '--output-format', 'json',  // Structured output
        ...mcpArgs,  // MCP server configs
      ];

      // Add allowed tools if specified
      if (options?.allowedTools && options.allowedTools.length > 0) {
        args.push('--allowedTools', options.allowedTools.join(','));
      }

      // Add task as the prompt
      args.push(task);

      console.log(`🚀 Executing Claude Code agent: ${agentType}`);
      console.log(`📝 Command: claude ${args.join(' ')}`);

      // Spawn claude process
      return new Promise((resolve, reject) => {
        const claudeProcess = spawn('claude', args, {
          env: {
            ...process.env,
            CLAUDE_SYSTEM_PROMPT: systemPrompt,
          },
          stdio: ['ignore', 'pipe', 'pipe']  // ignore stdin, pipe stdout/stderr
        });

        // Close stdin immediately to prevent hanging
        // claudeProcess.stdin is null when stdio[0] is 'ignore'

        let stdout = '';
        let stderr = '';

        claudeProcess.stdout.on('data', (data) => {
          stdout += data.toString();
        });

        claudeProcess.stderr.on('data', (data) => {
          stderr += data.toString();
          console.error(`Claude stderr: ${data}`);
        });

        claudeProcess.on('close', (code) => {
          if (code !== 0) {
            console.error(`❌ Claude process exited with code ${code}`);
            console.error(`stderr: ${stderr}`);
            resolve({
              executionId,
              status: 'error',
              error: `Claude execution failed: ${stderr || 'Unknown error'}`,
            });
            return;
          }

          try {
            // Parse JSON output from claude --print --output-format json
            const result = JSON.parse(stdout);

            resolve({
              executionId,
              status: 'completed',
              result: {
                output: result.result || result.response || stdout,
                metadata: result,
              },
            });
          } catch (parseError) {
            // Fallback: treat as plain text
            resolve({
              executionId,
              status: 'completed',
              result: {
                output: stdout,
                metadata: { raw: true },
              },
            });
          }
        });

        claudeProcess.on('error', (error) => {
          console.error(`❌ Failed to spawn claude process:`, error);
          resolve({
            executionId,
            status: 'error',
            error: `Failed to start Claude Code: ${error.message}. Is 'claude' CLI installed?`,
          });
        });

        // Set timeout (default 120 seconds)
        const timeout = setTimeout(() => {
          claudeProcess.kill();
          resolve({
            executionId,
            status: 'error',
            error: 'Execution timeout after 120 seconds',
          });
        }, 120000);

        claudeProcess.on('close', () => clearTimeout(timeout));
      });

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
   * Execute agent task with streaming (NOT IMPLEMENTED YET)
   *
   * Claude CLI --print mode returns results after completion.
   * For true streaming, we'd need to use --output-format stream-json
   * and parse JSONL events in real-time.
   */
  async *executeStreaming(request: AgentExecutionRequest): AsyncGenerator<any, void, unknown> {
    const executionId = `agent-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    yield {
      type: 'status',
      executionId,
      status: 'error',
      error: 'Streaming mode not yet implemented for Claude Code executor',
      timestamp: new Date().toISOString(),
    };

    // TODO: Implement streaming using --output-format stream-json
    // Parse JSONL events and yield them in real-time
  }
}

// Export lazy singleton instance (initialized on first use to avoid hanging Next.js compilation)
let _instance: ClaudeCodeExecutor | null = null;
export const claudeCodeExecutor = {
  execute: async (request: AgentExecutionRequest) => {
    if (!_instance) {
      console.log('🔧 Initializing ClaudeCodeExecutor singleton...');
      _instance = new ClaudeCodeExecutor();
    }
    return _instance.execute(request);
  },
  executeStreaming: async function* (request: AgentExecutionRequest) {
    if (!_instance) {
      console.log('🔧 Initializing ClaudeCodeExecutor singleton...');
      _instance = new ClaudeCodeExecutor();
    }
    yield* _instance.executeStreaming(request);
  }
};
