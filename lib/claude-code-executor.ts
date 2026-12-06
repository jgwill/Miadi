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
  };
  streaming?: boolean;
  options?: {
    maxTurns?: number;
    temperature?: number;
    mcpServers?: string[]; // Which MCP servers to enable
  };
}

/**
 * The tool set handed to the spawned `claude` CLI. Decided here, on the server,
 * for every execution — it is deliberately **not** reachable from the request.
 *
 * `allowedTools` used to be a caller-supplied field, and the route documented
 * `["Read", "Write", "Bash", "Grep"]` as its default. A caller choosing their
 * own permissions is not a permission system; `Bash` in particular reduces the
 * whole endpoint to "run this shell command", which is the finding in
 * jgwill/Miadi#564 restated with extra steps.
 *
 * Read-only, filesystem-scoped: the four agent types this executor serves
 * (storytelling, research, analysis, code-review) are narrative and analysis
 * personas whose actual reach into the platform is the MCP servers, not the
 * filesystem. Nothing here needs to write a file or open a shell. When a future
 * agent type genuinely does, it gets its own entry and its own review — that
 * argument belongs in a diff, not in a request body.
 *
 * Ref: jgwill/Miadi#564
 */
const SERVER_ALLOWED_TOOLS = ['Read', 'Grep', 'Glob'] as const;

/**
 * Confinement flags. The list above only means something if the CLI is actually
 * held to it, and `--allowedTools` on its own does **not** hold it — measured,
 * not assumed, against the installed CLI:
 *
 *   claude --print --allowedTools Read,Grep,Glob   ← "run `id`"  → ran it
 *   + --setting-sources '' --tools Read,Grep,Glob  ← same prompt → "NO_BASH"
 *
 * `--allowedTools` is *pre-approval*, additive on top of whatever the settings
 * files already permit. The server runs as a human user whose
 * `~/.claude/settings.json` allow-list grants a wide set of `Bash(...)` rules,
 * and the spawned child inherits every one of them. An allowlist that a host
 * config can widen from underneath is decoration.
 *
 * So the confinement is three flags, each doing a distinct job:
 *
 *   --setting-sources ''   load no user/project/local settings — the child gets
 *                          no permission grants this file did not hand it
 *   --tools <list>         the *available* built-in set: Bash does not exist
 *   --allowedTools <list>  pre-approve exactly those, so `--print` never stalls
 *                          on a prompt no human is there to answer
 *
 * `--strict-mcp-config` follows the same principle for MCP servers: only the
 * ones passed explicitly via `--mcp-config`, never ambient host configuration.
 *
 * Ref: jgwill/Miadi#564
 */
function confinementArgs(): string[] {
  const tools = SERVER_ALLOWED_TOOLS.join(',');
  return [
    '--setting-sources', '',
    '--strict-mcp-config',
    '--tools', tools,
    '--allowedTools', tools,
  ];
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
const AGENT_TYPE_TO_PERSONA: Record<string, string> = {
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
        const content = readFileSync(/*turbopackIgnore: true*/ path, 'utf-8');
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
    if (context) {
      const contextStr = Object.entries(context)
        .filter(([_, value]) => value)
        .map(([key, value]) => `${key}: ${value}`)
        .join('\n');

      if (contextStr) {
        return `${basePrompt}\n\nContext:\n${contextStr}`;
      }
    }

    return basePrompt;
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

      // Confinement is fixed server-side and always applied. Unconditional on
      // purpose: absent flags are not "no tools", they are the CLI's own
      // defaults merged with the host's settings — which is exactly the
      // authority this endpoint must not hand out. Ref: jgwill/Miadi#564
      args.push(...confinementArgs());

      // The task goes over stdin, never as an argv entry. Two reasons, both
      // load-bearing:
      //
      //   1. `--allowedTools <tools...>` is variadic, so a trailing positional
      //      prompt is swallowed as one more tool name and the CLI exits with
      //      "Input must be provided either through stdin or as a prompt
      //      argument". Verified against the installed CLI.
      //   2. A task is caller text. As argv it is *parsed*: a task beginning
      //      with `--` becomes a flag to the very process meant to be confined
      //      by these flags. stdin has no such reading — it is only ever data.
      //
      // Ref: jgwill/Miadi#564
      console.log(`🚀 Executing Claude Code agent: ${agentType}`);
      console.log(`📝 Command: claude ${args.join(' ')} (prompt on stdin, ${task.length} chars)`);

      // Spawn claude process
      return new Promise((resolve, reject) => {
        const claudeProcess = spawn('claude', args, {
          env: {
            ...process.env,
            CLAUDE_SYSTEM_PROMPT: systemPrompt,
          },
          stdio: ['pipe', 'pipe', 'pipe']  // prompt in on stdin, stdout/stderr piped
        });

        // Hand the prompt over and close: --print reads stdin to EOF, so the
        // process hangs until this end() lands.
        claudeProcess.stdin.on('error', () => { /* child gone; 'close' reports it */ });
        claudeProcess.stdin.end(task);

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
