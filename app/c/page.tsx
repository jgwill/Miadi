"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"
import { GlyphSearchPanel } from "@/components/glyph-search-panel"

export default function ClusterSearchPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const router = useRouter()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchTerm.trim()) {
      router.push(`/c/${encodeURIComponent(searchTerm.trim())}`)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
        <h1 className="text-2xl font-bold mb-6 text-center dark:text-white">Key Cluster Search</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="search-term" className="block text-sm font-medium dark:text-gray-300">
              Enter a search term to find related keys
            </label>
            <div className="relative">
              <input
                id="search-term"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full border border-gray-300 dark:border-gray-700 rounded-md pl-10 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                placeholder="Enter search term"
              />
              <Search
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500"
                size={18}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!searchTerm.trim()}
            className="w-full bg-blue-600 dark:bg-blue-700 text-white py-2 rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
          >
            Search
          </button>
        </form>

        <div className="mt-6">
          <GlyphSearchPanel />
        </div>

        <div className="mt-6 text-sm text-gray-500 dark:text-gray-400">
          <p>Examples:</p>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li>
              <button
                onClick={() => {
                  setSearchTerm("user")
                  router.push("/c/user")
                }}
                className="text-blue-600 dark:text-blue-400 hover:underline"
              >
                user
              </button>
              {" - Find all keys containing 'user'"}
            </li>
            <li>
              <button
                onClick={() => {
                  setSearchTerm("config")
                  router.push("/c/config")
                }}
                className="text-blue-600 dark:text-blue-400 hover:underline"
              >
                config
              </button>
              {" - Find all configuration keys"}
            </li>
            <li>
              <button
                onClick={() => {
                  setSearchTerm("temp")
                  router.push("/c/temp")
                }}
                className="text-blue-600 dark:text-blue-400 hover:underline"
              >
                temp
              </button>
              {" - Find all temporary keys"}
            </li>
          </ul>
        </div>
      </div>
    </main>
  )
}
