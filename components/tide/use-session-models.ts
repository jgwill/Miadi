"use client"

import { useEffect, useState } from "react"
import type { SessionModel } from "@/lib/tide-team-session"

let pending: Promise<SessionModel[]> | null = null

/** One read for the page; a read that failed is asked again by the next part that needs it. */
function readModels(): Promise<SessionModel[]> {
  pending ??= fetch("/api/tide/models", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`/api/tide/models answered ${r.status}`))))
    .then((d) => (Array.isArray(d?.models) ? (d.models as SessionModel[]) : []))
    .catch(() => {
      pending = null
      return []
    })
  return pending
}

/** The models a session may start on (/api/tide/models). Empty until read: a session then starts on its launcher's own. */
export function useSessionModels(): readonly SessionModel[] {
  const [models, setModels] = useState<readonly SessionModel[]>([])
  useEffect(() => {
    let live = true
    void readModels().then((read) => {
      if (live) setModels(read)
    })
    return () => {
      live = false
    }
  }, [])
  return models
}
