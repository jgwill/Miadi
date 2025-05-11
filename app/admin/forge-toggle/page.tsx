"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

export default function ForgeTogglePage() {
  const [isForgeOpen, setIsForgeOpen] = useState<boolean | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState("")
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const router = useRouter()

  // Check the current forge state
  const checkForgeState = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch("/api/forge-state", {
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
      setIsForgeOpen(data.isOpen)
      setIsAuthenticated(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  // Toggle the forge state
  const toggleForgeState = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await fetch("/api/forge-state", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          state: !isForgeOpen,
        }),
      })

      if (!response.ok) {
        throw new Error(`Error: ${response.status}`)
      }

      const data = await response.json()
      setIsForgeOpen(data.isOpen)

      // Refresh the home page
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  // Handle authentication
  const handleAuthenticate = () => {
    if (!token.trim()) {
      setError("Please enter a token")
      return
    }

    checkForgeState()
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-lg shadow-md">
        <h1 className="text-2xl font-bold mb-6 text-center dark:text-white">Forge Control</h1>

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
            <div className="flex items-center justify-between">
              <span className="text-lg font-medium dark:text-gray-200">Forge Status:</span>
              <span
                className={`font-bold ${isForgeOpen ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
              >
                {isForgeOpen ? "OPEN" : "CLOSED"}
              </span>
            </div>

            <div className="flex justify-center">
              <button
                onClick={toggleForgeState}
                disabled={isLoading}
                className={`px-6 py-3 rounded-md font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                  isForgeOpen
                    ? "bg-red-600 text-white hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600 focus:ring-red-500"
                    : "bg-green-600 text-white hover:bg-green-700 dark:bg-green-700 dark:hover:bg-green-600 focus:ring-green-500"
                } disabled:opacity-50`}
              >
                {isLoading ? "Processing..." : isForgeOpen ? "Close Forge" : "Open Forge"}
              </button>
            </div>

            <div className="text-center">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {isForgeOpen
                  ? 'Closing the forge will display the "Current:ForgeClosed" content.'
                  : 'Opening the forge will display the "Current:Thread" content.'}
              </p>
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
