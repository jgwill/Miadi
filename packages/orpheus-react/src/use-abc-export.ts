'use client'

/**
 * `useAbcExport` — get the engraved score back out as a file, or onto paper.
 *
 * This works from the **live** `<svg>` a render already produced, which is why
 * it lives here rather than being a re-export of `@miadi/orpheus-abcjs`'s
 * `renderScoreToSvgString`. That function engraves the ABC a second time, from
 * scratch, asynchronously; by the time a user has clicked "download" the score
 * is already on the page, and a second engraving could differ from the one they
 * are looking at.
 *
 * The live node is never touched: everything below works on a clone.
 */

import { useMemo } from 'react'

import type { RenderResult } from '@miadi/orpheus-abcjs'

export interface UseAbcExportResult {
  /** A standalone SVG document, or `null` when nothing is engraved. */
  toSvgString(): string | null
  /** The same markup as an `image/svg+xml` blob, ready for `URL.createObjectURL`. */
  toSvgBlob(): Blob | null
  /** Print the score by itself, through an off-screen frame. A no-op with nothing engraved. */
  print(): void
}

interface ViewLike {
  XMLSerializer?: new () => { serializeToString: (node: Node) => string }
  Blob?: typeof Blob
}

function viewOf(node: Node): ViewLike {
  const view = node.ownerDocument?.defaultView as ViewLike | null | undefined
  return view ?? (globalThis as unknown as ViewLike)
}

/**
 * Make a cloned `<svg>` stand on its own.
 *
 * A responsive engraving carries a `viewBox` and `style="position:absolute"` and
 * no dimensions at all — abcjs sizes it from the `padding-bottom` aspect ratio it
 * wrote onto the container. Outside that container it is a 4px box in the corner
 * of the page. The `viewBox` still holds the true dimensions, so they go back on.
 */
function makeStandalone(svg: SVGSVGElement): void {
  const style = svg.getAttribute('style')
  if (style && /position\s*:\s*absolute/i.test(style)) {
    const cleaned = style
      .split(';')
      .filter((rule) => !/^\s*(position|top|left)\s*:/i.test(rule))
      .join(';')
      .replace(/^\s*;+|;+\s*$/g, '')
      .trim()
    if (cleaned) svg.setAttribute('style', cleaned)
    else svg.removeAttribute('style')
  }

  if (svg.getAttribute('width') && svg.getAttribute('height')) return
  const viewBox = svg.getAttribute('viewBox')
  if (!viewBox) return
  const parts = viewBox.trim().split(/[\s,]+/).map(Number)
  const width = parts[2]
  const height = parts[3]
  if (!Number.isFinite(width) || !Number.isFinite(height)) return
  if (!svg.getAttribute('width')) svg.setAttribute('width', String(width))
  if (!svg.getAttribute('height')) svg.setAttribute('height', String(height))
}

/**
 * `outerHTML` emits `xmlns:xlink` but **not** `xmlns="http://www.w3.org/2000/svg"`,
 * so the result is rejected by `<img src>`, by Inkscape and by every XML parser.
 * `XMLSerializer` writes the namespace; without one, it is patched on by hand
 * rather than handing back a document that will not parse.
 */
function serialize(svg: SVGSVGElement, view: ViewLike): string {
  const Serializer = view.XMLSerializer
  if (typeof Serializer === 'function') return new Serializer().serializeToString(svg)
  const markup = svg.outerHTML
  return markup.startsWith('<svg') && !markup.includes('xmlns="http://www.w3.org/2000/svg"')
    ? `<svg xmlns="http://www.w3.org/2000/svg"${markup.slice(4)}`
    : markup
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * @param result  the `RenderResult` from `useAbcScore` / `<AbcScore onRendered>`.
 *   `null` before the first engraving, and after a failed one — every member
 *   below is safe to call then and reports nothing rather than throwing.
 */
export function useAbcExport(result: RenderResult | null): UseAbcExportResult {
  return useMemo<UseAbcExportResult>(() => {
    const svg = result?.svg ?? null

    const toSvgString = (): string | null => {
      if (!svg) return null
      const clone = svg.cloneNode(true) as SVGSVGElement
      makeStandalone(clone)
      return serialize(clone, viewOf(svg))
    }

    return {
      toSvgString,

      toSvgBlob(): Blob | null {
        const markup = toSvgString()
        if (markup === null || !svg) return null
        const BlobCtor = viewOf(svg).Blob
        if (typeof BlobCtor !== 'function') return null
        return new BlobCtor([markup], { type: 'image/svg+xml;charset=utf-8' })
      },

      print(): void {
        const markup = toSvgString()
        const doc = svg?.ownerDocument
        const host = doc?.body ?? doc?.documentElement
        if (markup === null || !doc || !host) return

        // An off-screen frame, not a popup: `window.open` is what blockers
        // block, and printing the host page would print the whole app around
        // the score.
        const frame = doc.createElement('iframe')
        frame.setAttribute('aria-hidden', 'true')
        frame.setAttribute('data-ava8-print', '')
        frame.setAttribute('style', 'position:fixed;width:0;height:0;border:0;left:-9999px')
        host.appendChild(frame)

        const title = escapeText(svg?.querySelector('title')?.textContent ?? 'Score')
        const inner = frame.contentDocument
        if (inner) {
          inner.open()
          inner.write(
            `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${markup}</body></html>`,
          )
          inner.close()
        }

        const view = frame.contentWindow as (Window & { print?: () => void }) | null
        try {
          view?.focus?.()
          view?.print?.()
        } catch {
          /* a runtime with no printer — the frame still held the markup */
        }
        // After the synchronous print dialog, not during it.
        setTimeout(() => frame.remove(), 0)
      },
    }
  }, [result])
}
