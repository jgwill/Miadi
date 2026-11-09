"use client"

import { useEffect, useState } from "react"

/**
 * Who is looking at the cockpit, read once per page from /api/identity/me.
 *
 * `person` is a signed-in person (a token or the /me cookie), never a system
 * token. `may(permission)` answers from the permissions that person's role and
 * own grants give them. With no person (a writer token, the tailnet, loopback)
 * it answers true, because the route decides there: the cockpit only hides a
 * control a named person is known not to hold, such as pressing Enter in a
 * pane (`tide_submit`, jgwill/Miadi#817).
 */
export interface TideIdentity {
  loaded: boolean
  person: { id: string; name: string } | null
  permissions: readonly string[]
  may(permission: string): boolean
}

type Read = { person: TideIdentity["person"]; permissions: string[] }

let pending: Promise<Read> | null = null

function readIdentity(): Promise<Read> {
  pending ??= fetch("/api/identity/me?anonymous=ok", { cache: "no-store" })
    .then((r) => r.json())
    .then((me): Read => {
      const person =
        !me?.error && !me?.system && me?.person?.id && me?.person?.name
          ? { id: String(me.person.id), name: String(me.person.name) }
          : null
      return { person, permissions: person && Array.isArray(me.permissions) ? me.permissions.map(String) : [] }
    })
    .catch((): Read => ({ person: null, permissions: [] }))
  return pending
}

export function useTideIdentity(): TideIdentity {
  const [read, setRead] = useState<Read & { loaded: boolean }>({ loaded: false, person: null, permissions: [] })
  useEffect(() => {
    let live = true
    void readIdentity().then((r) => {
      if (live) setRead({ loaded: true, ...r })
    })
    return () => {
      live = false
    }
  }, [])
  // An admin's role holds `*`, which reaches every Miadi permission (lib/identity.ts `may`).
  return {
    ...read,
    may: (permission) => (read.person ? read.permissions.includes(permission) || read.permissions.includes("*") : true),
  }
}
