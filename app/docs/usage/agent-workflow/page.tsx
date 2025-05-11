export default function AgentWorkflowUsage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between p-4 sm:p-6 md:p-8">
      <div className="max-w-2xl w-full bg-white dark:bg-gray-800 p-4 sm:p-6 md:p-8 rounded-lg shadow-md">
        <h1 className="text-4xl font-bold mb-8 text-center dark:text-white">Agent Workflow API</h1>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">GitHub Event Integration for Agents</h2>

          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-4 rounded-md mb-6 text-blue-700 dark:text-blue-300">
            <h3 className="font-medium mb-2">How It Works</h3>
            <p className="mb-2">This system allows your agents to receive and process GitHub events:</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>GitHub sends webhooks to a single endpoint in your API</li>
              <li>Your API stores these events in Redis</li>
              <li>Agents register to receive specific event types</li>
              <li>Agents periodically check for new events</li>
              <li>Agents process events according to their own logic</li>
            </ol>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Setting Up GitHub Webhooks</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-2 text-sm dark:text-gray-300">In your GitHub repository settings, add a webhook with:</p>
            <ul className="list-disc list-inside text-sm dark:text-gray-300">
              <li>
                Payload URL: <code>https://your-api.com/api/workflow/webhook</code>
              </li>
              <li>
                Content type: <code>application/json</code>
              </li>
              <li>
                Secret: Your <code>GITHUB_WEBHOOK_SECRET</code> value
              </li>
              <li>Events: Select the events you want to receive (or "Send me everything")</li>
            </ul>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Registering Agents for Events</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/workflow/agent-notify</code>
            <p className="mt-2 text-sm dark:text-gray-300">Request body:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "agentId": "agent-123",
  "eventTypes": ["push", "issues", "pull_request"],  // or ["*"] for all events
  "callbackUrl": "https://optional-callback-url.com"  // Optional
}`}</pre>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Checking for New Events</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/workflow/agent-notify?agentId=agent-123</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Agents should poll this endpoint periodically to check for new events.
            </p>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Using the Agent Workflow Library</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-2 text-sm dark:text-gray-300">Import the agent workflow library:</p>
            <pre className="text-sm dark:text-gray-300">{`import { 
  registerAgentForEvents, 
  checkAgentEvents, 
  processGitHubEvent,
  runAgentGitHubWorkflow
} from "@/lib/agent-workflow"`}</pre>

            <p className="mt-4 mb-2 text-sm dark:text-gray-300">Register your agent:</p>
            <pre className="text-sm dark:text-gray-300">{`// Register for specific events
await registerAgentForEvents("agent-123", ["push", "issues"]);

// Or register for all events
await registerAgentForEvents("agent-123", ["*"]);`}</pre>

            <p className="mt-4 mb-2 text-sm dark:text-gray-300">Check for and process events:</p>
            <pre className="text-sm dark:text-gray-300">{`// Run the complete workflow
await runAgentGitHubWorkflow("agent-123");

// Or handle events manually
const events = await checkAgentEvents("agent-123");
for (const event of events) {
  await processGitHubEvent(event);
}`}</pre>
          </div>
        </section>

        <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Authentication</h3>
        <p className="mb-4 dark:text-gray-300">All agent workflow APIs require Writer Token authentication:</p>
        <div className="space-y-2 mb-6">
          <div>
            <p className="font-medium dark:text-gray-300">Writer Token (Required for all operations):</p>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">{`Authorization: Bearer ITERAX_TOKEN_WRITER`}</pre>
          </div>
        </div>

        <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Example Responses</h3>

        <h4 className="font-medium mt-4 dark:text-gray-200">Agent Registration Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "message": "Agent successfully registered for GitHub event notifications",
  "agentId": "agent-123",
  "eventTypes": ["push", "issues"],
  "timestamp": "2023-04-01T12:34:56.789Z"
}`}
        </pre>

        <h4 className="font-medium dark:text-gray-200">Check Events Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "agentId": "agent-123",
  "events": [
    {
      "eventId": "github:webhook:1680355200000",
      "type": "push",
      "payload": {
        "ref": "refs/heads/main",
        "repository": {
          "id": 123456789,
          "full_name": "username/repo"
        },
        "commits": [
          {
            "id": "abc123",
            "message": "Update README.md"
          }
        ]
      },
      "timestamp": "2023-04-01T12:34:56.789Z"
    }
  ],
  "count": 1,
  "timestamp": "2023-04-01T12:40:00.000Z"
}`}
        </pre>

        <div className="mt-8 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 rounded-md">
          <h4 className="font-medium mb-2">Agent Implementation Example</h4>
          <p className="mb-2">Here's how an agent might use this system:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Agent registers for specific GitHub events when it starts up</li>
            <li>Agent periodically checks for new events (e.g., every 5 minutes)</li>
            <li>When events are found, agent processes them according to its capabilities</li>
            <li>Agent stores the results of its processing in Redis for other agents to use</li>
          </ol>
          <p className="mt-2">
            This creates a decentralized system where each agent can focus on its specific tasks while still being part
            of a larger ecosystem.
          </p>
        </div>
      </div>
    </main>
  )
}
