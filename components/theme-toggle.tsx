"use client"

import { useTheme } from "@/components/theme-provider"
import { Moon, Sun } from "lucide-react"

/* An icon in the bar, a row with its word in the phone sheet (components/nav/site-nav.tsx). */
export function ThemeToggle({ withWord = false }: { withWord?: boolean }) {
  const { theme, setTheme } = useTheme()
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
  const Icon = theme === "dark" ? Sun : Moon

  return (
    <button
      type="button"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className={withWord ? "nav-sheet-row miadi-press w-full" : "nav-icon-btn miadi-press"}
      aria-label={label}
      title={label}
    >
      <Icon size={withWord ? 17 : 16} strokeWidth={1.9} aria-hidden="true" className={withWord ? "nav-row-icon" : undefined} />
      {withWord && <span className="nav-row-label">{label}</span>}
    </button>
  )
}
