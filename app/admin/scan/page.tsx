"use client"

import { useState } from "react"

export default function ScanPage() {
  const [pattern, setPattern] = useState("*")
  const [regex, setRegex] = useState("")
  const [limit, setLimit] = useState("100")
  const [token, setToken] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [results, setResults] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  const handleScan = async () => {
    if (!isAuthenticated) {
      if (!token.trim()) {
        setError("Please enter a token")
        return
      }
    }

    try {
      setIsLoading(true)
      setError(null)

      // Build the query parameters
      const params = new URLSearchParams()
      if (pattern) params.append("pattern", pattern)
      if (regex) params.append("regex", regex)
      if (limit) params.append("limit", limit)

      const response = await fetch(`/api/scan?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || `Error: ${response.status}`)
      }

      setResults(data.keys || [])
      setIsAuthenticated(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-2 sm:p-4">
      <div className="w-full max-w-4xl bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-lg shadow-md">
        <h1 className="text-2xl font-bold mb-6 text-center dark:text-white">Redis Key Scanner</h1>

        <div className="space-y-4 mb-6">
          {!isAuthenticated && (
            <div className="space-y-2">
              <label htmlFor="token" className="block text-sm font-medium dark:text-gray-300">
                Authentication Token
              </label>
              <input
                id="token"
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                placeholder="Enter your token"
              />
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="pattern" className="block text-sm font-medium dark:text-gray-300">
              Pattern (Redis glob pattern)
            </label>
            <input
              id="pattern"
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
              placeholder="e.g., redstones:* or {redstones:*,lattices:*}"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="regex" className="block text-sm font-medium dark:text-gray-300">
              Regex Pattern (Writer token only)
            </label>
            <input
              id="regex"
              type="text"
              value={regex}
              onChange={(e) => setRegex(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
              placeholder="e.g., ^redstones:\d+$"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="limit" className="block text-sm font-medium dark:text-gray-300">
              Limit
            </label>
            <input
              id="limit"
              type="number"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              min="1"
              max="1000"
              className="w-full border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
              placeholder="Maximum number of keys to return"
            />
          </div>

          <button
            onClick={handleScan}
            disabled={isLoading}
            className="w-full bg-blue-600 dark:bg-blue-700 text-white py-2 rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
          >
            {isLoading ? "Scanning..." : "Scan Keys"}
          </button>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-md">
            {error}
          </div>
        )}

        <div>
          <h2 className="text-xl font-semibold mb-4 dark:text-white">Results ({results.length} keys)</h2>
          {results.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400 text-center italic">No keys found matching the pattern</p>
          ) : (
            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md max-h-96 overflow-y-auto">
              <ul className="space-y-1">
                {results.map((key, index) => (
                  <li key={index} className="text-sm font-mono dark:text-gray-300">
                    {key}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
