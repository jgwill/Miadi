"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Bird, Clipboard, Home, Lock, Unlock, RefreshCw, RefreshCcw, Search, BookOpen, ScrollText, Volume2 } from "lucide-react"

// Add import for ThemeToggle
import { ThemeToggle } from "@/components/theme-toggle"

// Helper function to clean RedStone keys
function cleanRedstoneKey(key: string): string {
  // Remove any leading/trailing whitespace
  const trimmedKey = key.trim()

  // Remove "redstones:" prefix if present
  return trimmedKey.replace(/^redstones:/, "")
}

// Helper function to clean Lattice keys and determine the correct route
function processLatticeKey(key: string): { cleanKey: string; isSingular: boolean } {
  // Remove any leading/trailing whitespace
  const trimmedKey = key.trim()

  // Check if it has the singular prefix
  if (trimmedKey.startsWith("lattice:")) {
    return {
      cleanKey: trimmedKey.replace(/^lattice:/, ""),
      isSingular: true,
    }
  }

  // Check if it has the plural prefix or no prefix
  return {
    cleanKey: trimmedKey.replace(/^lattices:/, ""),
    isSingular: false,
  }
}

interface NavbarProps {
  forgeState: boolean
}

// Update the Navbar component to include horizontal scrolling and the theme toggle
export default function Navbar({ forgeState }: NavbarProps) {
  const [redstoneKey, setRedstoneKey] = useState("")
  const [latticeKey, setLatticeKey] = useState("")
  const [clusterTerm, setClusterTerm] = useState("")
  const [autoRefresh, setAutoRefresh] = useState(false)
  const router = useRouter()

  // Initialize autoRefresh state from localStorage
  useEffect(() => {
    const storedAutoRefresh = localStorage.getItem("autoRefresh")
    if (storedAutoRefresh === "true" && forgeState) {
      setAutoRefresh(true)
    }
  }, [forgeState])

  // Auto-refresh logic
  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null

    if (autoRefresh && forgeState) {
      intervalId = setInterval(() => {
        window.location.reload()
      }, 60000) // 60 seconds
    }

    return () => {
      if (intervalId) clearInterval(intervalId)
    }
  }, [autoRefresh, forgeState])

  const handleRedstoneKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      navigateToRedstone()
    }
  }

  const handleLatticeKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      navigateToLattice()
    }
  }

  const handleClusterTermDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      navigateToCluster()
    }
  }

  const navigateToRedstone = () => {
    if (redstoneKey.trim()) {
      // Clean the key before navigating
      const cleanedKey = cleanRedstoneKey(redstoneKey)

      // URL encode the key to handle special characters like colons
      const encodedKey = encodeURIComponent(cleanedKey)

      router.push(`/redstones/${encodedKey}`)
    }
  }

  const navigateToLattice = () => {
    if (latticeKey.trim()) {
      // Process the key to determine the correct route
      const { cleanKey, isSingular } = processLatticeKey(latticeKey)

      // URL encode the key to handle special characters like colons
      const encodedKey = encodeURIComponent(cleanKey)

      // Navigate to the appropriate route based on the prefix
      const route = isSingular ? `/lattice/${encodedKey}` : `/lattices/${encodedKey}`
      router.push(route)
    }
  }

  const navigateToCluster = () => {
    if (clusterTerm.trim()) {
      // URL encode the term to handle special characters
      const encodedTerm = encodeURIComponent(clusterTerm.trim())
      router.push(`/c/${encodedTerm}`)
    }
  }

  const handleRedstonePaste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) {
        // Set the input value to the pasted text
        setRedstoneKey(text.trim())

        // Clean the key before navigating
        const cleanedKey = cleanRedstoneKey(text)

        // URL encode the key to handle special characters like colons
        const encodedKey = encodeURIComponent(cleanedKey)

        // Navigate after a small delay to allow state update
        setTimeout(() => {
          router.push(`/redstones/${encodedKey}`)
        }, 100)
      }
    } catch (err) {
      console.error("Failed to read clipboard contents: ", err)
    }
  }

  const handleLatticePaste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) {
        // Set the input value to the pasted text
        setLatticeKey(text.trim())

        // Process the key to determine the correct route
        const { cleanKey, isSingular } = processLatticeKey(latticeKey)

        // URL encode the key to handle special characters like colons
        const encodedKey = encodeURIComponent(cleanKey)

        // Navigate after a small delay to allow state update
        setTimeout(() => {
          const route = isSingular ? `/lattice/${encodedKey}` : `/lattices/${encodedKey}`
          router.push(route)
        }, 100)
      }
    } catch (err) {
      console.error("Failed to read clipboard contents: ", err)
    }
  }

  const toggleAutoRefresh = () => {
    const newState = !autoRefresh
    setAutoRefresh(newState)

    // Dispatch a custom event to notify other components
    window.dispatchEvent(
      new CustomEvent("autoRefreshToggle", {
        detail: { enabled: newState },
      }),
    )

    // Store the state in localStorage
    localStorage.setItem("autoRefresh", newState.toString())
  }

  return (
    <nav className="border-b border-gray-200 dark:border-gray-800 py-2 px-2 sm:px-4 bg-white dark:bg-gray-900 transition-colors">
      <div className="max-w-7xl mx-auto">
        {/* Horizontally scrollable container for navbar content */}
        <div className="overflow-x-auto pb-1 hide-scrollbar">
          <div className="flex items-center justify-between min-w-max">
            {/* Left side controls */}
            <div className="flex items-center space-x-2">
              <Link
                href="/"
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                title="Home"
              >
                <Home size={18} />
              </Link>

              {/* Theme toggle button */}
              <ThemeToggle />

              {/* Forge state indicator */}
              <div
                className={`text-xs flex items-center ${forgeState ? "text-green-600 dark:text-green-400" : "text-gray-400 dark:text-gray-500"}`}
                title={forgeState ? "Forge is open" : "Forge is closed"}
              >
                {forgeState ? <Unlock size={14} className="opacity-70" /> : <Lock size={14} className="opacity-70" />}
              </div>

              {/* Auto-refresh toggle - only visible when forge is open */}
              {forgeState && (
                <button
                  onClick={toggleAutoRefresh}
                  className={`text-xs flex items-center ${autoRefresh ? "text-blue-600 dark:text-blue-400" : "text-gray-400 dark:text-gray-500"}`}
                  title={autoRefresh ? "Auto-refresh enabled (60s)" : "Enable auto-refresh (60s)"}
                >
                  {autoRefresh ? (
                    <RefreshCw size={14} className="opacity-80" />
                  ) : (
                    <RefreshCcw size={14} className="opacity-60" />
                  )}
                </button>
              )}

              {/* Cluster search link */}
              <Link
                href="/c"
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                title="Cluster Search"
              >
                <Search size={18} />
              </Link>

              {/* Articles link */}
              <Link
                href="/articles"
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                title="Articles"
              >
                <BookOpen size={18} />
              </Link>

              {/* Chronicle link */}
              <Link
                href="/chronicle"
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                title="Chronicle"
              >
                <ScrollText size={18} />
              </Link>

              {/* Voice portal link */}
              <Link
                href="/voice"
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                title="Voice"
              >
                <Volume2 size={18} />
              </Link>

              {/* MightyEagle docs link */}
              <Link
                href="/docs/mighty-eagle"
                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                title="MightyEagle Docs"
              >
                <Bird size={18} />
              </Link>
            </div>

            {/* Right side input fields */}
            <div className="flex items-center space-x-2 ml-4">
              {/* Cluster Search Input */}
              <div className="relative">
                <input
                  id="cluster-term"
                  type="text"
                  className="border border-gray-300 dark:border-gray-700 rounded-md px-2 py-1 w-[120px] sm:w-[140px] md:w-[160px] pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white dark:bg-gray-800 dark:text-gray-200"
                  placeholder="Cluster Search"
                  value={clusterTerm}
                  onChange={(e) => setClusterTerm(e.target.value)}
                  onKeyDown={handleClusterTermDown}
                  maxLength={250}
                  suppressHydrationWarning
                />
                <button
                  onClick={navigateToCluster}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  title="Search for keys"
                >
                  <Search size={14} />
                </button>
              </div>

              {/* RedStone Input */}
              <div className="relative">
                <input
                  id="redstone-key"
                  type="text"
                  className="border border-gray-300 dark:border-gray-700 rounded-md px-2 py-1 w-[140px] sm:w-[180px] md:w-[200px] pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white dark:bg-gray-800 dark:text-gray-200"
                  placeholder="RedStone Key"
                  value={redstoneKey}
                  onChange={(e) => setRedstoneKey(e.target.value)}
                  onKeyDown={handleRedstoneKeyDown}
                  maxLength={250}
                  suppressHydrationWarning
                />
                <button
                  onClick={handleRedstonePaste}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  title="Paste from clipboard"
                >
                  <Clipboard size={14} />
                </button>
              </div>

              {/* Lattice Input */}
              <div className="relative">
                <input
                  id="lattice-key"
                  type="text"
                  className="border border-gray-300 dark:border-gray-700 rounded-md px-2 py-1 w-[140px] sm:w-[180px] md:w-[200px] pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white dark:bg-gray-800 dark:text-gray-200"
                  placeholder="Lattice Key"
                  value={latticeKey}
                  onChange={(e) => setLatticeKey(e.target.value)}
                  onKeyDown={handleLatticeKeyDown}
                  maxLength={250}
                  suppressHydrationWarning
                />
                <button
                  onClick={handleLatticePaste}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  title="Paste from clipboard"
                >
                  <Clipboard size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </nav>
  )
}
