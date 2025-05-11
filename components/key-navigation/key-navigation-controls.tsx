"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import type { KeyNavigatorChildProps } from "./key-navigator"

interface KeyNavigationControlsProps extends KeyNavigatorChildProps {
  navigationKeys?: {
    previous: string
    next: string
    exit: string
  }
}

/**
 * KeyNavigationControls - UI controls for navigating between keys
 *
 * This component provides buttons for navigating to previous and next keys,
 * along with indicators for the current position.
 */
export function KeyNavigationControls({
  currentIndex,
  totalItems,
  hasPrevious,
  hasNext,
  navigatePrevious,
  navigateNext,
  navigationKeys = {
    previous: "e",
    next: "u",
    exit: "Escape",
  },
}: KeyNavigationControlsProps) {
  if (totalItems <= 1) return null

  return (
    <div className="flex items-center justify-between bg-gray-100 dark:bg-gray-700 px-4 py-2 border-b border-gray-200 dark:border-gray-600">
      <button
        onClick={navigatePrevious}
        disabled={!hasPrevious}
        className="flex items-center gap-1 px-3 py-1 text-sm bg-gray-200 dark:bg-gray-600 rounded hover:bg-gray-300 dark:hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        title={`Previous key (${navigationKeys.previous.toUpperCase()})`}
      >
        <ChevronLeft size={16} />
        <span>Previous</span>
        <kbd className="ml-1 px-1.5 py-0.5 text-xs bg-gray-300 dark:bg-gray-500 rounded">
          {navigationKeys.previous.toUpperCase()}
        </kbd>
      </button>

      <div className="text-sm text-gray-600 dark:text-gray-300">
        {totalItems > 0 ? `${currentIndex + 1} of ${totalItems}` : ""}
      </div>

      <button
        onClick={navigateNext}
        disabled={!hasNext}
        className="flex items-center gap-1 px-3 py-1 text-sm bg-gray-200 dark:bg-gray-600 rounded hover:bg-gray-300 dark:hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        title={`Next key (${navigationKeys.next.toUpperCase()})`}
      >
        <span>Next</span>
        <ChevronRight size={16} />
        <kbd className="ml-1 px-1.5 py-0.5 text-xs bg-gray-300 dark:bg-gray-500 rounded">
          {navigationKeys.next.toUpperCase()}
        </kbd>
      </button>
    </div>
  )
}
