"use client"

import { useState, useEffect } from "react"
import { setAuthToken, clearAuthToken, hasAuthToken } from "@/lib/client-auth"

interface AuthTokenInputProps {
  onAuthChange?: (isAuthenticated: boolean) => void
}

export function AuthTokenInput({ onAuthChange }: AuthTokenInputProps) {
  const [token, setToken] = useState("")
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [showInput, setShowInput] = useState(false)

  useEffect(() => {
    const authenticated = hasAuthToken()
    setIsAuthenticated(authenticated)
    setShowInput(!authenticated)
    onAuthChange?.(authenticated)
  }, [onAuthChange])

  const handleSaveToken = () => {
    if (token.trim()) {
      setAuthToken(token.trim())
      setIsAuthenticated(true)
      setShowInput(false)
      onAuthChange?.(true)
    }
  }

  const handleClearToken = () => {
    clearAuthToken()
    setToken("")
    setIsAuthenticated(false)
    setShowInput(true)
    onAuthChange?.(false)
  }

  const handleToggleInput = () => {
    setShowInput(!showInput)
  }

  if (isAuthenticated && !showInput) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <span className="text-green-600 dark:text-green-400">✓ Authenticated</span>
        <button
          onClick={handleToggleInput}
          className="text-blue-600 dark:text-blue-400 hover:underline"
        >
          Change Token
        </button>
        <button
          onClick={handleClearToken}
          className="text-red-600 dark:text-red-400 hover:underline"
        >
          Clear
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {!isAuthenticated && (
        <div className="text-sm text-amber-600 dark:text-amber-400">
          ⚠ Authentication required to view key content
        </div>
      )}
      
      {showInput && (
        <div className="flex items-center gap-2">
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Enter MIADI_API_TOKEN_READER"
            className="flex-1 text-sm border border-gray-300 dark:border-gray-700 rounded px-2 py-1 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
            onKeyDown={(e) => e.key === 'Enter' && handleSaveToken()}
          />
          <button
            onClick={handleSaveToken}
            disabled={!token.trim()}
            className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save
          </button>
          {isAuthenticated && (
            <button
              onClick={() => setShowInput(false)}
              className="text-sm text-gray-600 dark:text-gray-400 hover:underline"
            >
              Cancel
            </button>
          )}
        </div>
      )}
    </div>
  )
}
