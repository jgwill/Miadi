import { validateAbc } from '@miadi/ava8-core'

import { createJsdomView, getDocument, ownerView, withDomGlobals } from './env.js'
import { Ava8AbcjsError } from './errors.js'
import { loadAbcjs, type AbcjsSource } from './loader.js'
import type { AbcjsVisualObj } from './types.js'

/**
 * The reconciled render options.
 *
 * Where the prototype's two renderers disagreed, variant A
 * (`components/abc-notation-renderer.tsx`) wins: `responsive` and `scale` are
 * props rather than constants, all four paddings are `0`, `add_classes` is on,
 * and an empty `clickListener` is always supplied — abcjs installs its
 * note-selection handling only when one exists, and variant B omitted it.
 * Variant B's hard-coded `staffwidth: 500` / `scale: 0.8` become the defaults
 * `740` / `1`, which is what variant A used.
 */
export interface RenderOptions {
  /** `true` (default) -> abcjs `responsive: 'resize'`. */
  responsive?: boolean
  /** Default `1`. */
  scale?: number
  /** Only consulted when `responsive === false`. Default `740`. */
  staffWidth?: number
  /** Default `true`. */
  addClasses?: boolean
  /** Default `0` on every side. */
  padding?: { top?: number; right?: number; bottom?: number; left?: number }
  /** Default noop — its presence is what enables note highlighting. */
  clickListener?: (...args: unknown[]) => void
  source?: AbcjsSource
}

export interface RenderResult {
  visualObj: unknown
  svg: SVGSVGElement | null
  warnings: string[]
}

const DEFAULT_STAFF_WIDTH = 740

function noop(): void {
  /* the empty click listener variant A shipped */
}

/**
 * Translate `RenderOptions` into the snake_case bag abcjs expects.
 *
 * Additive to the absorption contract, exported so `@miadi/ava8-react` and the
 * `ava8` CLI apply one set of defaults rather than three.
 */
export function abcjsRenderParams(opts: RenderOptions = {}): Record<string, unknown> {
  const responsive = opts.responsive ?? true
  const padding = opts.padding ?? {}
  return {
    responsive: responsive ? 'resize' : undefined,
    add_classes: opts.addClasses ?? true,
    paddingtop: padding.top ?? 0,
    paddingright: padding.right ?? 0,
    paddingbottom: padding.bottom ?? 0,
    paddingleft: padding.left ?? 0,
    scale: opts.scale ?? 1,
    staffwidth: responsive ? undefined : (opts.staffWidth ?? DEFAULT_STAFF_WIDTH),
    clickListener: opts.clickListener ?? noop,
  }
}

function collectWarnings(abc: string, visualObj: AbcjsVisualObj | undefined): string[] {
  const warnings: string[] = []
  const parsed = visualObj?.warnings
  if (Array.isArray(parsed)) warnings.push(...parsed.map((w) => String(w)))
  const structural = validateAbc(abc)
  warnings.push(...structural.errors, ...structural.warnings)
  return warnings
}

/**
 * Render `abc` into `el`, replacing whatever was there.
 *
 * abcjs reads the bare `document` global rather than `el.ownerDocument`, so when
 * this runs in node the element's own view is published onto `globalThis` for
 * the duration of the call and restored immediately after.
 */
export async function renderScore(
  el: HTMLElement,
  abc: string,
  opts: RenderOptions = {},
): Promise<RenderResult> {
  const abcjs = await loadAbcjs(opts.source)
  el.innerHTML = ''

  const params = abcjsRenderParams(opts)
  const run = (): AbcjsVisualObj[] => abcjs.renderAbc(el, abc, params)
  const view = getDocument() ? null : ownerView(el)
  const visualObjs = view ? withDomGlobals(view, run) : run()

  const visualObj = Array.isArray(visualObjs) ? visualObjs[0] : undefined

  return {
    visualObj: visualObj ?? null,
    svg: el.querySelector('svg'),
    warnings: collectWarnings(abc, visualObj),
  }
}

/**
 * Render to a standalone SVG string — what powers `ava8 render`.
 *
 * Document resolution, in order: the one you pass, the global one (browser, or
 * a test that already published jsdom globals), then a JSDOM built on demand.
 * Only the last of those needs the optional `jsdom` dependency.
 */
export async function renderScoreToSvgString(
  abc: string,
  opts: RenderOptions & { document?: Document } = {},
): Promise<string> {
  const doc = opts.document ?? getDocument() ?? (await createJsdomView()).document
  const host = doc.body ?? doc.documentElement
  const container = doc.createElement('div')
  host.appendChild(container)
  try {
    await renderScore(container, abc, opts)
    const svg = container.querySelector('svg')
    if (!svg) {
      throw new Ava8AbcjsError('abcjs rendered no <svg> for this tune.')
    }
    return svg.outerHTML
  } finally {
    container.remove()
  }
}
