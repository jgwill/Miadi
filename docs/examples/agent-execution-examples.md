# Agent Execution API - Complete Examples

Real-world usage examples for the Agent Execution API.

## Example 1: Storytelling Agent Integration

### Generate Character Backstory

\`\`\`typescript
// app/storytelling/components/CharacterGenerator.tsx
'use client';

import { useState } from 'react';

export function CharacterGenerator() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function generateCharacter(prompt: string) {
    setLoading(true);
    try {
      const response = await fetch('/api/agent/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentType: 'storytelling',
          task: `Generate a detailed character profile: ${prompt}`,
          options: {
            maxTurns: 8,
            temperature: 1.2,
            allowedTools: ['Read', 'Write']
          }
        })
      });

      const data = await response.json();
      setResult(data.result);
    } catch (error) {
      console.error('Character generation failed:', error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="character-generator">
      <h2>AI Character Generator</h2>
      <button
        onClick={() => generateCharacter('a mysterious wizard in a cyberpunk setting')}
        disabled={loading}
      >
        {loading ? 'Generating...' : 'Generate Character'}
      </button>
      {result && (
        <div className="result">
          <h3>Generated Character</h3>
          <pre>{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
\`\`\`

## Example 2: Research Agent with Streaming

### Two-Eyed Seeing Research

\`\`\`typescript
// app/research/components/ResearchAgent.tsx
'use client';

import { useState, useEffect } from 'react';

export function ResearchAgent() {
  const [executionId, setExecutionId] = useState<string | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [result, setResult] = useState<any>(null);

  async function startResearch(query: string) {
    // Start execution with streaming
    const response = await fetch('/api/agent/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentType: 'research',
        task: query,
        streaming: true,
        options: {
          maxTurns: 15,
          allowedTools: ['Read', 'WebSearch', 'Grep']
        }
      })
    });

    const data = await response.json();
    setExecutionId(data.executionId);
  }

  useEffect(() => {
    if (!executionId) return;

    // Connect to SSE stream
    const eventSource = new EventSource(`/api/agent/stream/${executionId}`);

    eventSource.addEventListener('message', (event) => {
      const data = JSON.parse(event.data);
      setEvents(prev => [...prev, data]);

      if (data.type === 'result') {
        setResult(data.result);
        eventSource.close();
      }
    });

    eventSource.addEventListener('error', (error) => {
      console.error('Stream error:', error);
      eventSource.close();
    });

    return () => eventSource.close();
  }, [executionId]);

  return (
    <div className="research-agent">
      <h2>Research Agent</h2>
      <button onClick={() => startResearch('Research authentication patterns with Indigenous and Western perspectives')}>
        Start Research
      </button>

      <div className="events">
        <h3>Events</h3>
        {events.map((event, i) => (
          <div key={i} className="event">
            <strong>{event.type}</strong>: {JSON.stringify(event)}
          </div>
        ))}
      </div>

      {result && (
        <div className="result">
          <h3>Research Complete</h3>
          <div dangerouslySetInnerHTML={{ __html: result.output }} />
        </div>
      )}
    </div>
  );
}
\`\`\`

## Example 3: Code Review Agent

### Security Analysis

\`\`\`typescript
// app/tools/components/CodeReviewer.tsx
'use client';

import { useState } from 'react';

export function CodeReviewer() {
  const [reviewing, setReviewing] = useState(false);
  const [findings, setFindings] = useState<any>(null);

  async function reviewCode(filepath: string) {
    setReviewing(true);
    try {
      const response = await fetch('/api/agent/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentType: 'code-review',
          task: `Review security and best practices in ${filepath}`,
          options: {
            maxTurns: 10,
            allowedTools: ['Read', 'Grep', 'Bash']
          }
        })
      });

      const data = await response.json();
      setFindings(data.result);
    } catch (error) {
      console.error('Code review failed:', error);
    } finally {
      setReviewing(false);
    }
  }

  return (
    <div className="code-reviewer">
      <h2>AI Code Reviewer</h2>
      <button
        onClick={() => reviewCode('app/api/auth/route.ts')}
        disabled={reviewing}
      >
        {reviewing ? 'Reviewing...' : 'Review Authentication Code'}
      </button>
      {findings && (
        <div className="findings">
          <h3>Review Findings</h3>
          <ul>
            {findings.issues?.map((issue: any, i: number) => (
              <li key={i}>
                <strong>{issue.severity}</strong>: {issue.description}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
\`\`\`

## Example 4: Analysis Agent with Spiral Memory

### Pattern Analysis

\`\`\`typescript
// lib/services/patternAnalysis.ts

export async function analyzeStoryPatterns(storyId: string) {
  const response = await fetch('/api/agent/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentType: 'analysis',
      task: 'Analyze narrative patterns and themes in story',
      context: {
        storyId,
        spiralKey: `Story.${storyId}.patterns`
      },
      options: {
        maxTurns: 12,
        allowedTools: ['Read', 'Grep']
      }
    })
  });

  const result = await response.json();

  // Store analysis in spiral memory
  await fetch('/api/memory/spiral', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: `Story.${storyId}.analysis`,
      value: result.result,
      metadata: {
        executionId: result.executionId,
        analyzedAt: new Date().toISOString()
      }
    })
  });

  return result.result;
}

// Usage in component
export function StoryAnalysis({ storyId }: { storyId: string }) {
  const [analysis, setAnalysis] = useState<any>(null);

  async function runAnalysis() {
    const result = await analyzeStoryPatterns(storyId);
    setAnalysis(result);
  }

  return (
    <div>
      <button onClick={runAnalysis}>Analyze Story</button>
      {analysis && (
        <div>
          <h3>Patterns Identified</h3>
          <pre>{JSON.stringify(analysis, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
\`\`\`

## Example 5: Multi-Agent Coordination

### Parallel Agent Execution

\`\`\`typescript
// lib/services/multiAgent.ts

export async function coordinateMultipleAgents(storyId: string) {
  // Execute 3 agents in parallel
  const tasks = [
    {
      agentType: 'storytelling',
      task: 'Enhance dialogue in current scene',
      context: { storyId }
    },
    {
      agentType: 'analysis',
      task: 'Analyze pacing and structure',
      context: { storyId }
    },
    {
      agentType: 'research',
      task: 'Research historical accuracy for period details',
      context: { storyId }
    }
  ];

  const executions = await Promise.all(
    tasks.map(task =>
      fetch('/api/agent/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...task,
          streaming: true
        })
      }).then(r => r.json())
    )
  );

  // Poll for all results
  const results = await Promise.all(
    executions.map(exec =>
      pollUntilComplete(exec.executionId)
    )
  );

  return {
    dialogue: results[0],
    analysis: results[1],
    research: results[2]
  };
}

async function pollUntilComplete(executionId: string) {
  let attempts = 0;
  const maxAttempts = 30;

  while (attempts < maxAttempts) {
    const response = await fetch(`/api/agent/status/${executionId}`);
    const status = await response.json();

    if (status.status === 'completed') {
      return status.result;
    }

    if (status.status === 'error') {
      throw new Error(status.error);
    }

    await new Promise(resolve => setTimeout(resolve, 2000));
    attempts++;
  }

  throw new Error('Polling timeout');
}
\`\`\`

## Example 6: Python Integration

### CLI Tool for Agent Execution

\`\`\`python
#!/usr/bin/env python3
"""
Miadi-46 Agent CLI
Execute agents from command line
"""

import requests
import sys
import json
import time

API_BASE = "http://localhost:3333/api/agent"

def execute_agent(agent_type: str, task: str, streaming: bool = False):
    """Execute an agent task"""
    response = requests.post(f"{API_BASE}/execute", json={
        "agentType": agent_type,
        "task": task,
        "streaming": streaming
    })

    if not response.ok:
        print(f"Error: {response.json()}")
        sys.exit(1)

    data = response.json()

    if streaming:
        # Poll for result
        execution_id = data["executionId"]
        print(f"Execution ID: {execution_id}")
        print("Waiting for result...")

        result = poll_status(execution_id)
        return result
    else:
        return data["result"]

def poll_status(execution_id: str, max_attempts: int = 30):
    """Poll for execution status"""
    attempts = 0

    while attempts < max_attempts:
        response = requests.get(f"{API_BASE}/status/{execution_id}")
        status = response.json()

        print(f"Status: {status['status']}")

        if status["status"] == "completed":
            return status["result"]

        if status["status"] == "error":
            raise Exception(status.get("error"))

        time.sleep(2)
        attempts += 1

    raise Exception("Polling timeout")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python agent_cli.py <agent_type> <task>")
        print("Example: python agent_cli.py storytelling 'Create a character'")
        sys.exit(1)

    agent_type = sys.argv[1]
    task = " ".join(sys.argv[2:])

    print(f"Executing {agent_type} agent...")
    result = execute_agent(agent_type, task)

    print("\nResult:")
    print(json.dumps(result, indent=2))
\`\`\`

### Usage

\`\`\`bash
# Execute storytelling agent
python agent_cli.py storytelling "Generate a fantasy kingdom with three regions"

# Execute research agent
python agent_cli.py research "Research narrative structures in epic poetry"

# Execute analysis agent
python agent_cli.py analysis "Analyze writing patterns in spiral memory"

# Execute code review agent
python agent_cli.py code-review "Review security in authentication module"
\`\`\`

## Example 7: Bash Automation

### Automated Story Generation Pipeline

\`\`\`bash
#!/bin/bash
# story-pipeline.sh - Automated story generation workflow

API_BASE="http://localhost:3333/api/agent"

echo "🎭 Story Generation Pipeline Starting..."

# Step 1: Generate character
echo "1️⃣ Generating character..."
CHAR_RESULT=$(curl -s -X POST $API_BASE/execute \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "storytelling",
    "task": "Create a protagonist for a sci-fi thriller"
  }')

EXECUTION_ID=$(echo $CHAR_RESULT | jq -r '.executionId')
echo "Execution ID: $EXECUTION_ID"

# Step 2: Generate world
echo "2️⃣ Generating world..."
WORLD_RESULT=$(curl -s -X POST $API_BASE/execute \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "storytelling",
    "task": "Create a futuristic Mars colony setting"
  }')

# Step 3: Generate plot
echo "3️⃣ Generating plot..."
PLOT_RESULT=$(curl -s -X POST $API_BASE/execute \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "storytelling",
    "task": "Create a mystery plot with political intrigue"
  }')

echo "✅ Story pipeline complete!"
echo "Check results in Miadi-46 spiral memory"
\`\`\`

---

## Integration Patterns

### With Ceremonial Diary

\`\`\`typescript
async function recordAgentExecution(executionId: string, result: any) {
  await fetch('/api/ceremonial-diary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phase: 'nindoodam', // Creative Expression
      content: `Agent execution ${executionId} completed`,
      metadata: {
        executionId,
        agentType: result.agentType,
        toolsUsed: result.toolsUsed,
        duration: result.duration
      }
    })
  });
}
\`\`\`

### With Spiral Memory

\`\`\`typescript
async function storeAgentResultInSpiral(executionId: string, result: any) {
  await fetch('/api/memory/spiral', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: `Agent.Execution.${executionId}`,
      value: result,
      metadata: {
        timestamp: new Date().toISOString(),
        agentType: result.agentType
      }
    })
  });
}
\`\`\`

---

**See also**:
- [Agent Execution API Documentation](./agent-execution-api.md)
- [Claude Agent SDK Guide](/docs/sdk-claude/)
- [Multi-Agent Coordination Patterns](/docs/patterns/multi-agent.md)
