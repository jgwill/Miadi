/**
 * @miadi/reference-ui/react — the React host of the reference views. The
 * markup is `renderReferenceHtml`'s, element for element (a parity test holds
 * it there), so a page rendered on the server by React and a page rendered as
 * a string look the same.
 *
 * The link element is the host's: pass `LinkComponent` (Next's `Link`) to keep
 * client navigation; the default is a plain `<a>`.
 */

import type { AnchorHTMLAttributes, ComponentType, ReactNode } from "react"
import {
  referenceClasses,
  referenceKey,
  referenceParts,
  type ReferenceView,
} from "./index.js"

export type LinkLike = ComponentType<{
  href: string
  className?: string
  title?: string
  children?: ReactNode
  [data: `data-${string}`]: string | undefined
}>

export interface ReferenceProps {
  view: ReferenceView
  /** The link text the author wrote, used when the reference carries no label. */
  children?: ReactNode
  LinkComponent?: LinkLike
}

function textOf(children: ReactNode): string | undefined {
  if (typeof children === "string") return children
  if (Array.isArray(children) && children.every((c) => typeof c === "string")) return children.join("")
  return undefined
}

/** One reference: a chip, a card, a wheel page link, or the unresolved chip. */
export function Reference({ view, children, LinkComponent }: ReferenceProps) {
  const text = textOf(children)
  const p = referenceParts(view, text)
  // A label that is not plain text (an emphasised link text) is shown as the author wrote it.
  const label: ReactNode = view.label || text !== undefined || children === undefined || children === null ? p.label : children
  const className = referenceClasses(view)
  const data = { "data-miadi-uri": view.uri, "data-miadi-resolved": view.kind === "unresolved" ? "false" : "true" }

  if (view.kind === "unresolved") {
    return (
      <span className={className} title={p.tooltip} {...data}>
        <span className="mr-ref__badge">{p.badge}</span> <span className="mr-ref__label">{label}</span>{" "}
        <span className="mr-ref__note">{p.note}</span>
      </span>
    )
  }
  const Link: LinkLike = LinkComponent ?? ((props) => <a {...props} />)
  if (view.show === "card" && view.kind !== "wheel") {
    return (
      <Link className={className} href={view.href} title={p.tooltip} {...data}>
        <span className="mr-ref__badge">{p.badge}</span>
        <span className="mr-ref__title">{p.title}</span>
        {p.meta ? <span className="mr-ref__meta">{p.meta}</span> : null}
      </Link>
    )
  }
  return (
    <Link className={className} href={view.href} title={p.tooltip} {...data}>
      <span className="mr-ref__badge">{p.badge}</span> <span className="mr-ref__label">{label}</span>
    </Link>
  )
}

/**
 * Find the view for an href as a markdown parser hands it over. `views` is
 * what `prepareReferenceViews` returned, or the same entries as a plain
 * object after crossing from a server component to a client one.
 */
export function lookupView(
  views: ReadonlyMap<string, ReferenceView> | Readonly<Record<string, ReferenceView>>,
  href: string | undefined,
): ReferenceView | undefined {
  if (!href) return undefined
  const key = referenceKey(href)
  if (views instanceof Map) return views.get(key)
  // Own keys only: `constructor` or `__proto__` read from a plain object is not a view (#713, V1).
  return Object.hasOwn(views, key) ? (views as Record<string, ReferenceView>)[key] : undefined
}

/**
 * A link override for react-markdown (`components={{ a }}`): a reference href
 * with a prepared view renders as a Reference; every other link renders as the
 * plain anchor it was, its attributes intact.
 */
export function createReferenceLink(
  views: ReadonlyMap<string, ReferenceView> | Readonly<Record<string, ReferenceView>>,
  options: { LinkComponent?: LinkLike; externalLinksInNewTab?: boolean } = {},
) {
  // Typed as an anchor's own props, so it fits react-markdown's `components.a`
  // (an index signature did not, reported on jgwill/Miadi#713).
  return function ReferenceLink(props: AnchorHTMLAttributes<HTMLAnchorElement> & { node?: unknown; children?: ReactNode }) {
    const { node: _node, ...rest } = props
    const view = lookupView(views, props.href)
    if (view) return <Reference view={view} LinkComponent={options.LinkComponent}>{props.children}</Reference>
    if (options.externalLinksInNewTab && typeof props.href === "string" && /^https?:\/\//.test(props.href)) {
      return <a {...rest} target="_blank" rel="noreferrer" />
    }
    return <a {...rest} />
  }
}
