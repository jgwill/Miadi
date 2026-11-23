"use client"

// How this server lands a registry write, said in every plan that unfolds before an act: committed and pushed on
// production, committed only, or written only on a side server whose landing is off. The page reads the mode on the
// server (`landingMode`) and gives it here once. jgwill/Miadi#1016.
import { createContext, useContext, type ReactNode } from "react"

export type LandingMode = "push" | "commit" | "off"
const Landing = createContext<LandingMode>("push")

export function LandingProvider({ mode, children }: { mode: LandingMode; children: ReactNode }) {
  return <Landing.Provider value={mode}>{children}</Landing.Provider>
}

/** The words a plan uses for what happens to the change in the chronicle. */
export function useChronicleWords(): { committed: string; commits: string; off: boolean } {
  const mode = useContext(Landing)
  if (mode === "push") return { committed: "committed and pushed to the chronicle", commits: "commits and pushes it to the chronicle", off: false }
  if (mode === "commit") return { committed: "committed to the chronicle, not pushed: this server commits only", commits: "commits it to the chronicle, not pushed: this server commits only", off: false }
  return { committed: "written here and not committed: this server does not land registry writes", commits: "writes it here without committing: this server does not land registry writes", off: true }
}
