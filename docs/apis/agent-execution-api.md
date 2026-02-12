# Agent Execution API

Execute AI agent tasks on the server using Claude Agent SDK integration.

## Overview

This API enables agents to run complex tasks on the server, leveraging the Claude Agent SDK's capabilities for storytelling, research, analysis, and code review. The system integrates with Miadi-46's spiral memory, ceremonial diary, and storytelling APIs.

## Endpoints

### 1. Execute Agent Task

**POST** `/api/agent/execute`

Execute an agent task with specified type and context.

#### Request Body

\`\`\`json
{
  "agentType": "storytelling",
  "task": "Generate a character backstory for a warrior protagonist in a fantasy setting",
  "context": {
    "storyId": "story-123",
    "diaryId": "diary-456"
  },
  "streaming": false,
  "options": {
    "maxTurns": 10,
    "temperature": 1.0,
    "allowedTools": ["Read", "Write", "Grep"]
  }
}
\`\`\`

#### Agent Types

- **`storytelling`** - Creative narrative generation, character development, world-building
- **`research`** - RAG-based research with Two-Eyed Seeing methodology
- **`analysis`** - Pattern recognition, data analysis, insight generation
- **`code-review`** - Code quality, security, and best practices analysis

#### Context Options

\`\`\`typescript
context?: {
  storyId?: string;      // Link to existing story
  diaryId?: string;      // Link to diary entry
  spiralKey?: string;    // Access spiral memory context
}
\`\`\`

#### Options

\`\`\`typescript
options?: {
  maxTurns?: number;        // Max conversation turns (default: 10)
  temperature?: number;     // LLM temperature (default: 1.0)
  allowedTools?: string[];  // Tools agent can use (default: ["Read", "Write", "Bash", "Grep"])
}
\`\`\`

#### Response (Synchronous)

\`\`\`json
{
  "executionId": "agent-1730500000000-abc123",
  "status": "completed",
  "result": {
    "output": "Character backstory content...",
    "toolsUsed": ["Read", "Write"],
    "duration": 12.5,
    "metadata": {
      "turns": 4,
      "tokensUsed": 1234
    }
  }
}
\`\`\`

#### Response (Streaming)

\`\`\`json
{
  "executionId": "agent-1730500000000-abc123",
  "status": "pending",
  "streamUrl": "/api/agent/stream/agent-1730500000000-abc123"
}
\`\`\`

### 2. Stream Agent Results

**GET** `/api/agent/stream/{executionId}`

Subscribe to real-time updates using Server-Sent Events (SSE).

#### Event Types

**Connected**
\`\`\`json
{
  "type": "connected",
  "executionId": "agent-1730500000000-abc123",
  "timestamp": "2025-10-31T18:00:00.000Z"
}
\`\`\`

**Status Update**
\`\`\`json
{
  "type": "status",
  "status": "running",
  "timestamp": "2025-10-31T18:00:05.000Z"
}
\`\`\`

**Result (Complete)**
\`\`\`json
{
  "type": "result",
  "status": "completed",
  "result": {
    "output": "...",
    "toolsUsed": ["Read", "Write"],
    "duration": 12.5
  },
  "completedAt": "2025-10-31T18:00:15.000Z"
}
\`\`\`

**Error**
\`\`\`json
{
  "type": "error",
  "error": "Execution failed: ...",
  "status": "error"
}
\`\`\`

### 3. Check Agent Status

**GET** `/api/agent/status/{executionId}`

Poll execution status without streaming.

#### Response

\`\`\`json
{
  "executionId": "agent-1730500000000-abc123",
  "agentType": "storytelling",
  "task": "Generate character backstory...",
  "status": "completed",
  "result": {
    "output": "...",
    "toolsUsed": ["Read", "Write"],
    "duration": 12.5
  },
  "createdAt": "2025-10-31T18:00:00.000Z",
  "startedAt": "2025-10-31T18:00:01.000Z",
  "completedAt": "2025-10-31T18:00:15.000Z"
}
\`\`\`

## Usage Examples

### JavaScript/TypeScript

#### Synchronous Execution

\`\`\`typescript
async function executeStorytelling(task: string) {
  const response = await fetch('/api/agent/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentType: 'storytelling',
      task,
      streaming: false
    })
  });

  const result = await response.json();
  console.log('Result:', result.result.output);
  return result;
}

// Usage
const result = await executeStorytelling(
  'Create a protagonist for a cyberpunk story'
);
\`\`\`

#### Streaming Execution

\`\`\`typescript
async function executeWithStreaming(agentType: string, task: string) {
  // Start execution
  const response = await fetch('/api/agent/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentType,
      task,
      streaming: true
    })
  });

  const { executionId, streamUrl } = await response.json();

  // Connect to stream
  const eventSource = new EventSource(streamUrl);

  eventSource.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    console.log('Event:', data.type, data);

    if (data.type === 'result') {
      console.log('Final result:', data.result);
      eventSource.close();
    }
  });

  eventSource.addEventListener('error', (error) => {
    console.error('Stream error:', error);
    eventSource.close();
  });

  return executionId;
}

// Usage
await executeWithStreaming(
  'research',
  'Research authentication patterns with Two-Eyed Seeing approach'
);
\`\`\`

#### Polling Status

\`\`\`typescript
async function pollStatus(executionId: string) {
  const maxAttempts = 30;
  let attempts = 0;

  while (attempts < maxAttempts) {
    const response = await fetch(`/api/agent/status/${executionId}`);
    const status = await response.json();

    console.log(`Status: ${status.status}`);

    if (status.status === 'completed' || status.status === 'error') {
      return status;
    }

    await new Promise(resolve => setTimeout(resolve, 2000));
    attempts++;
  }

  throw new Error('Polling timeout');
}
\`\`\`

### Python

#### Synchronous Execution

\`\`\`python
import requests

def execute_agent(agent_type: str, task: str):
    response = requests.post('http://localhost:3333/api/agent/execute', json={
        'agentType': agent_type,
        'task': task,
        'streaming': False
    })

    result = response.json()
    if result['status'] == 'completed':
        print('Result:', result['result']['output'])
        return result
    else:
        print('Error:', result.get('error'))
        return None

# Usage
execute_agent(
    'storytelling',
    'Create a fantasy world with three kingdoms'
)
\`\`\`

#### Streaming with SSE Client

\`\`\`python
import requests
import json
from sseclient import SSEClient

def execute_with_streaming(agent_type: str, task: str):
    # Start execution
    response = requests.post('http://localhost:3333/api/agent/execute', json={
        'agentType': agent_type,
        'task': task,
        'streaming': True
    })

    data = response.json()
    execution_id = data['executionId']
    stream_url = f"http://localhost:3333{data['streamUrl']}"

    # Connect to stream
    messages = SSEClient(stream_url)

    for msg in messages:
        if msg.data:
            event = json.loads(msg.data)
            print(f"Event: {event['type']}")

            if event['type'] == 'result':
                print(f"Final result: {event['result']}")
                break

    return execution_id

# Usage
execute_with_streaming(
    'research',
    'Analyze spiral memory patterns for user story-123'
)
\`\`\`

### Bash/CLI

#### Using curl

\`\`\`bash
# Execute task
curl -X POST http://localhost:3333/api/agent/execute \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "code-review",
    "task": "Review security in authentication module",
    "options": {
      "allowedTools": ["Read", "Grep", "Bash"]
    }
  }'

# Check status
EXECUTION_ID="agent-1730500000000-abc123"
curl http://localhost:3333/api/agent/status/$EXECUTION_ID

# Stream results (using curl --no-buffer for SSE)
curl --no-buffer http://localhost:3333/api/agent/stream/$EXECUTION_ID
\`\`\`

## Integration with Miadi-46 Systems

### With Spiral Memory

\`\`\`typescript
const result = await fetch('/api/agent/execute', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    agentType: 'storytelling',
    task: 'Generate next chapter based on spiral memory context',
    context: {
      spiralKey: 'Story.MainPlot.Chapter5'
    }
  })
});
\`\`\`

### With Ceremonial Diary

\`\`\`typescript
const result = await fetch('/api/agent/execute', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    agentType: 'analysis',
    task: 'Analyze writing patterns from ceremonial diary',
    context: {
      diaryId: 'diary-20251031'
    }
  })
});
\`\`\`

### With RAG Research

\`\`\`typescript
const result = await fetch('/api/agent/execute', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    agentType: 'research',
    task: 'Research narrative structures using Two-Eyed Seeing',
    options: {
      maxTurns: 15,
      allowedTools: ['Read', 'WebSearch', 'Grep']
    }
  })
});
\`\`\`

## Security & Best Practices

### Tool Restrictions

Only whitelisted tools can be used:
- `Read` - Read files
- `Write` - Write files
- `Bash` - Execute bash commands (sandboxed)
- `Grep` - Search code
- `WebSearch` - Web research
- `Glob` - File pattern matching

### Rate Limiting

- Maximum 10 concurrent executions per user
- Results expire after 1 hour
- Streaming connections timeout after 60 seconds

### Error Handling

\`\`\`typescript
try {
  const result = await fetch('/api/agent/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agentType: 'storytelling',
      task: 'Generate story'
    })
  });

  if (!result.ok) {
    const error = await result.json();
    console.error('Agent execution failed:', error.error);
  }
} catch (error) {
  console.error('Network or parsing error:', error);
}
\`\`\`

## Performance Considerations

- **Synchronous execution**: Best for tasks <30 seconds
- **Streaming execution**: Recommended for longer tasks
- **Status polling**: Use 2-5 second intervals
- **Result caching**: Results stored in Redis for 1 hour

## Observability

Agent executions are tracked with:
- Execution ID for tracing
- Duration metrics
- Tool usage statistics
- Error logging
- Context retention

All metrics can be accessed via Redis keys:
- `Agent.Execution.{executionId}` - Execution metadata
- `Agent.Result.{executionId}` - Result data

---

**Related Documentation**:
- [Claude Agent SDK Docs](/docs/sdk-claude/)
- [Spiral Memory API](/docs/apis/spiral-memory-api.md)
- [Ceremonial Diary API](/docs/apis/ceremonial-diary-api.md)
- [RAG API](/docs/apis/rag-api.md)
