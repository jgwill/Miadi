"use client"

/**
 * Whether this page is being read on the writing host (Episode 567, S4), and where a
 * link goes from there. The layout provides the factory's origin only on that host, so
 * everywhere else `useOutside` hands back the path it was given. Ref: jgwill/Miadi#780.
 */

import { createContext, useCallback, useContext, type ReactNode } from "react"

const FactoryOrigin = createContext<string | null>(null)

export function WritingHostProvider({ factoryOrigin, children }: { factoryOrigin: string | null; children: ReactNode }) {
  return <FactoryOrigin.Provider value={factoryOrigin}>{children}</FactoryOrigin.Provider>
}

export function useOnWritingHost(): boolean {
  return useContext(FactoryOrigin) !== null
}

/** A page the writing host does not reach opens at the factory; on any other host the path stays as written. */
export function useOutside(): (path: string) => string {
  const origin = useContext(FactoryOrigin)
  return useCallback((path: string) => (origin === null ? path : `${origin}${path}`), [origin])
}
