"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, ArrowUp } from "lucide-react"
import type { SubkeyInfo } from "@/lib/scan-subkeys"

interface SubkeyNavigatorProps {
  subkeys: SubkeyInfo[]
  currentKey: string
  parentKey: string | null
  keyType: "redstone" | "lattice"
}

export function SubkeyNavigator({ subkeys, currentKey, parentKey, keyType }: SubkeyNavigatorProps) {
  const router = useRouter()
  const [touchStartX, setTouchStartX] = useState<number | null>(null)
  const [touchEndX, setTouchEndX] = useState<number | null>(null)
  const [currentIndex, setCurrentIndex] = useState<number>(0)

  // Find the index of the current key in the subkeys array
  useEffect(() => {
    const index = subkeys.findIndex((subkey) => subkey.key === currentKey)
    if (index !== -1) {
      setCurrentIndex(index)
    }
  }, [subkeys, currentKey])

  // Handle navigation to a specific key
  const navigateToKey = (key: string) => {
    // Extract the key part without the prefix
    let navigateKey = key
    if (key.startsWith("redstones:")) {
      navigateKey = key.substring("redstones:".length)
      router.push(`/redstones/${encodeURIComponent(navigateKey)}`)
    } else if (key.startsWith("lattices:")) {
      navigateKey = key.substring("lattices:".length)
      router.push(`/lattices/${encodeURIComponent(navigateKey)}`)
    } else if (key.startsWith("lattice:")) {
      navigateKey = key.substring("lattice:".length)
      router.push(`/lattice/${encodeURIComponent(navigateKey)}`)
    }
  }

  // Navigate to the previous key
  const navigatePrevious = () => {
    if (subkeys.length > 0 && currentIndex > 0) {
      navigateToKey(subkeys[currentIndex - 1].key)
    }
  }

  // Navigate to the next key
  const navigateNext = () => {
    if (subkeys.length > 0 && currentIndex < subkeys.length - 1) {
      navigateToKey(subkeys[currentIndex + 1].key)
    }
  }

  // Navigate to the parent key
  const navigateToParent = () => {
    if (parentKey) {
      navigateToKey(parentKey)
    }
  }

  // Handle touch start event
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX)
  }

  // Handle touch move event
  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEndX(e.touches[0].clientX)
  }

  // Handle touch end event
  const handleTouchEnd = () => {
    if (!touchStartX || !touchEndX) return

    const difference = touchStartX - touchEndX
    const minSwipeDistance = 50 // Minimum distance for a swipe to be registered

    if (difference > minSwipeDistance) {
      // Swiped left, go to next
      navigateNext()
    } else if (difference < -minSwipeDistance) {
      // Swiped right, go to previous
      navigatePrevious()
    }

    // Reset touch positions
    setTouchStartX(null)
    setTouchEndX(null)
  }

  // If there are no subkeys, don't render anything
  if (subkeys.length <= 1 && !parentKey) {
    return null
  }

  return (
    <div
      className="w-full bg-gray-50 dark:bg-gray-900 rounded-md mb-4 p-2"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          {parentKey && (
            <button
              onClick={navigateToParent}
              className="p-1 mr-2 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
              title="Go to parent"
            >
              <ArrowUp size={16} />
            </button>
          )}
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {keyType === "redstone" ? "RedStone" : "Lattice"} Navigation
          </span>
        </div>
        <div className="flex items-center">
          <button
            onClick={navigatePrevious}
            disabled={currentIndex <= 0}
            className="p-1 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded disabled:opacity-50"
            title="Previous"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="text-xs text-gray-500 dark:text-gray-400 mx-2">
            {currentIndex + 1} / {subkeys.length}
          </span>
          <button
            onClick={navigateNext}
            disabled={currentIndex >= subkeys.length - 1}
            className="p-1 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded disabled:opacity-50"
            title="Next"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {subkeys.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {subkeys.map((subkey) => (
            <button
              key={subkey.key}
              onClick={() => navigateToKey(subkey.key)}
              className={`text-xs px-2 py-1 rounded-md ${
                subkey.isActive
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
                  : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
              }`}
            >
              {subkey.displayKey}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2 text-xs text-gray-500 dark:text-gray-400 text-center"></div>
    </div>
  )
}
