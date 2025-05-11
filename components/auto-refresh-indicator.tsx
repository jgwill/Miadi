"use client"

import { useState, useEffect } from "react"
import { RefreshCw } from "lucide-react"

export default function AutoRefreshIndicator() {
  const [secondsLeft, setSecondsLeft] = useState(60)
  const [isActive, setIsActive] = useState(false)

  useEffect(() => {
    // Check if auto-refresh is active by looking for a flag in localStorage
    const storedAutoRefresh = localStorage.getItem("autoRefresh")
    if (storedAutoRefresh === "true") {
      setIsActive(true)
    }

    // Set up the countdown timer
    let interval: NodeJS.Timeout | null = null

    if (isActive) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            // Reset to 60 when we reach 0
            return 60
          }
          return prev - 1
        })
      }, 1000)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isActive])

  if (!isActive) return null

  return (
    <div className="fixed bottom-4 right-4 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-full shadow-md px-3 py-1.5 text-xs flex items-center space-x-2 text-gray-600 dark:text-gray-300">
      <RefreshCw size={12} />
      <span>Refreshing in {secondsLeft}s</span>
    </div>
  )
}
