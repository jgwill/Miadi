"use client"

import { useTheme } from "@/components/theme-provider"
import { Moon, Sun } from "lucide-react"

/* Lives only in the nav's icon cluster (components/nav/nav-tools.tsx), so it
 * wears .nav-icon-btn like the rest of it: one hit target, one hover surface,
 * one focus ring, and hsl(var(--*)) tokens instead of the raw gray-500 /
 * dark:gray-400 pair it carried over from the deleted second bar. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode"

  return (
    <button
      type="button"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="nav-icon-btn"
      aria-label={label}
      title={label}
    >
      {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
    </button>
  )
}
