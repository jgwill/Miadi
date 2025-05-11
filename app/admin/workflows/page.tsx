"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

interface WorkflowRun {
  workflowRunId: string
  status: string
  url: string
  timestamp: string
  metadata?: Record<string, any>
  lastEvent?: {
    eventName: string
    eventId: string
    timestamp: string
  }
}

export default function WorkflowsPage() {
  const [workflowRuns, setWorkflowRuns] = useState<WorkflowRun[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState("")
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [selectedRun, setSelectedRun] = useState<WorkflowRun | null>(null)
  const [events, setEvents] = useState<any[]>([])
  const [isLoadingEvents, setIsLoadingEvents] = useState(false)
  const router = useRouter()

  // Fetch workflow runs
  const fetchWorkflowRuns = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch("/api/workflow/list", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        if (response.status === 401) {
          setIsAuthenticated(false)
          throw new Error("Unauthorized. Please provide a valid token.")
        }
        throw new Error(`Error: ${response.status}`)
      }

      const data = await response.json()
      setWorkflowRuns(data.runs || [])
      setIsAuthenticated(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  // Fetch events for a specific workflow run
  const fetchWorkflowEvents = async (workflowRunId: string) => {
    try {
      setIsLoadingEvents(true)
      setError(null)

      const response = await fetch(`/api/workflow/notify?workflowRunId=${encodeURIComponent(workflowRunId)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error(`Error: ${response.status}`)
      }

      const data = await response.json()
      setEvents(data.events || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoadingEvents(false)
    }
  }

  // Handle authentication
  const handleAuthenticate = () => {
    if (!token.trim()) {
      setError("Please enter a token")
      return
    }

    fetchWorkflowRuns()
  }

  // Handle run selection
  const handleSelectRun = (run: WorkflowRun) => {
    setSelectedRun(run)
    fetchWorkflowEvents(run.workflowRunId)
  }

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString()
  }

  // Format JSON
  const formatJson = (json: any) => {
    return JSON.stringify(json, null, 2)
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-2 sm:p-4">
      <div className="w-full max-w-6xl bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-lg shadow-md">
        <h1 className="text-2xl font-bold mb-6 text-center dark:text-white">Workflow Management</h1>

        {!isAuthenticated ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="token" className="block text-sm font-medium dark:text-gray-300">
                Writer Token
              </label>
              <input
                id="token"
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                placeholder="Enter your writer token"
              />
            </div>
            <button
              onClick={handleAuthenticate}
              disabled={isLoading}
              className="w-full bg-blue-600 dark:bg-blue-700 text-white py-2 rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {isLoading ? "Authenticating..." : "Authenticate"}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold dark:text-white">Workflow Runs</h2>
              <button
                onClick={fetchWorkflowRuns}
                disabled={isLoading}
                className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
              >
                {isLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Workflow runs list */}
              <div className="md:col-span-1 bg-gray-50 dark:bg-gray-900 rounded-lg p-4 overflow-auto max-h-[70vh]">
                {isLoading ? (
                  <p className="text-center text-gray-500 dark:text-gray-400">Loading workflow runs...</p>
                ) : workflowRuns.length === 0 ? (
                  <p className="text-center text-gray-500 dark:text-gray-400">No workflow runs found.</p>
                ) : (
                  <ul className="space-y-2">
                    {workflowRuns.map((run) => (
                      <li key={run.workflowRunId}>
                        <button
                          onClick={() => handleSelectRun(run)}
                          className={`w-full text-left p-3 rounded-md border ${
                            selectedRun?.workflowRunId === run.workflowRunId
                              ? "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800"
                              : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700"
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div className="truncate font-medium dark:text-gray-200" title={run.workflowRunId}>
                              {run.workflowRunId}
                            </div>
                            <span
                              className={`text-xs px-2 py-1 rounded-full ${
                                run.status === "triggered"
                                  ? "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300"
                                  : run.status === "completed"
                                    ? "bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300"
                                    : run.status === "failed"
                                      ? "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300"
                                      : "bg-gray-100 text-gray-800 dark:bg-gray-900/50 dark:text-gray-300"
                              }`}
                            >
                              {run.status}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {formatDate(run.timestamp)}
                          </div>
                          {run.lastEvent && (
                            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              Last event: {run.lastEvent.eventName}
                            </div>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Workflow details */}
              <div className="md:col-span-2">
                {selectedRun ? (
                  <div className="space-y-4">
                    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                      <h3 className="text-lg font-medium mb-2 dark:text-white">Workflow Details</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">ID</p>
                          <p className="dark:text-gray-200">{selectedRun.workflowRunId}</p>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Status</p>
                          <p className="dark:text-gray-200">{selectedRun.status}</p>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">URL</p>
                          <p className="dark:text-gray-200 truncate" title={selectedRun.url}>
                            {selectedRun.url}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Timestamp</p>
                          <p className="dark:text-gray-200">{formatDate(selectedRun.timestamp)}</p>
                        </div>
                      </div>

                      {selectedRun.metadata && Object.keys(selectedRun.metadata).length > 0 && (
                        <div className="mt-4">
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Metadata</p>
                          <pre className="bg-gray-50 dark:bg-gray-900 p-2 rounded-md text-xs overflow-auto max-h-40 dark:text-gray-300">
                            {formatJson(selectedRun.metadata)}
                          </pre>
                        </div>
                      )}
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                      <h3 className="text-lg font-medium mb-2 dark:text-white">Events</h3>
                      {isLoadingEvents ? (
                        <p className="text-center text-gray-500 dark:text-gray-400">Loading events...</p>
                      ) : events.length === 0 ? (
                        <p className="text-center text-gray-500 dark:text-gray-400">
                          No events found for this workflow run.
                        </p>
                      ) : (
                        <div className="space-y-3 max-h-96 overflow-auto">
                          {events.map((event, index) => (
                            <div
                              key={index}
                              className="bg-gray-50 dark:bg-gray-900 p-3 rounded-md border border-gray-200 dark:border-gray-700"
                            >
                              <div className="flex justify-between items-start">
                                <div className="font-medium dark:text-gray-200">{event.eventName}</div>
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                  {formatDate(event.timestamp)}
                                </div>
                              </div>
                              {event.eventData && (
                                <pre className="mt-2 bg-white dark:bg-gray-800 p-2 rounded-md text-xs overflow-auto max-h-40 dark:text-gray-300">
                                  {formatJson(event.eventData)}
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full bg-gray-50 dark:bg-gray-900 rounded-lg p-8">
                    <p className="text-gray-500 dark:text-gray-400">Select a workflow run to view details</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-md">
            {error}
          </div>
        )}
      </div>
    </main>
  )
}
