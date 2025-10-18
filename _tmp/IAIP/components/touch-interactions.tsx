"use client"

import type React from "react"

import { useState, useRef, useEffect, type ReactNode } from "react"

interface TouchFeedbackProps {
  children: ReactNode
  className?: string
  onTap?: () => void
  disabled?: boolean
  hapticFeedback?: boolean
}

export function TouchFeedback({
  children,
  className = "",
  onTap,
  disabled = false,
  hapticFeedback = true,
}: TouchFeedbackProps) {
  const [isPressed, setIsPressed] = useState(false)
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([])
  const elementRef = useRef<HTMLDivElement>(null)
  const rippleIdRef = useRef(0)

  const triggerHapticFeedback = () => {
    if (hapticFeedback && "vibrate" in navigator) {
      navigator.vibrate(10) // Light haptic feedback
    }
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled) return

    setIsPressed(true)
    triggerHapticFeedback()

    // Create ripple effect
    const rect = elementRef.current?.getBoundingClientRect()
    if (rect) {
      const touch = e.touches[0]
      const x = touch.clientX - rect.left
      const y = touch.clientY - rect.top

      const newRipple = {
        id: rippleIdRef.current++,
        x,
        y,
      }

      setRipples((prev) => [...prev, newRipple])

      // Remove ripple after animation
      setTimeout(() => {
        setRipples((prev) => prev.filter((ripple) => ripple.id !== newRipple.id))
      }, 600)
    }
  }

  const handleTouchEnd = () => {
    if (disabled) return

    setIsPressed(false)
    if (onTap) {
      onTap()
    }
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if (disabled) return

    setIsPressed(true)

    // Create ripple effect for mouse clicks too
    const rect = elementRef.current?.getBoundingClientRect()
    if (rect) {
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top

      const newRipple = {
        id: rippleIdRef.current++,
        x,
        y,
      }

      setRipples((prev) => [...prev, newRipple])

      setTimeout(() => {
        setRipples((prev) => prev.filter((ripple) => ripple.id !== newRipple.id))
      }, 600)
    }
  }

  const handleMouseUp = () => {
    if (disabled) return

    setIsPressed(false)
    if (onTap) {
      onTap()
    }
  }

  return (
    <div
      ref={elementRef}
      className={`
        relative overflow-hidden select-none cursor-pointer
        transition-all duration-150 ease-out
        ${isPressed ? "scale-95 brightness-95" : "scale-100"}
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        ${className}
      `}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => setIsPressed(false)}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => setIsPressed(false)}
      style={{
        WebkitTapHighlightColor: "transparent",
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
      }}
    >
      {children}

      {/* Ripple effects */}
      {ripples.map((ripple) => (
        <div
          key={ripple.id}
          className="absolute pointer-events-none"
          style={{
            left: ripple.x,
            top: ripple.y,
            transform: "translate(-50%, -50%)",
          }}
        >
          <div
            className="w-0 h-0 bg-white/20 rounded-full animate-ping"
            style={{
              animation: "ripple 0.6s ease-out forwards",
            }}
          />
        </div>
      ))}

      <style jsx>{`
        @keyframes ripple {
          to {
            width: 200px;
            height: 200px;
            opacity: 0;
          }
        }
      `}</style>
    </div>
  )
}

interface SwipeGestureProps {
  children: ReactNode
  onSwipeLeft?: () => void
  onSwipeRight?: () => void
  onSwipeUp?: () => void
  onSwipeDown?: () => void
  threshold?: number
  className?: string
}

export function SwipeGesture({
  children,
  onSwipeLeft,
  onSwipeRight,
  onSwipeUp,
  onSwipeDown,
  threshold = 50,
  className = "",
}: SwipeGestureProps) {
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null)
  const [touchEnd, setTouchEnd] = useState<{ x: number; y: number } | null>(null)

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0]
    setTouchStart({ x: touch.clientX, y: touch.clientY })
    setTouchEnd(null)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    const touch = e.touches[0]
    setTouchEnd({ x: touch.clientX, y: touch.clientY })
  }

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return

    const deltaX = touchStart.x - touchEnd.x
    const deltaY = touchStart.y - touchEnd.y
    const absDeltaX = Math.abs(deltaX)
    const absDeltaY = Math.abs(deltaY)

    // Determine if it's a horizontal or vertical swipe
    if (absDeltaX > absDeltaY) {
      // Horizontal swipe
      if (absDeltaX > threshold) {
        if (deltaX > 0 && onSwipeLeft) {
          onSwipeLeft()
        } else if (deltaX < 0 && onSwipeRight) {
          onSwipeRight()
        }
      }
    } else {
      // Vertical swipe
      if (absDeltaY > threshold) {
        if (deltaY > 0 && onSwipeUp) {
          onSwipeUp()
        } else if (deltaY < 0 && onSwipeDown) {
          onSwipeDown()
        }
      }
    }

    setTouchStart(null)
    setTouchEnd(null)
  }

  return (
    <div
      className={className}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
      }}
    >
      {children}
    </div>
  )
}

interface LongPressProps {
  children: ReactNode
  onLongPress: () => void
  delay?: number
  className?: string
}

export function LongPress({ children, onLongPress, delay = 500, className = "" }: LongPressProps) {
  const [isLongPressing, setIsLongPressing] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  const startLongPress = () => {
    setIsLongPressing(true)
    timeoutRef.current = setTimeout(() => {
      onLongPress()
      setIsLongPressing(false)

      // Haptic feedback for long press
      if ("vibrate" in navigator) {
        navigator.vibrate([50, 50, 50]) // Pattern for long press
      }
    }, delay)
  }

  const cancelLongPress = () => {
    setIsLongPressing(false)
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  return (
    <div
      className={`
        transition-all duration-150
        ${isLongPressing ? "scale-105 brightness-110" : "scale-100"}
        ${className}
      `}
      onTouchStart={startLongPress}
      onTouchEnd={cancelLongPress}
      onTouchCancel={cancelLongPress}
      onMouseDown={startLongPress}
      onMouseUp={cancelLongPress}
      onMouseLeave={cancelLongPress}
      style={{
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
      }}
    >
      {children}
    </div>
  )
}
