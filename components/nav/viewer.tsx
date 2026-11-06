"use client"

/**
 * Who is looking, for anything in the browser that shows or hides by role: `useViewer()`, then
 * `mayReach` (lib/nav/model.ts). The layout provides the server's reading, so the first paint is
 * right. Signing in happens on a page without a route change and announces `miadi:identity`; focus
 * covers a token issued in another tab. Ref: jgwill/Miadi#318.
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { api, type Me } from "@/lib/community/client"
import { NOBODY, viewerFromMe, type Viewer } from "@/lib/nav/model"

const ViewerContext = createContext<Viewer>(NOBODY)

export function ViewerProvider({ initial, children }: { initial: Viewer; children: ReactNode }) {
  const [viewer, setViewer] = useState(initial)
  const { trusted } = initial
  const unknownAtFirst = initial.pending !== undefined

  useEffect(() => {
    let alive = true
    const refresh = async () => {
      const answer = await api<Me>("/api/identity/me").catch(() => null)
      if (!alive) return
      if (answer?.ok) setViewer(viewerFromMe(answer.data, trusted))
      else if (answer?.status === 401) setViewer({ ...NOBODY, trusted })
      // An outage is not a sign-out: whoever was here stays here, and someone not yet known stays
      // unknown instead of being offered a sign-in door.
      else setViewer((known) => (known.person ? known : { ...known, pending: "unreadable" }))
    }
    if (unknownAtFirst) void refresh()
    window.addEventListener("miadi:identity", refresh)
    window.addEventListener("focus", refresh)
    return () => {
      alive = false
      window.removeEventListener("miadi:identity", refresh)
      window.removeEventListener("focus", refresh)
    }
  }, [trusted, unknownAtFirst])

  return <ViewerContext.Provider value={viewer}>{children}</ViewerContext.Provider>
}

export function useViewer(): Viewer {
  return useContext(ViewerContext)
}
