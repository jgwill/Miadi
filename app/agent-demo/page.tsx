'use client';

import { useState, useEffect } from 'react';

interface AgentResult {
  executionId: string;
  status: string;
  result?: any;
  error?: string;
  streamUrl?: string;
}

interface StreamEvent {
  type: string;
  status?: string;
  result?: any;
  error?: string;
  timestamp?: string;
}

export default function AgentDemoPage() {
  const [agentType, setAgentType] = useState<string>('storytelling');
  const [task, setTask] = useState<string>('');
  const [streaming, setStreaming] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<AgentResult | null>(null);
  const [streamEvents, setStreamEvents] = useState<StreamEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Example tasks for each agent type
  const exampleTasks = {
    storytelling: 'Create a mysterious protagonist for a cyberpunk noir story set in Neo-Tokyo 2089',
    research: 'Research authentication patterns using Two-Eyed Seeing methodology (Western technical + Indigenous relational perspectives)',
    analysis: 'Analyze narrative patterns and recurring themes in recent story entries from spiral memory',
    'code-review': 'Review security practices and identify potential vulnerabilities in the authentication module'
  };

  // Set example task when agent type changes
  useEffect(() => {
    setTask(exampleTasks[agentType as keyof typeof exampleTasks] || '');
  }, [agentType]);

  // Execute agent task
  async function executeAgent() {
    setLoading(true);
    setError(null);
    setResult(null);
    setStreamEvents([]);

    try {
      const response = await fetch('/api/agent/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentType,
          task,
          streaming,
          options: {
            maxTurns: 10,
            temperature: 1.0
          }
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Agent execution failed');
      }

      const data: AgentResult = await response.json();
      setResult(data);

      // If streaming, connect to SSE
      if (streaming && data.streamUrl) {
        connectToStream(data.streamUrl);
      } else {
        setLoading(false);
      }

    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  }

  // Connect to Server-Sent Events stream
  function connectToStream(streamUrl: string) {
    const eventSource = new EventSource(streamUrl);

    eventSource.addEventListener('message', (event) => {
      try {
        const data: StreamEvent = JSON.parse(event.data);
        setStreamEvents(prev => [...prev, data]);

        if (data.type === 'result') {
          setResult(prev => ({
            ...prev!,
            status: data.status || 'completed',
            result: data.result
          }));
          setLoading(false);
          eventSource.close();
        }

        if (data.type === 'error') {
          setError(data.error || 'Stream error');
          setLoading(false);
          eventSource.close();
        }
      } catch (err) {
        console.error('Error parsing stream event:', err);
      }
    });

    eventSource.addEventListener('error', (err) => {
      console.error('Stream error:', err);
      setError('Stream connection error');
      setLoading(false);
      eventSource.close();
    });
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">🤖 Agent Execution API Demo</h1>
          <p className="text-slate-300">
            Interactive demonstration of server-side AI agent execution using Claude Agent SDK
          </p>
        </div>

        {/* Main Controls */}
        <div className="bg-slate-800/50 backdrop-blur-sm rounded-lg p-6 mb-6 border border-purple-500/30">
          <h2 className="text-2xl font-semibold mb-4">Execute Agent Task</h2>

          {/* Agent Type Selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Agent Type</label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {['storytelling', 'research', 'analysis', 'code-review'].map(type => (
                <button
                  key={type}
                  onClick={() => setAgentType(type)}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    agentType === type
                      ? 'border-purple-500 bg-purple-500/20'
                      : 'border-slate-600 bg-slate-700/30 hover:border-purple-400'
                  }`}
                >
                  <div className="font-semibold capitalize">{type}</div>
                  <div className="text-xs text-slate-400 mt-1">
                    {type === 'storytelling' && '📖 Create narratives'}
                    {type === 'research' && '🔍 Deep research'}
                    {type === 'analysis' && '📊 Pattern analysis'}
                    {type === 'code-review' && '🔒 Code security'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Task Input */}
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Task Description</label>
            <textarea
              value={task}
              onChange={(e) => setTask(e.target.value)}
              className="w-full h-32 bg-slate-900/50 border border-slate-600 rounded-lg p-3 text-white resize-none focus:border-purple-500 focus:outline-none"
              placeholder="Describe the task for the agent to execute..."
            />
          </div>

          {/* Streaming Toggle */}
          <div className="mb-4 flex items-center">
            <input
              type="checkbox"
              id="streaming"
              checked={streaming}
              onChange={(e) => setStreaming(e.target.checked)}
              className="w-4 h-4 text-purple-600 bg-slate-700 border-slate-600 rounded focus:ring-purple-500"
            />
            <label htmlFor="streaming" className="ml-2 text-sm">
              Enable streaming (real-time updates via Server-Sent Events)
            </label>
          </div>

          {/* Execute Button */}
          <button
            onClick={executeAgent}
            disabled={loading || !task.trim()}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:from-slate-600 disabled:to-slate-600 text-white font-semibold py-3 px-6 rounded-lg transition-all disabled:cursor-not-allowed"
          >
            {loading ? '⏳ Executing Agent...' : '🚀 Execute Agent'}
          </button>
        </div>

        {/* Stream Events (if streaming) */}
        {streaming && streamEvents.length > 0 && (
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-lg p-6 mb-6 border border-blue-500/30">
            <h3 className="text-xl font-semibold mb-4">📡 Stream Events</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {streamEvents.map((event, i) => (
                <div
                  key={i}
                  className="bg-slate-900/50 border border-slate-700 rounded p-3 text-sm"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-blue-400">{event.type}</span>
                    {event.timestamp && (
                      <span className="text-xs text-slate-500">
                        {new Date(event.timestamp).toLocaleTimeString()}
                      </span>
                    )}
                  </div>
                  {event.status && (
                    <div className="text-slate-400">Status: {event.status}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="bg-red-900/30 border border-red-500/50 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-semibold text-red-400 mb-2">❌ Error</h3>
            <p className="text-red-200">{error}</p>
          </div>
        )}

        {/* Result Display */}
        {result && result.status === 'completed' && result.result && (
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-lg p-6 border border-green-500/30">
            <h3 className="text-2xl font-semibold mb-4 text-green-400">✅ Agent Result</h3>

            {/* Execution Metadata */}
            <div className="bg-slate-900/50 rounded-lg p-4 mb-4 text-sm">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <div className="text-slate-400">Execution ID</div>
                  <div className="font-mono text-xs text-purple-400">{result.executionId}</div>
                </div>
                <div>
                  <div className="text-slate-400">Agent Type</div>
                  <div className="font-semibold capitalize">{agentType}</div>
                </div>
                <div>
                  <div className="text-slate-400">Status</div>
                  <div className="text-green-400 font-semibold">{result.status}</div>
                </div>
              </div>
            </div>

            {/* Result Content */}
            <div className="bg-slate-900/70 rounded-lg p-6 border border-slate-700">
              <h4 className="text-lg font-semibold mb-3">Output</h4>
              <div className="prose prose-invert max-w-none">
                <pre className="bg-black/30 p-4 rounded text-sm overflow-x-auto whitespace-pre-wrap">
                  {typeof result.result === 'string'
                    ? result.result
                    : JSON.stringify(result.result, null, 2)}
                </pre>
              </div>
            </div>

            {/* Tools Used (if available) */}
            {result.result.toolsUsed && (
              <div className="mt-4 bg-slate-900/50 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-slate-300 mb-2">Tools Used</h4>
                <div className="flex flex-wrap gap-2">
                  {result.result.toolsUsed.map((tool: string, i: number) => (
                    <span
                      key={i}
                      className="px-3 py-1 bg-purple-900/50 border border-purple-600/30 rounded-full text-xs"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Metadata (if available) */}
            {result.result.metadata && (
              <div className="mt-4 bg-slate-900/50 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-slate-300 mb-2">Metadata</h4>
                <pre className="text-xs text-slate-400">
                  {JSON.stringify(result.result.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Example API Calls */}
        <div className="mt-8 bg-slate-800/30 backdrop-blur-sm rounded-lg p-6 border border-slate-700/50">
          <h3 className="text-xl font-semibold mb-4">💡 Example API Calls</h3>

          <div className="space-y-4">
            {/* cURL Example */}
            <div>
              <h4 className="text-sm font-semibold text-slate-300 mb-2">cURL</h4>
              <pre className="bg-black/50 p-3 rounded text-xs overflow-x-auto">
{`curl -X POST http://localhost:3333/api/agent/execute \\
  -H "Content-Type: application/json" \\
  -d '{
    "agentType": "${agentType}",
    "task": "${task.substring(0, 50)}...",
    "streaming": ${streaming}
  }'`}
              </pre>
            </div>

            {/* JavaScript Example */}
            <div>
              <h4 className="text-sm font-semibold text-slate-300 mb-2">JavaScript/TypeScript</h4>
              <pre className="bg-black/50 p-3 rounded text-xs overflow-x-auto">
{`const response = await fetch('/api/agent/execute', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    agentType: '${agentType}',
    task: '${task.substring(0, 40)}...',
    streaming: ${streaming}
  })
});

const result = await response.json();
console.log(result);`}
              </pre>
            </div>

            {/* Python Example */}
            <div>
              <h4 className="text-sm font-semibold text-slate-300 mb-2">Python</h4>
              <pre className="bg-black/50 p-3 rounded text-xs overflow-x-auto">
{`import requests

response = requests.post('http://localhost:3333/api/agent/execute', json={
    'agentType': '${agentType}',
    'task': '${task.substring(0, 40)}...',
    'streaming': ${streaming}
})

result = response.json()
print(result)`}
              </pre>
            </div>
          </div>
        </div>

        {/* Documentation Links */}
        <div className="mt-6 text-center text-sm text-slate-400">
          <p>
            📚 <a href="/docs/apis/agent-execution-api.md" className="text-purple-400 hover:text-purple-300">API Documentation</a>
            {' • '}
            📖 <a href="/docs/examples/agent-execution-examples.md" className="text-purple-400 hover:text-purple-300">More Examples</a>
            {' • '}
            🔧 <a href="/api/agent/execute" className="text-purple-400 hover:text-purple-300">API Info</a>
          </p>
        </div>
      </div>
    </div>
  );
}
