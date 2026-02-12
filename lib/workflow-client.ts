import { Client } from "@upstash/workflow"

// Initialize Workflow client
const workflowClient = new Client({
  token: process.env.QSTASH_TOKEN || "",
})

/**
 * Trigger a workflow
 * @param url The URL of the workflow endpoint
 * @param body The body to send to the workflow
 * @param headers Optional headers to include in the request
 * @param workflowRunId Optional custom workflow run ID
 * @param retries Number of retries for the initial request (default: 3)
 * @returns The result of the workflow trigger
 */
export async function triggerWorkflow(
  url: string,
  body: any,
  headers: Record<string, string> = {},
  workflowRunId?: string,
  retries = 3,
) {
  return await workflowClient.trigger({
    url,
    body,
    headers,
    workflowRunId,
    retries,
  })
}

/**
 * Publish a message to QStash
 * @param url The URL to publish the message to
 * @param body The body of the message
 * @param options Additional options for the message
 * @returns The result of the publish operation
 */
export async function publishMessage(
  url: string,
  body: any,
  options: {
    headers?: Record<string, string>
    delay?: number
    deduplicationId?: string
    retries?: number
  } = {},
) {
  const { headers, delay, deduplicationId, retries } = options

  return await workflowClient.publishJSON({
    url,
    body,
    headers,
    delay,
    deduplicationId,
    retries,
  })
}

/**
 * Check if a workflow is waiting for an event
 * @param workflowRunId The ID of the workflow run
 * @param eventName The name of the event to check for
 * @returns True if the workflow is waiting for the event, false otherwise
 */
export async function isWorkflowWaitingForEvent(workflowRunId: string, eventName: string): Promise<boolean> {
  try {
    // This is a simplified implementation
    // In a real-world scenario, you would need to check the workflow state
    // using the Upstash Workflow API
    return true
  } catch (error) {
    console.error("Error checking if workflow is waiting for event:", error)
    return false
  }
}

/**
 * Notify a workflow about an event
 * @param workflowRunId The ID of the workflow run
 * @param eventName The name of the event
 * @param eventData The data associated with the event
 * @returns The result of the notification
 */
export async function notifyWorkflow(workflowRunId: string, eventName: string, eventData: any) {
  // This is a simplified implementation
  // In a real-world scenario, you would use the Upstash Workflow API
  // to notify the workflow about the event

  // For now, we'll make a request to our own API
  // Prefer THREEWAY_TOKEN if available, otherwise use ITERAX_TOKEN_WRITER
  const authToken = process.env.THREEWAY_TOKEN || process.env.ITERAX_TOKEN_WRITER || ""

  const response = await fetch("/api/workflow/notify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({
      workflowRunId,
      eventName,
      eventData,
    }),
  })

  if (!response.ok) {
    throw new Error(`Failed to notify workflow: ${response.statusText}`)
  }

  return await response.json()
}
