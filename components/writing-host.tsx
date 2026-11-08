"use client"

/**
 * Whether this page is being read on the writing host (Episode 567, S4), and where a
 * link goes from there. The layout provides the factory's origin only on that host, so
 * everywhere else `useOutside` hands back the path it was given. Ref: jgwill/Miadi#780.
 */

import { createContext, forwardRef, useCallback, useContext, type ComponentPropsWithoutRef, type ReactNode } from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

const FactoryOrigin = createContext<string | null>(null)

/** Which restricted host a page is on: the writing host, or the explorer host (jgwill/Miadi#966). */
export type RestrictedPlace = "writing" | "explorer"
const Place = createContext<RestrictedPlace>("writing")

export function WritingHostProvider({ factoryOrigin, place = "writing", children }: { factoryOrigin: string | null; place?: RestrictedPlace; children: ReactNode }) {
  return (
    <FactoryOrigin.Provider value={factoryOrigin}>
      <Place.Provider value={place}>{children}</Place.Provider>
    </FactoryOrigin.Provider>
  )
}

/** Which restricted host this is. Read it only where `useOnWritingHost` is true. */
export function useRestrictedPlace(): RestrictedPlace {
  return useContext(Place)
}

export function useOnWritingHost(): boolean {
  return useContext(FactoryOrigin) !== null
}

/** A page the writing host does not reach opens at the factory; on any other host the path stays as written. */
export function useOutside(): (path: string) => string {
  const origin = useContext(FactoryOrigin)
  return useCallback((path: string) => (origin === null ? path : `${origin}${path}`), [origin])
}

/** The open-elsewhere icon for a link that leaves the writing host. Nothing on any other host. */
export function OutsideMark() {
  const origin = useContext(FactoryOrigin)
  if (origin === null) return null
  return <ArrowUpRight aria-hidden size={15} strokeWidth={1.9} style={{ flex: "0 0 auto", display: "inline", marginLeft: 4 }} />
}

/**
 * A link to a page the writing host does not reach. On that host it opens at the factory, in
 * its own tab so the desk stays open, and carries the open-elsewhere icon; anywhere else it
 * is the plain Link it replaced.
 */
export const OutsideLink = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<"a"> & { href: string }>(function OutsideLink({ href, children, className, ...rest }, ref) {
  const origin = useContext(FactoryOrigin)
  if (origin === null) {
    return (
      <Link ref={ref} href={href} className={className} {...rest}>
        {children}
      </Link>
    )
  }
  return (
    <a ref={ref} href={`${origin}${href}`} target="_blank" rel="noreferrer" title="Opens at the factory" className={`miadi-press ${className ?? ""}`} {...rest}>
      {children}
      <OutsideMark />
    </a>
  )
})
