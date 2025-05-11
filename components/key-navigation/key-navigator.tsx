"use client"

import type React from "react"

import { useState, useEffect, useCallback } from "react"

export interface KeyNavigationItem {
  key: string
  content?: any
  metadata?: Record<string, any>
}

export interface KeyNavigatorProps {
  items: KeyNavigationItem[]
  initialIndex?: number
  onNavigate?: (item: KeyNavigationItem, index: number) => void
  onExit?: () => void
  keyboardEnabled?: boolean
  children: (props: KeyNavigatorChildProps) => React.ReactNode
  navigationKeys?: {
    previous: string
    next: string
    exit: string
  }
}

export interface KeyNavigatorChildProps {
  currentItem: KeyNavigationItem | null
  currentIndex: number
  totalItems: number
  hasPrevious: boolean
  hasNext: boolean
  navigatePrevious: () => void
  navigateNext: () => void
  exit: () => void
  isNavigating: boolean
}

/**
 * KeyNavigator - A standalone component for navigating through a list of keys
 *
 * This component provides keyboard navigation and state management for moving
 * through a list of keys or items. It's designed to be flexible and reusable
 * across different parts of the application.
 */
export function KeyNavigator({
  items,
  initialIndex = 0,
  onNavigate,
  onExit,
  keyboardEnabled = true,
  children,
  navigationKeys = {
    previous: "e",
    next: "u",
    exit: "Escape",
  },
}: KeyNavigatorProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex >= 0 && initialIndex < items.length ? initialIndex : 0)
  const [isNavigating, setIsNavigating] = useState(false)

  // Calculate navigation state
  const totalItems = items.length
  const hasPrevious = currentIndex > 0
  const hasNext = currentIndex < totalItems - 1
  const currentItem = items.length > 0 ? items[currentIndex] : null

  // Navigation functions
  const navigatePrevious = useCallback(() => {
    if (hasPrevious) {
      const newIndex = currentIndex - 1
      setCurrentIndex(newIndex)
      setIsNavigating(true)
      onNavigate?.(items[newIndex], newIndex)
    }
  }, [currentIndex, hasPrevious, items, onNavigate])

  const navigateNext = useCallback(() => {
    if (hasNext) {
      const newIndex = currentIndex + 1
      setCurrentIndex(newIndex)
      setIsNavigating(true)
      onNavigate?.(items[newIndex], newIndex)
    }
  }, [currentIndex, hasNext, items, onNavigate])

  const exit = useCallback(() => {
    onExit?.()
  }, [onExit])

  // Keyboard navigation
  useEffect(() => {
    if (!keyboardEnabled) return

    const handleKeyDown = (event: KeyboardEvent) => {
      // Only process if no input elements are focused
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) {
        return
      }

      const key = event.key.toLowerCase()

      if (key === navigationKeys.previous.toLowerCase()) {
        navigatePrevious()
        event.preventDefault()
      } else if (key === navigationKeys.next.toLowerCase()) {
        navigateNext()
        event.preventDefault()
      } else if (key === navigationKeys.exit.toLowerCase()) {
        exit()
        event.preventDefault()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [keyboardEnabled, navigatePrevious, navigateNext, exit, navigationKeys])

  // Reset navigation state after a short delay
  useEffect(() => {
    if (isNavigating) {
      const timer = setTimeout(() => {
        setIsNavigating(false)
      }, 300)
      return () => clearTimeout(timer)
    }
  }, [isNavigating])

  // Render children with navigation props
  return children({
    currentItem,
    currentIndex,
    totalItems,
    hasPrevious,
    hasNext,
    navigatePrevious,
    navigateNext,
    exit,
    isNavigating,
  })
}
