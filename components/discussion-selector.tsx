"use client"

import { useState, useEffect } from "react"

export interface DiscussionThread {
  id: string
  title: string
  memoryKey: string
}

const DISCUSSION_THREADS: DiscussionThread[] = [
  { id: "default", title: "General Discussion", memoryKey: "general" },
  { id: "project", title: "Project Planning", memoryKey: "project_planning" },
  { id: "creative", title: "Creative Writing", memoryKey: "creative_writing" },
  { id: "technical", title: "Technical Discussion", memoryKey: "technical_support" },
]

interface DiscussionSelectorProps {
  onThreadChange?: (thread: DiscussionThread) => void
}

export function DiscussionSelector({ onThreadChange }: DiscussionSelectorProps) {
  const [selectedThread, setSelectedThread] = useState<DiscussionThread>(DISCUSSION_THREADS[0])

  useEffect(() => {
    if (onThreadChange) {
      onThreadChange(selectedThread)
    }
  }, [selectedThread, onThreadChange])

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const thread = DISCUSSION_THREADS.find(t => t.id === e.target.value)
    if (thread) {
      setSelectedThread(thread)
    }
  }

  return (
    <div className="mb-4 w-full">
      <label 
        htmlFor="discussion-selector" 
        className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
      >
        Discussion Thread
      </label>
      <select
        id="discussion-selector"
        value={selectedThread.id}
        onChange={handleChange}
        className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {DISCUSSION_THREADS.map((thread) => (
          <option key={thread.id} value={thread.id}>
            {thread.title}
          </option>
        ))}
      </select>
      <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Memory Key: <span className="font-mono">{selectedThread.memoryKey}</span>
      </div>
    </div>
  )
}
