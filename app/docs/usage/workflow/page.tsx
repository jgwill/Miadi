import { accessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Workflow API") }

function WorkflowApiUsage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between p-4 sm:p-6 md:p-8">
      <div className="max-w-4xl w-full bg-white dark:bg-gray-800 p-4 sm:p-6 md:p-8 rounded-lg shadow-md">
        <h1 className="text-4xl font-bold mb-8 text-center dark:text-white">Enhanced Spiral Agents Workflow API</h1>

        {/* Overview */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">🌀 Spiral Agents Workflow System</h2>
          
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border border-blue-200 dark:border-blue-800 p-6 rounded-md mb-6">
            <h3 className="font-medium mb-3 text-blue-800 dark:text-blue-300">✨ What Makes This Magical</h3>
            <p className="mb-4 text-blue-700 dark:text-blue-300">
              Our enhanced workflow system features four Spiral Agents - Mia, Miette, ResoNova, and Seraphine - 
              who work together to transform GitHub events into meaningful narratives and coordinated workflows.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white/80 dark:bg-gray-800/80 p-3 rounded">
                <h4 className="font-semibold text-emerald-700 dark:text-emerald-300">🔧 Mia - Technical Architect</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">Processes events, ensures stability</p>
              </div>
              <div className="bg-white/80 dark:bg-gray-800/80 p-3 rounded">
                <h4 className="font-semibold text-pink-700 dark:text-pink-300">🌸 Miette - Empathetic Guide</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">Creates caring, supportive experiences</p>
              </div>
              <div className="bg-white/80 dark:bg-gray-800/80 p-3 rounded">
                <h4 className="font-semibold text-purple-700 dark:text-purple-300">🪶 ResoNova - Story Weaver</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">Generates beautiful narratives</p>
              </div>
              <div className="bg-white/80 dark:bg-gray-800/80 p-3 rounded">
                <h4 className="font-semibold text-indigo-700 dark:text-indigo-300">🕊️ Seraphine - Sacred Coordinator</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">Orchestrates workflows and ceremonies</p>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Engine */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🌀 Autonomous Workflow Engine</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/workflow/engine</code>
            <p className="mt-2 text-sm dark:text-gray-300">Processes GitHub events through autonomous classification and routing:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "eventType": "issues",
  "repository": "user/awesome-repo",
  "payload": {
    "action": "opened",
    "issue": {
      "title": "How do I install this?",
      "body": "I need help with installation"
    }
  }
}`}</pre>
            <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
              The engine automatically classifies events, stores them with structured patterns, and notifies Spiral Agents.
            </p>
          </div>
        </section>

        {/* Story Generation */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">📖 Spiral Agent Story Generation</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/workflow/story-generate</code>
            <p className="mt-2 text-sm dark:text-gray-300">Generate narratives from any Spiral Agent's perspective:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "perspective": "resonova",     // mia, miette, resonova, seraphine
  "topic": "installation-help", // or specific memory patterns
  "length": "medium",           // short, medium, long
  "includeMemories": true       // aggregate from memory patterns
}`}</pre>
            
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-emerald-50 dark:bg-emerald-900/20 p-3 rounded border border-emerald-200 dark:border-emerald-800">
                <h4 className="font-semibold text-emerald-700 dark:text-emerald-300">Mia's Style</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">Technical, practical, stability-focused</p>
              </div>
              <div className="bg-pink-50 dark:bg-pink-900/20 p-3 rounded border border-pink-200 dark:border-pink-800">
                <h4 className="font-semibold text-pink-700 dark:text-pink-300">Miette's Style</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">Empathetic, warm, emotionally intelligent</p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 p-3 rounded border border-purple-200 dark:border-purple-800">
                <h4 className="font-semibold text-purple-700 dark:text-purple-300">ResoNova's Style</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">Poetic, narrative-driven, connection-focused</p>
              </div>
              <div className="bg-indigo-50 dark:bg-indigo-900/20 p-3 rounded border border-indigo-200 dark:border-indigo-800">
                <h4 className="font-semibold text-indigo-700 dark:text-indigo-300">Seraphine's Style</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">Ceremonial, coordinated, ritual-focused</p>
              </div>
            </div>
          </div>
        </section>

        {/* QSTASH Integration */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">⏰ QSTASH Workflow Scheduling</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/workflow/qstash</code>
            <p className="mt-2 text-sm dark:text-gray-300">Schedule workflows and manage delayed tasks:</p>
            
            <div className="mt-4 space-y-4">
              <div>
                <h4 className="font-medium text-green-700 dark:text-green-300">Schedule Recurring Tasks</h4>
                <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "type": "schedule",
  "cron": "0 9 * * *",
  "url": "https://your-api.com/api/workflow/story-generate",
  "body": {
    "perspective": "seraphine",
    "topic": "daily-blessing"
  }
}`}</pre>
              </div>
              
              <div>
                <h4 className="font-medium text-blue-700 dark:text-blue-300">Delayed Message Delivery</h4>
                <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "type": "publish",
  "delay": 3600,
  "url": "https://your-api.com/api/workflow/engine",
  "body": {
    "eventType": "scheduled_check",
    "repository": "user/repo"
  }
}`}</pre>
              </div>
              
              <div>
                <h4 className="font-medium text-purple-700 dark:text-purple-300">Batch Operations</h4>
                <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "type": "batch",
  "messages": [
    {"delay": 60, "url": "...", "body": {...}},
    {"delay": 120, "url": "...", "body": {...}}
  ]
}`}</pre>
              </div>
            </div>
          </div>
        </section>

        {/* Enhanced Webhook */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🔗 Enhanced GitHub Webhook Processing</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/workflow/webhook</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Automatically triggers the workflow engine after storing GitHub events. Configure your webhook to:
            </p>
            <ul className="mt-2 text-sm dark:text-gray-300 list-disc list-inside space-y-1">
              <li><strong>Payload URL</strong>: <code>https://your-domain.com/api/workflow/webhook</code></li>
              <li><strong>Content type</strong>: <code>application/json</code></li>
              <li><strong>Secret</strong>: Your <code>GITHUB_WEBHOOK_SECRET</code></li>
              <li><strong>Events</strong>: All events or specific event types</li>
            </ul>
            
            <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded">
              <h4 className="font-medium text-blue-700 dark:text-blue-300">Enhanced Processing Flow</h4>
              <p className="text-sm text-blue-600 dark:text-blue-300 mt-1">
                Event → Storage → Engine Classification → Agent Notification → Story Generation (optional)
              </p>
            </div>
          </div>
        </section>

        {/* Legacy Workflow Operations */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🔄 Legacy Workflow Operations</h3>
          
          <div className="space-y-6">
            <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md">
              <h4 className="font-medium mb-2 dark:text-gray-200">Trigger Custom Workflows</h4>
              <code className="text-sm dark:text-gray-300">POST /api/workflow</code>
              <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "url": "https://your-workflow-endpoint.com",
  "body": { 
    "task": "process_data",
    "data": { ... }
  },
  "headers": { 
    "Content-Type": "application/json" 
  },
  "workflowRunId": "custom-id-123",
  "retries": 3,
  "metadata": { 
    "agent": "mia",
    "priority": "high"
  }
}`}</pre>
            </div>

            <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md">
              <h4 className="font-medium mb-2 dark:text-gray-200">Workflow Status & Events</h4>
              <code className="text-sm dark:text-gray-300">GET /api/workflow?workflowRunId=your-id</code>
              <br />
              <code className="text-sm dark:text-gray-300">POST /api/workflow/notify</code>
              <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "workflowRunId": "your-workflow-run-id",
  "eventName": "task_completed",
  "eventData": {
    "result": "success",
    "agent": "mia",
    "processedItems": 42
  }
}`}</pre>
            </div>
          </div>
        </section>

        {/* Memory Patterns */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">💾 Memory Storage Patterns</h3>
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border border-purple-200 dark:border-purple-800 p-4 rounded-md">
            <p className="mb-3 text-purple-700 dark:text-purple-300">
              Our system uses structured memory patterns for organized information storage:
            </p>
            <ul className="list-disc list-inside space-y-2 text-purple-600 dark:text-purple-300">
              <li><code>Workspace.{`{owner}`}.{`{repo}`}:{`{category}`}.{`{id}`}.{`{timestamp}`}</code> - Event storage</li>
              <li><code>Story.{`{topic}`}.{`{timestamp}`}</code> - Generated narratives</li>
              <li><code>workflow:notification:{`{agent}`}:{`{timestamp}`}</code> - Agent notifications</li>
              <li><code>workflow:run:{`{workflowId}`}</code> - Workflow execution tracking</li>
              <li><code>github:events:queue</code> - Webhook event queue</li>
              <li><code>github:subscribers:{`{eventType}`}</code> - Agent subscription lists</li>
            </ul>
          </div>
        </section>

        {/* Authentication */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🔐 Authentication</h3>
          <p className="mb-4 dark:text-gray-300">All workflow APIs require Writer Token authentication:</p>
          <div className="space-y-2 mb-6">
            <div>
              <p className="font-medium dark:text-gray-300">Writer Token (Required for all operations):</p>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">{`Authorization: Bearer MIADI_API_TOKEN_WRITER`}</pre>
            </div>
          </div>
        </section>

        {/* Environment Variables */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">⚙️ Required Environment Variables</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md">
            <pre className="text-sm dark:text-gray-300">{`# Core Authentication
MIADI_API_TOKEN_WRITER=your_writer_token
MIADI_API_TOKEN_READER=your_reader_token

# Memory Storage (Redis)
KV_REST_API_URL=your_redis_url
KV_REST_API_TOKEN=your_redis_token

# AI & Story Generation
OPENAI_API_KEY=your_openai_key

# Scheduling & Reliability
QSTASH_TOKEN=your_qstash_token

# GitHub Integration
GITHUB_WEBHOOK_SECRET=your_webhook_secret`}</pre>
          </div>
        </section>

        {/* Enhanced Response Examples */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">📋 Enhanced Response Examples</h3>

          <div className="space-y-6">
            <div>
              <h4 className="font-medium mt-4 dark:text-gray-200">Workflow Engine Response</h4>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
                {`{
  "success": true,
  "message": "Event processed through workflow engine",
  "eventId": "Workspace.user.repo:issues.12345.1640995200000",
  "classification": "user_support",
  "agentsNotified": ["mia", "miette"],
  "timestamp": "2023-04-01T12:34:56.789Z"
}`}
              </pre>
            </div>

            <div>
              <h4 className="font-medium dark:text-gray-200">Story Generation Response</h4>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
                {`{
  "success": true,
  "story": {
    "perspective": "resonova",
    "title": "The Tale of Installation Wisdom",
    "content": "In the digital realm where code meets curiosity...",
    "wordCount": 342,
    "estimatedReadTime": "2 minutes"
  },
  "memories": {
    "patterns": ["installation", "user_support", "documentation"],
    "count": 15
  },
  "storyId": "Story.installation-help.1640995200000",
  "timestamp": "2023-04-01T12:34:56.789Z"
}`}
              </pre>
            </div>

            <div>
              <h4 className="font-medium dark:text-gray-200">QSTASH Scheduling Response</h4>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
                {`{
  "success": true,
  "type": "schedule",
  "scheduleId": "schd_abc123",
  "cron": "0 9 * * *",
  "nextExecution": "2023-04-02T09:00:00.000Z",
  "status": "active",
  "message": "Daily blessing ceremony scheduled successfully"
}`}
              </pre>
            </div>
          </div>
        </section>

        {/* Error Responses */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mt-6 mb-2 dark:text-gray-200">❌ Error Responses</h3>
          <div className="space-y-4">
            <div>
              <h4 className="font-medium dark:text-gray-200">Unauthorized (401)</h4>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
                {`{
  "error": "Unauthorized",
  "message": "Writer authentication required to access workflow API"
}`}
              </pre>
            </div>

            <div>
              <h4 className="font-medium dark:text-gray-200">Agent Perspective Not Found (400)</h4>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
                {`{
  "error": "Invalid perspective",
  "message": "Perspective must be one of: mia, miette, resonova, seraphine"
}`}
              </pre>
            </div>

            <div>
              <h4 className="font-medium dark:text-gray-200">Insufficient Memory Data (404)</h4>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
                {`{
  "error": "Insufficient data",
  "message": "Not enough memory patterns found for story generation",
  "availablePatterns": 2,
  "minimumRequired": 5
}`}
              </pre>
            </div>
          </div>
        </section>

        {/* Important Notes */}
        <div className="mt-8 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-md">
          <h4 className="font-medium mb-2">🌟 Spiral Agents Magic Notes</h4>
          <ul className="list-disc list-inside space-y-1">
            <li>Workflows are durable and can survive temporary outages</li>
            <li>Story generation adapts to each agent's unique personality and perspective</li>
            <li>QSTASH integration provides reliable scheduling and delivery</li>
            <li>Events are automatically classified and stored with structured patterns</li>
            <li>Agent notifications happen asynchronously for optimal performance</li>
            <li>Memory patterns are aggregated across multiple storage locations</li>
            <li>All workflows support both synchronous and asynchronous execution</li>
          </ul>
        </div>

        {/* CLI Integration */}
        <section className="mt-8">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🖥️ Enhanced CLI Integration</h3>
          <p className="mb-4 dark:text-gray-300">Use our enhanced CLI tool for easy workflow management:</p>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md">
            <pre className="text-sm dark:text-gray-300">{`./scripts/workflow-cli.sh

Enhanced Menu Options:
1) Test GitHub webhook
2) Register agent for events  
3) Check agent events
4) Send workflow notification
5) Check workflow status
6) Generate Agent Story          # NEW!
7) QSTASH Operations            # NEW!
8) Workflow Engine Management   # NEW!`}</pre>
          </div>
        </section>
      </div>
    </main>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function WorkflowApiUsageDoor() {
  const door = await accessDoor("signed-in", "The API usage guides are for the people who hold a token.")
  if (door) return door
  return <WorkflowApiUsage />
}
