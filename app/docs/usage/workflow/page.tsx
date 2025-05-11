export default function WorkflowApiUsage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between p-4 sm:p-6 md:p-8">
      <div className="max-w-2xl w-full bg-white dark:bg-gray-800 p-4 sm:p-6 md:p-8 rounded-lg shadow-md">
        <h1 className="text-4xl font-bold mb-8 text-center dark:text-white">Upstash Workflow API</h1>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">Workflow API Usage</h2>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Triggering Workflows</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/workflow</code>
            <p className="mt-2 text-sm dark:text-gray-300">Request body:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "url": "https://your-workflow-endpoint.com",
  "body": { 
    // Your workflow payload
    "task": "process_data",
    "data": { ... }
  },
  "headers": { 
    // Optional headers
    "Content-Type": "application/json" 
  },
  "workflowRunId": "custom-id-123", // Optional
  "retries": 3, // Optional, default is 3
  "metadata": { 
    // Optional metadata to store with the workflow run
    "agent": "agent-name",
    "priority": "high"
  }
}`}</pre>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Checking Workflow Status</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/workflow?workflowRunId=your-workflow-run-id</code>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Notifying Workflows of Events</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/workflow/notify</code>
            <p className="mt-2 text-sm dark:text-gray-300">Request body:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "workflowRunId": "your-workflow-run-id",
  "eventName": "data_processed",
  "eventData": {
    // Event-specific data
    "result": "success",
    "processedItems": 42
  }
}`}</pre>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Checking Workflow Events</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">
              GET /api/workflow/notify?workflowRunId=your-workflow-run-id&eventName=data_processed
            </code>
            <p className="mt-2 text-sm dark:text-gray-300">
              The eventName parameter is optional. If omitted, all events for the workflow run will be returned.
            </p>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">GitHub Webhook Integration</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-2 text-sm dark:text-gray-300">Configure your GitHub repository to send webhooks to:</p>
            <code className="text-sm dark:text-gray-300">POST /api/workflow/webhook</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              The API will automatically trigger the appropriate workflow based on the event type.
            </p>
            <p className="mt-2 text-sm dark:text-gray-300">
              Configure the following environment variables to map GitHub events to workflows:
            </p>
            <ul className="mt-1 text-sm dark:text-gray-300 list-disc list-inside">
              <li>WORKFLOW_URL_PUSH - For push events</li>
              <li>WORKFLOW_URL_PULL_REQUEST - For pull request events</li>
              <li>WORKFLOW_URL_ISSUES - For issues events</li>
              <li>WORKFLOW_URL_ISSUE_COMMENT - For issue comment events</li>
              <li>WORKFLOW_URL_DEFAULT - For other event types</li>
            </ul>
          </div>
        </section>

        <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Authentication</h3>
        <p className="mb-4 dark:text-gray-300">All workflow APIs require Writer Token authentication:</p>
        <div className="space-y-2 mb-6">
          <div>
            <p className="font-medium dark:text-gray-300">Writer Token (Required for all workflow operations):</p>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">{`Authorization: Bearer ITERAX_TOKEN_WRITER`}</pre>
          </div>
        </div>

        <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Example Responses</h3>

        <h4 className="font-medium mt-4 dark:text-gray-200">Trigger Workflow Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "workflowRunId": "wf_123456789",
  "message": "Workflow triggered successfully",
  "timestamp": "2023-04-01T12:34:56.789Z"
}`}
        </pre>

        <h4 className="font-medium dark:text-gray-200">Workflow Status Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "workflowRunId": "wf_123456789",
  "info": {
    "status": "triggered",
    "url": "https://your-workflow-endpoint.com",
    "timestamp": "2023-04-01T12:34  "triggered",
    "url": "https://your-workflow-endpoint.com",
    "timestamp": "2023-04-01T12:34:56.789Z",
    "metadata": {
      "agent": "agent-name",
      "priority": "high"
    }
  },
  "timestamp": "2023-04-01T12:35:00.123Z"
}`}
        </pre>

        <h4 className="font-medium dark:text-gray-200">Notify Workflow Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "message": "Event notification sent to workflow",
  "workflowRunId": "wf_123456789",
  "eventName": "data_processed",
  "eventId": "workflow:event:wf_123456789:data_processed:1680355200000",
  "timestamp": "2023-04-01T12:40:00.000Z"
}`}
        </pre>

        <h4 className="font-medium dark:text-gray-200">Workflow Events Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "workflowRunId": "wf_123456789",
  "eventName": "data_processed",
  "events": [
    {
      "workflowRunId": "wf_123456789",
      "eventName": "data_processed",
      "eventData": {
        "result": "success",
        "processedItems": 42
      },
      "timestamp": "2023-04-01T12:40:00.000Z",
      "eventId": "workflow:event:wf_123456789:data_processed:1680355200000"
    }
  ],
  "count": 1,
  "timestamp": "2023-04-01T12:45:00.000Z"
}`}
        </pre>

        <h3 className="text-xl font-medium mt-6 mb-2 dark:text-gray-200">Error Responses</h3>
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
            <h4 className="font-medium dark:text-gray-200">Missing Parameters (400)</h4>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
              {`{
  "error": "Missing parameters",
  "message": "Workflow endpoint URL is required"
}`}
            </pre>
          </div>

          <div>
            <h4 className="font-medium dark:text-gray-200">Workflow Run Not Found (404)</h4>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
              {`{
  "error": "Workflow run not found",
  "message": "No information found for workflow run ID: your-workflow-run-id"
}`}
            </pre>
          </div>
        </div>

        <div className="mt-8 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-md">
          <h4 className="font-medium mb-2">Important Notes</h4>
          <ul className="list-disc list-inside space-y-1">
            <li>Workflows are durable and can survive temporary outages [^1]</li>
            <li>You can run long-running executions beyond serverless time limits [^1]</li>
            <li>Workflows can wait for external events before proceeding [^1]</li>
            <li>The QSTASH_TOKEN environment variable must be set for the API to work</li>
            <li>For GitHub webhooks, set the GITHUB_WEBHOOK_SECRET environment variable</li>
          </ul>
        </div>
      </div>
    </main>
  )
}
