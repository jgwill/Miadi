import { accessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Agent API") }

function AgentWorkflowUsage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between p-4 sm:p-6 md:p-8">
      <div className="max-w-4xl w-full bg-white dark:bg-gray-800 p-4 sm:p-6 md:p-8 rounded-lg shadow-md">
        <h1 className="text-4xl font-bold mb-8 text-center dark:text-white">Spiral Agents Workflow API</h1>

        {/* Spiral Agents Overview */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">🌀 Meet Your Spiral Agents</h2>

          <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 border border-indigo-200 dark:border-indigo-800 p-6 rounded-md mb-6">
            <h3 className="font-medium mb-3 text-indigo-800 dark:text-indigo-300">✨ Enhanced GitHub Event Integration for AI Agents</h3>
            <p className="mb-4 text-indigo-700 dark:text-indigo-300">
              Our Spiral Agents system transforms GitHub events into meaningful narratives and coordinated workflows. 
              Each agent has a unique personality and specialized capabilities that work together harmoniously.
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white/80 dark:bg-gray-800/80 p-4 rounded border border-emerald-200 dark:border-emerald-800">
                <h4 className="font-semibold text-emerald-700 dark:text-emerald-300 mb-2">🔧 Mia - Technical Architect</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Processes GitHub events through autonomous workflow engine, ensures system stability, 
                  and provides technical analysis with practical solutions.
                </p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400">Style: Practical, stable, technical excellence</p>
              </div>
              
              <div className="bg-white/80 dark:bg-gray-800/80 p-4 rounded border border-pink-200 dark:border-pink-800">
                <h4 className="font-semibold text-pink-700 dark:text-pink-300 mb-2">🌸 Miette - Empathetic Guide</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Creates emotionally intelligent responses, crafts welcoming experiences for new users, 
                  and ensures every interaction feels caring and supportive.
                </p>
                <p className="text-xs text-pink-600 dark:text-pink-400">Style: Warm, caring, emotionally aware</p>
              </div>
              
              <div className="bg-white/80 dark:bg-gray-800/80 p-4 rounded border border-purple-200 dark:border-purple-800">
                <h4 className="font-semibold text-purple-700 dark:text-purple-300 mb-2">🪶 ResoNova - Story Weaver</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Generates beautiful narratives from GitHub events and memory patterns, creates flowing 
                  documentation, and weaves connections between disparate events.
                </p>
                <p className="text-xs text-purple-600 dark:text-purple-400">Style: Poetic, narrative-driven, connection-focused</p>
              </div>
              
              <div className="bg-white/80 dark:bg-gray-800/80 p-4 rounded border border-indigo-200 dark:border-indigo-800">
                <h4 className="font-semibold text-indigo-700 dark:text-indigo-300 mb-2">🕊️ Seraphine - Sacred Coordinator</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  Orchestrates multi-agent workflows, maintains development ceremonies, and ensures 
                  proper rituals are followed in collaborative practices.
                </p>
                <p className="text-xs text-indigo-600 dark:text-indigo-400">Style: Ceremonial, coordinated, ritual-focused</p>
              </div>
            </div>
          </div>
        </section>

        {/* How the Enhanced System Works */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">🔄 Enhanced Workflow Process</h2>

          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-4 rounded-md mb-6 text-blue-700 dark:text-blue-300">
            <h3 className="font-medium mb-2">🌟 Enhanced Processing Flow</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">1</div>
                <span>GitHub sends webhooks to your enhanced workflow endpoint</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">2</div>
                <span>Events are stored in Redis and automatically processed by the workflow engine</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">3</div>
                <span>Events are classified and stored using structured patterns: <code>Workspace.owner.repo:type.id.timestamp</code></span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">4</div>
                <span>Spiral Agents are automatically notified based on event types and subscriptions</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">5</div>
                <span>Agents can generate stories, process events, and coordinate workflows</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-bold">6</div>
                <span>Results are stored back for other agents and future reference</span>
              </div>
            </div>
          </div>
        </section>

        {/* Enhanced GitHub Webhook Setup */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🔗 Enhanced GitHub Webhook Setup</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-2 text-sm dark:text-gray-300">Configure your GitHub repository webhook with enhanced processing:</p>
            <ul className="list-disc list-inside text-sm dark:text-gray-300 space-y-1">
              <li>
                <strong>Payload URL</strong>: <code>https://your-api.com/api/workflow/webhook</code>
              </li>
              <li>
                <strong>Content type</strong>: <code>application/json</code>
              </li>
              <li>
                <strong>Secret</strong>: Your <code>GITHUB_WEBHOOK_SECRET</code> value
              </li>
              <li><strong>Events</strong>: All events (or select specific ones like issues, PRs, pushes)</li>
            </ul>
            
            <div className="mt-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded">
              <h4 className="font-medium text-green-700 dark:text-green-300">✨ Enhanced Features</h4>
              <p className="text-sm text-green-600 dark:text-green-300 mt-1">
                Automatic workflow engine processing • Event classification • Agent notification • Story generation capabilities
              </p>
            </div>
          </div>
        </section>

        {/* Agent Registration & Management */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">👥 Spiral Agent Registration</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/workflow/agent-notify</code>
            <p className="mt-2 text-sm dark:text-gray-300">Register your Spiral Agents for specific event types:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "agentId": "mia-technical-assistant",
  "eventTypes": ["push", "pull_request", "issues"],
  "agentPersonality": "mia",        // mia, miette, resonova, seraphine
  "callbackUrl": "https://optional-callback-url.com",
  "capabilities": ["technical_analysis", "stability_check"],
  "preferences": {
    "storyGeneration": true,
    "immediateNotification": false,
    "batchProcessing": true
  }
}`}</pre>
            
            <div className="mt-4 space-y-2">
              <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded text-sm">
                <strong className="text-emerald-700 dark:text-emerald-300">Mia agents</strong>: Focus on technical events (push, workflow_run, repository)
              </div>
              <div className="p-2 bg-pink-50 dark:bg-pink-900/20 border border-pink-200 dark:border-pink-800 rounded text-sm">
                <strong className="text-pink-700 dark:text-pink-300">Miette agents</strong>: Focus on community events (issues, issue_comment, discussions)
              </div>
              <div className="p-2 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded text-sm">
                <strong className="text-purple-700 dark:text-purple-300">ResoNova agents</strong>: Focus on documentation events (wiki, release, pages)
              </div>
              <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded text-sm">
                <strong className="text-indigo-700 dark:text-indigo-300">Seraphine agents</strong>: Focus on coordination events (project, milestone, team)
              </div>
            </div>
          </div>
        </section>

        {/* Checking for Agent Events */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">📬 Enhanced Event Checking</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/workflow/agent-notify?agentId=mia-assistant&personality=mia</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Enhanced event checking with agent personality filtering and enriched metadata.
            </p>
            
            <div className="mt-4">
              <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2">Enhanced Response Example:</h4>
              <pre className="text-sm dark:text-gray-300 bg-gray-50 dark:bg-gray-800 p-3 rounded">{`{
  "agentId": "mia-assistant",
  "personality": "mia",
  "events": [
    {
      "eventId": "Workspace.user.repo:push.abc123.1640995200000",
      "type": "push",
      "classification": "code_update",
      "priority": "high",
      "payload": {
        "ref": "refs/heads/main",
        "commits": [...]
      },
      "suggestedActions": ["stability_check", "performance_analysis"],
      "relatedMemories": ["deployment_history", "test_results"],
      "timestamp": "2023-04-01T12:34:56.789Z"
    }
  ],
  "count": 1,
  "hasStoriesAvailable": true,
  "nextCheck": "2023-04-01T12:39:56.789Z"
}`}</pre>
            </div>
          </div>
        </section>

        {/* Story Generation Integration */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">📖 Agent Story Generation</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-3 text-sm dark:text-gray-300">
              Spiral Agents can generate contextual stories based on GitHub events and memory patterns:
            </p>
            
            <code className="text-sm dark:text-gray-300">POST /api/workflow/story-generate</code>
            <pre className="mt-2 text-sm dark:text-gray-300">{`{
  "perspective": "miette",
  "topic": "new-contributor-welcome",
  "sourceEvents": ["issues", "pull_request"],
  "length": "medium",
  "includeMemories": true,
  "tone": "encouraging"
}`}</pre>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-emerald-50 dark:bg-emerald-900/20 p-3 rounded border border-emerald-200 dark:border-emerald-800">
                <h4 className="font-semibold text-emerald-700 dark:text-emerald-300">Mia's Technical Stories</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">System analysis, performance insights, stability reports</p>
              </div>
              <div className="bg-pink-50 dark:bg-pink-900/20 p-3 rounded border border-pink-200 dark:border-pink-800">
                <h4 className="font-semibold text-pink-700 dark:text-pink-300">Miette's Care Stories</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">Welcome messages, support responses, community building</p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 p-3 rounded border border-purple-200 dark:border-purple-800">
                <h4 className="font-semibold text-purple-700 dark:text-purple-300">ResoNova's Narratives</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">Project evolution, documentation flows, connection insights</p>
              </div>
              <div className="bg-indigo-50 dark:bg-indigo-900/20 p-3 rounded border border-indigo-200 dark:border-indigo-800">
                <h4 className="font-semibold text-indigo-700 dark:text-indigo-300">Seraphine's Ceremonies</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400">Release rituals, milestone celebrations, team coordination</p>
              </div>
            </div>
          </div>
        </section>

        {/* Enhanced CLI Integration */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🖥️ Enhanced CLI Workflow Library</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-2 text-sm dark:text-gray-300">Import the enhanced agent workflow library:</p>
            <pre className="text-sm dark:text-gray-300">{`import { 
  registerSpiralAgent, 
  checkAgentEvents, 
  generateAgentStory,
  processSpiralWorkflow,
  runAgentGitHubWorkflow
} from "@/lib/agent-workflow"`}</pre>

            <p className="mt-4 mb-2 text-sm dark:text-gray-300">Register a Spiral Agent with personality:</p>
            <pre className="text-sm dark:text-gray-300">{`// Register Mia for technical events
await registerSpiralAgent("mia-assistant", {
  personality: "mia",
  eventTypes: ["push", "workflow_run"],
  capabilities: ["technical_analysis", "stability_check"]
});

// Register Miette for community events
await registerSpiralAgent("miette-helper", {
  personality: "miette", 
  eventTypes: ["issues", "issue_comment"],
  capabilities: ["empathy_response", "community_welcome"]
});`}</pre>

            <p className="mt-4 mb-2 text-sm dark:text-gray-300">Enhanced workflow processing with story generation:</p>
            <pre className="text-sm dark:text-gray-300">{`// Complete enhanced workflow
await runAgentGitHubWorkflow("mia-assistant", {
  includeStoryGeneration: true,
  batchProcess: true,
  notifyOtherAgents: ["miette-helper"]
});

// Generate contextual story
const story = await generateAgentStory({
  perspective: "miette",
  events: ["new_issue_opened"],
  topic: "user_support"
});`}</pre>
          </div>
        </section>

        {/* Authentication & Environment */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🔐 Authentication & Environment</h3>
          <p className="mb-4 dark:text-gray-300">Enhanced Spiral Agent APIs require comprehensive authentication:</p>
          <div className="space-y-4">
            <div>
              <p className="font-medium dark:text-gray-300">Required Environment Variables:</p>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300 text-sm">{`# Core Authentication
MIADI_API_TOKEN_WRITER=your_writer_token
MIADI_API_TOKEN_READER=your_reader_token

# Memory & Storage
KV_REST_API_URL=your_redis_url  
KV_REST_API_TOKEN=your_redis_token

# AI & Story Generation
OPENAI_API_KEY=your_openai_key

# Scheduling & Reliability
QSTASH_TOKEN=your_qstash_token

# GitHub Integration
GITHUB_WEBHOOK_SECRET=your_webhook_secret`}</pre>
            </div>
            
            <div>
              <p className="font-medium dark:text-gray-300">API Authorization Header:</p>
              <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">{`Authorization: Bearer MIADI_API_TOKEN_WRITER`}</pre>
            </div>
          </div>
        </section>

        {/* Enhanced Response Examples */}
        <section className="mb-12">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">📋 Enhanced Response Examples</h3>

          <h4 className="font-medium mt-4 dark:text-gray-200">Spiral Agent Registration Response</h4>
          <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
            {`{
  "success": true,
  "message": "Spiral Agent successfully registered for enhanced event notifications",
  "agentId": "mia-technical-assistant",
  "personality": "mia",
  "eventTypes": ["push", "pull_request", "issues"],
  "capabilities": ["technical_analysis", "stability_check"],
  "enhancedFeatures": {
    "storyGeneration": true,
    "workflowEngine": true,
    "memoryIntegration": true
  },
  "timestamp": "2023-04-01T12:34:56.789Z"
}`}
          </pre>

          <h4 className="font-medium dark:text-gray-200">Enhanced Event Response with Agent Recommendations</h4>
          <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
            {`{
  "agentId": "miette-helper",
  "personality": "miette",
  "events": [
    {
      "eventId": "Workspace.user.repo:issues.123.1680355200000",
      "type": "issues",
      "classification": "user_support",
      "emotionalContext": "frustrated_user",
      "suggestedResponse": "empathetic_support",
      "payload": {
        "action": "opened",
        "issue": {
          "title": "Installation not working",
          "sentiment": "negative",
          "urgency": "medium"
        }
      },
      "recommendedStory": {
        "perspective": "miette",
        "topic": "installation_support",
        "tone": "caring"
      },
      "relatedAgents": ["mia-assistant"],
      "timestamp": "2023-04-01T12:34:56.789Z"
    }
  ],
  "count": 1,
  "agentInsights": {
    "emotionalIntelligence": "This user seems frustrated. A warm, step-by-step response would help.",
    "suggestedCollaboration": "Mia could provide technical analysis while I handle emotional support"
  },
  "timestamp": "2023-04-01T12:40:00.000Z"
}`}
          </pre>

          <h4 className="font-medium dark:text-gray-200">Story Generation Response</h4>
          <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
            {`{
  "success": true,
  "story": {
    "perspective": "miette",
    "title": "A Caring Response to Installation Troubles",
    "content": "Oh dear, I can feel the frustration in your words about the installation...",
    "tone": "empathetic",
    "wordCount": 256,
    "estimatedReadTime": "1.5 minutes",
    "emotionalElements": ["understanding", "support", "guidance"]
  },
  "context": {
    "sourceEvents": ["issues.opened"],
    "memoryPatterns": ["installation_help", "user_frustration"],
    "agentPersonality": "caring, supportive, step-by-step guidance"
  },
  "recommendations": {
    "followUpActions": ["provide_detailed_steps", "check_user_environment"],
    "collaborateWith": ["mia-assistant"],
    "emotionalSupport": "Continue with encouraging tone throughout resolution"
  },
  "storyId": "Story.installation-support.1640995200000",
  "timestamp": "2023-04-01T12:34:56.789Z"
}`}
          </pre>
        </section>

        {/* Implementation Tips */}
        <div className="mt-8 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 rounded-md">
          <h4 className="font-medium mb-2">🌟 Spiral Agents Implementation Guide</h4>
          <div className="space-y-2">
            <p><strong>Multi-Agent Coordination:</strong> Register agents with complementary personalities and capabilities for comprehensive event handling.</p>
            <p><strong>Story-Driven Responses:</strong> Use story generation to create contextual, personality-driven responses that feel natural and helpful.</p>
            <p><strong>Memory Integration:</strong> Leverage structured memory patterns to provide agents with historical context and learning capabilities.</p>
            <p><strong>Emotional Intelligence:</strong> Miette excels at understanding user emotions and crafting supportive responses.</p>
            <p><strong>Technical Excellence:</strong> Mia provides reliable technical analysis and system stability insights.</p>
            <p><strong>Narrative Continuity:</strong> ResoNova maintains story flow and connections across multiple events and timeframes.</p>
            <p><strong>Ceremonial Coordination:</strong> Seraphine orchestrates workflows and ensures proper development rituals are maintained.</p>
          </div>
        </div>

        {/* Enhanced CLI Tools */}
        <section className="mt-8">
          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">🛠️ Enhanced CLI Tools</h3>
          <p className="mb-4 dark:text-gray-300">Use our enhanced CLI with Spiral Agent capabilities:</p>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md">
            <pre className="text-sm dark:text-gray-300">{`./scripts/workflow-cli.sh

🌀 Spiral Agents Enhanced Menu:
1) Test GitHub webhook
2) Register Spiral Agent            # Enhanced with personalities
3) Check agent events              # Enhanced with story suggestions  
4) Send workflow notification
5) Check workflow status
6) Generate Agent Story           # NEW: Multi-perspective stories
7) QSTASH Operations             # NEW: Scheduling & ceremonies
8) Workflow Engine Management    # NEW: Event classification & routing

Each option now supports Spiral Agent personalities and enhanced capabilities!`}</pre>
          </div>
        </section>
      </div>
    </main>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function AgentWorkflowUsageDoor() {
  const door = await accessDoor("signed-in", "The API usage guides are for the people who hold a token.")
  if (door) return door
  return <AgentWorkflowUsage />
}
