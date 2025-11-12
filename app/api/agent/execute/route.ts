import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import { kv } from '@vercel/kv';

/**
 * Agent Execution API
 *
 * Allows agents to execute tasks on the server using Claude Agent SDK
 *
 * POST /api/agent/execute
 *
 * Request Body:
 * {
 *   "agentType": "storytelling" | "research" | "analysis" | "code-review",
 *   "task": "Description of the task to execute",
 *   "context": {
 *     "storyId": "optional story ID for context",
 *     "diaryId": "optional diary entry ID",
 *     "spiralKey": "optional spiral memory key"
 *   },
 *   "streaming": boolean (default: false),
 *   "options": {
 *     "maxTurns": number (default: 10),
 *     "temperature": number (default: 1.0),
 *     "allowedTools": string[] (default: ["Read", "Write", "Bash", "Grep"])
 *   }
 * }
 *
 * Response:
 * {
 *   "executionId": "uuid",
 *   "status": "pending" | "running" | "completed" | "error",
 *   "result": { ... } (when completed),
 *   "error": "..." (if error),
 *   "streamUrl": "/api/agent/stream/{executionId}" (if streaming)
 * }
 */

interface AgentExecutionRequest {
  agentType: 'storytelling' | 'research' | 'analysis' | 'code-review';
  task: string;
  context?: {
    storyId?: string;
    diaryId?: string;
    spiralKey?: string;
  };
  streaming?: boolean;
  options?: {
    maxTurns?: number;
    temperature?: number;
    allowedTools?: string[];
  };
}

interface AgentExecutionResponse {
  executionId: string;
  status: 'pending' | 'running' | 'completed' | 'error';
  result?: any;
  error?: string;
  streamUrl?: string;
}

// Agent system prompts by type
const AGENT_SYSTEM_PROMPTS = {
  storytelling: `You are a creative storytelling assistant specializing in narrative generation.
You help users develop characters, plot points, world-building elements, and dialogue.
You integrate with the storytelling API and spiral memory system to maintain narrative continuity.
Always honor the ceremonial phases and Two-Eyed Seeing framework.`,

  research: `You are a research assistant using the RAG (Research and Generate) system.
You conduct deep research using Two-Eyed Seeing methodology (Western + Indigenous perspectives).
You synthesize findings and store results in spiral memory and ceremonial diaries.
You cite sources and provide comprehensive analysis.`,

  analysis: `You are an analytical agent specialized in data analysis and pattern recognition.
You examine spiral memory patterns, diary entries, and story structures.
You provide insights, identify themes, and suggest improvements.
You operate within the ceremonial phase framework.`,

  'code-review': `You are a code review specialist examining code quality, security, and best practices.
You use Read, Grep, and analysis tools to examine code thoroughly.
You provide actionable feedback following RISE framework principles.
You document findings in a structured, creative-orientation manner.`
};

// Validate request
function validateRequest(body: any): AgentExecutionRequest | null {
  if (!body.agentType || !AGENT_SYSTEM_PROMPTS[body.agentType as keyof typeof AGENT_SYSTEM_PROMPTS]) {
    return null;
  }
  if (!body.task || typeof body.task !== 'string' || body.task.trim().length === 0) {
    return null;
  }
  return body as AgentExecutionRequest;
}

// Generate execution ID
function generateExecutionId(): string {
  return `agent-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

// Execute agent using Python SDK
async function executeAgent(
  executionId: string,
  agentType: string,
  task: string,
  context: any,
  options: any
): Promise<any> {
  return new Promise((resolve, reject) => {
    // Construct Python script invocation
    const pythonScript = `/src/sdk-claude/advanced_python_agent.py`;
    const systemPrompt = AGENT_SYSTEM_PROMPTS[agentType as keyof typeof AGENT_SYSTEM_PROMPTS];

    // Build context string for Python agent
    const contextStr = JSON.stringify(context || {});
    const optionsStr = JSON.stringify({
      max_turns: options?.maxTurns || 10,
      temperature: options?.temperature || 1.0,
      allowed_tools: options?.allowedTools || ['Read', 'Write', 'Bash', 'Grep']
    });

    // Spawn Python process
    const pythonProcess = spawn('python3', [
      pythonScript,
      '--execution-id', executionId,
      '--agent-type', agentType,
      '--system-prompt', systemPrompt,
      '--task', task,
      '--context', contextStr,
      '--options', optionsStr
    ]);

    let stdout = '';
    let stderr = '';

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    pythonProcess.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Agent execution failed: ${stderr}`));
      } else {
        try {
          const result = JSON.parse(stdout);
          resolve(result);
        } catch (e) {
          resolve({ output: stdout, raw: true });
        }
      }
    });

    pythonProcess.on('error', (error) => {
      reject(error);
    });
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedRequest = validateRequest(body);

    if (!validatedRequest) {
      return NextResponse.json(
        { error: 'Invalid request. Required: agentType, task' },
        { status: 400 }
      );
    }

    const executionId = generateExecutionId();
    const { agentType, task, context, streaming, options } = validatedRequest;

    // Store execution metadata in Redis
    await kv.set(`Agent.Execution.${executionId}`, JSON.stringify({
      executionId,
      agentType,
      task,
      context,
      status: 'pending',
      createdAt: new Date().toISOString(),
      streaming: streaming || false
    }), { ex: 3600 }); // Expire after 1 hour

    // If streaming requested, return stream URL immediately
    if (streaming) {
      // Start execution in background
      executeAgent(executionId, agentType, task, context, options)
        .then(async (result) => {
          await kv.set(`Agent.Result.${executionId}`, JSON.stringify({
            status: 'completed',
            result,
            completedAt: new Date().toISOString()
          }), { ex: 3600 });
        })
        .catch(async (error) => {
          await kv.set(`Agent.Result.${executionId}`, JSON.stringify({
            status: 'error',
            error: error.message,
            completedAt: new Date().toISOString()
          }), { ex: 3600 });
        });

      return NextResponse.json({
        executionId,
        status: 'pending',
        streamUrl: `/api/agent/stream/${executionId}`
      } as AgentExecutionResponse);
    }

    // Synchronous execution
    try {
      await kv.set(`Agent.Execution.${executionId}`, JSON.stringify({
        executionId,
        agentType,
        task,
        context,
        status: 'running',
        startedAt: new Date().toISOString()
      }), { ex: 3600 });

      const result = await executeAgent(executionId, agentType, task, context, options);

      await kv.set(`Agent.Result.${executionId}`, JSON.stringify({
        status: 'completed',
        result,
        completedAt: new Date().toISOString()
      }), { ex: 3600 });

      return NextResponse.json({
        executionId,
        status: 'completed',
        result
      } as AgentExecutionResponse);

    } catch (error: any) {
      await kv.set(`Agent.Result.${executionId}`, JSON.stringify({
        status: 'error',
        error: error.message,
        completedAt: new Date().toISOString()
      }), { ex: 3600 });

      return NextResponse.json({
        executionId,
        status: 'error',
        error: error.message
      } as AgentExecutionResponse, { status: 500 });
    }

  } catch (error: any) {
    return NextResponse.json(
      { error: `Server error: ${error.message}` },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return NextResponse.json({
    message: 'Agent Execution API',
    version: '1.0.0',
    endpoints: {
      execute: 'POST /api/agent/execute',
      stream: 'GET /api/agent/stream/{executionId}',
      status: 'GET /api/agent/status/{executionId}'
    },
    agentTypes: Object.keys(AGENT_SYSTEM_PROMPTS),
    documentation: '/docs/apis/agent-execution.yml'
  });
}
