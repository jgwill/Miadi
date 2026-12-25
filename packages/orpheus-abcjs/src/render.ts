import { splitAbcTunes, validateAbc } from '@miadi/orpheus-core'

import { createJsdomView, getDocument, ownerView, withDomGlobals, type DomView } from './env.js'
import { Ava8AbcjsError } from './errors.js'
import { loadAbcjs, type AbcjsSource } from './loader.js'
import type { AbcClickEvent, AbcjsModule, AbcjsVisualObj } from './types.js'

/** Per-side engraving margins. A bare number means the same margin on all four sides. */
export type RenderPadding =
  | number
  | { top?: number; right?: number; bottom?: number; left?: number }

/** abcjs's `wrap` — real line reflow, as opposed to shrinking one long line to nothing. */
export interface RenderWrap {
  minSpacing?: number
  maxSpacing?: number
  preferredMeasuresPerLine?: number
  minSpacingLimit?: number
  lastLineLimit?: number
  [key: string]: unknown
}

/**
 * The reconciled render options.
 *
 * Where the prototype's two renderers disagreed, variant A
 * (`components/abc-notation-renderer.tsx`) wins: `responsive` and `scale` are
 * props rather than constants, `add_classes` is on, and an empty `clickListener`
 * is always supplied — abcjs installs its note-selection handling only when one
 * exists, and variant B omitted it. Variant B's hard-coded `staffwidth: 500` /
 * `scale: 0.8` become the defaults `740` / `1`, which is what variant A used.
 *
 * Padding is the one place variant A does **not** win. It forced all four sides
 * to `0`, which shaves the leftmost accidental, pushes the composer line against
 * the right edge and clips the last staff. Unless you ask for padding, none of
 * the four keys is sent at all and abcjs's own margins apply.
 */
export interface RenderOptions {
  /** `true` (default) -> abcjs `responsive: 'resize'`. */
  responsive?: boolean
  /**
   * Default `1`.
   *
   * **abcjs ignores `scale` whenever `responsive` is on** —
   * `engraver-controller.js` does `if (responsive === "resize") scale = undefined`.
   * A responsive score is sized by its container, which is what makes it
   * responsive. Pass `responsive: false` for `scale` to mean anything; asking
   * for both logs a warning rather than failing quietly.
   */
  scale?: number
  /** The engraved staff width. Defaults to `740` when `responsive` is off; honoured in both modes when you pass it. */
  staffWidth?: number
  /** Default `true`. */
  addClasses?: boolean
  /** Omitted entirely when absent, so abcjs's own margins apply. Sides you leave out fall back independently. */
  padding?: RenderPadding
  /** Default noop — its presence is what enables note selection. Receives one named event, not five positional `unknown`s. */
  clickListener?: (event: AbcClickEvent) => void
  /** Which tune of a multi-tune ABC to engrave, 0-based. Default `0`. -> abcjs `startingTune`. */
  tuneIndex?: number
  /** abcjs's 25 typography attributes (`titlefont`, `gchordfont`, `annotationfont`, …). */
  format?: Record<string, unknown>
  /** Selection highlight. abcjs hard-codes `#ff0000` otherwise — the worst possible colour on a dark theme. */
  selectionColor?: string
  /** Drag highlight. Same hard-coded `#ff0000` otherwise. */
  dragColor?: string
  /** Real line reflow. With `staffWidth`, this is how a score fits a phone without shrinking to microscopic. */
  wrap?: RenderWrap
  /** Guitar / mandolin tablature, first-class in abcjs 6.6. */
  tablature?: Array<Record<string, unknown>>
  /** Engrave in a different key without changing the ABC. */
  visualTranspose?: number
  /** The `aria-label` on the `<svg>`. Defaults to abcjs's `Sheet Music for "<title>"`. */
  ariaLabel?: string
  /** abcjs `print: true` — page layout rather than screen layout. */
  print?: boolean
  /** Reject instead of painting when `validateAbc()` reports errors. Default `false`. */
  strict?: boolean
  /**
   * The escape hatch, applied **last** and overriding everything above.
   *
   * abcjs's `AbcVisualParams` has ~40 members; the named options here are the
   * ones a score component reaches for. Anything else — `jazzchords`,
   * `oneSvgPerLine`, `lineBreaks`, `germanAlphabet`, `showDebug` — goes here
   * verbatim, so a host app is never blocked waiting on this package.
   */
  abcjsParams?: Record<string, unknown>
  source?: AbcjsSource
}

/** `renderScoreToSvgString` and `renderTunebookToSvgStrings` — a string, not a live element. */
export interface SvgExportOptions extends RenderOptions {
  /** The document to engrave in. Falls back to the global one, then to a JSDOM built on demand. */
  document?: Document
  /**
   * Default `true`: guarantee the returned markup stands on its own — `width` and
   * `height` present, no `position:absolute`.
   *
   * A responsive `<svg>` carries neither; abcjs sizes it from a container that a
   * string has left behind. Dropped into `<img src>` or a host div it collapses
   * to 4px and jumps to the viewport corner. Set `false` only when you are
   * re-parenting the markup into a container you have styled yourself.
   */
  standalone?: boolean
}

/** Core's structural verdict on the ABC, kept apart from abcjs's parse warnings. */
export interface AbcValidation {
  valid: boolean
  errors: string[]
  warnings: string[]
}

export interface RenderResult {
  visualObj: AbcjsVisualObj | null
  svg: SVGSVGElement | null
  /** abcjs parse warnings **only** — "Unknown character ignored", and the like. */
  warnings: string[]
  /** Core's `validateAbc()` verdict, unmerged: an error is an error and a warning is a warning. */
  validation: AbcValidation
  /** Which tune was engraved, 0-based. */
  tuneIndex: number
  /** How many tunes the source ABC holds. Greater than one means the rest were not painted. */
  tuneCount: number
  /** Clear the container and put back the `class` / `style` abcjs overwrote. */
  cleanup(): void
}

export interface TunebookResult {
  tunes: RenderResult[]
}

const DEFAULT_STAFF_WIDTH = 740

function noop(): void {
  /* the empty click listener variant A shipped */
}

function wrapClickListener(
  listener: RenderOptions['clickListener'],
): (...args: unknown[]) => void {
  if (!listener) return noop
  return (...args: unknown[]): void => {
    const element = args[0] as { startChar?: number; endChar?: number } | undefined
    const event: AbcClickEvent = {
      element: args[0],
      tuneNumber: typeof args[1] === 'number' ? args[1] : 0,
      classes: typeof args[2] === 'string' ? args[2] : '',
      analysis: args[3],
      drag: args[4],
    }
    if (typeof element?.startChar === 'number') event.startChar = element.startChar
    if (typeof element?.endChar === 'number') event.endChar = element.endChar
    listener(event)
  }
}

function paddingParams(padding: RenderPadding | undefined): Record<string, number> {
  if (padding === undefined) return {}
  if (typeof padding === 'number') {
    return {
      paddingtop: padding,
      paddingright: padding,
      paddingbottom: padding,
      paddingleft: padding,
    }
  }
  const params: Record<string, number> = {}
  if (typeof padding.top === 'number') params['paddingtop'] = padding.top
  if (typeof padding.right === 'number') params['paddingright'] = padding.right
  if (typeof padding.bottom === 'number') params['paddingbottom'] = padding.bottom
  if (typeof padding.left === 'number') params['paddingleft'] = padding.left
  return params
}

/**
 * Translate `RenderOptions` into the snake_case bag abcjs expects.
 *
 * Additive to the absorption contract, exported so `@miadi/orpheus-react` and the
 * `orpheus` CLI apply one set of defaults rather than three. Keys are **only**
 * present when they carry a value, so every option this package does not set
 * falls back to abcjs's own default rather than to `undefined`.
 */
export function abcjsRenderParams(opts: RenderOptions = {}): Record<string, unknown> {
  const responsive = opts.responsive ?? true

  if (responsive && typeof opts.scale === 'number' && opts.scale !== 1) {
    console.warn(
      `[orpheus-abcjs] scale: ${opts.scale} is ignored while responsive is on — abcjs drops it (engraver-controller.js: \`if (responsive === "resize") scale = undefined\`). Pass responsive: false, or size the container instead.`,
    )
  }

  const params: Record<string, unknown> = {
    add_classes: opts.addClasses ?? true,
    scale: opts.scale ?? 1,
    clickListener: wrapClickListener(opts.clickListener),
    ...paddingParams(opts.padding),
  }

  if (responsive) params['responsive'] = 'resize'

  const staffWidth = opts.staffWidth ?? (responsive ? undefined : DEFAULT_STAFF_WIDTH)
  if (typeof staffWidth === 'number') params['staffwidth'] = staffWidth

  if (typeof opts.tuneIndex === 'number') params['startingTune'] = opts.tuneIndex
  if (opts.format) params['format'] = opts.format
  if (opts.selectionColor !== undefined) params['selectionColor'] = opts.selectionColor
  if (opts.dragColor !== undefined) params['dragColor'] = opts.dragColor
  if (opts.wrap) params['wrap'] = opts.wrap
  if (opts.tablature) params['tablature'] = opts.tablature
  if (typeof opts.visualTranspose === 'number') params['visualTranspose'] = opts.visualTranspose
  if (opts.ariaLabel !== undefined) params['ariaLabel'] = opts.ariaLabel
  if (opts.print !== undefined) params['print'] = opts.print

  return opts.abcjsParams ? { ...params, ...opts.abcjsParams } : params
}

/**
 * How many tunes the ABC holds.
 *
 * abcjs's own `numberOfTunes` when the loaded build has it (6.1+), core's
 * `splitAbcTunes` otherwise — an older CDN build must still get a truthful count,
 * because that count is what turns silent truncation into a warning.
 */
function countTunes(abcjs: AbcjsModule, abc: string): number {
  const native = abcjs.numberOfTunes
  if (typeof native === 'function') {
    try {
      const n = native.call(abcjs, abc)
      if (typeof n === 'number' && n > 0) return n
    } catch {
      /* fall through to core */
    }
  }
  return Math.max(splitAbcTunes(abc).length, 1)
}

function parseWarnings(visualObj: AbcjsVisualObj | undefined): string[] {
  const parsed = visualObj?.warnings
  return Array.isArray(parsed) ? parsed.map((w) => String(w)) : []
}

interface ContainerAttributes {
  className: string | null
  style: string | null
}

/**
 * What the container looked like before abcjs got to it.
 *
 * abcjs writes `display:inline-block; position:relative; width:100%;
 * padding-bottom:<aspect>%; overflow:hidden` onto the element you hand it and
 * appends `abcjs-container` to its `class`. Clearing `innerHTML` undoes none of
 * that, so a container that once held a score keeps a phantom aspect ratio
 * forever. The pristine values are captured on the first render and restored by
 * `cleanup()`.
 */
const pristineAttributes = new WeakMap<Element, ContainerAttributes>()

function captureContainer(el: HTMLElement): void {
  if (pristineAttributes.has(el)) return
  pristineAttributes.set(el, {
    className: el.getAttribute('class'),
    style: el.getAttribute('style'),
  })
}

function restoreAttribute(el: HTMLElement, name: string, value: string | null): void {
  if (value === null) el.removeAttribute(name)
  else el.setAttribute(name, value)
}

/**
 * Clear a container and undo abcjs's mutations of its `class` and `style`.
 *
 * `@miadi/orpheus-react` should still hand `renderScore` an inner div it owns
 * exclusively — restoring attributes cannot restore a layout that a host
 * stylesheet computed while the phantom `padding-bottom` was in place.
 */
export function releaseScoreContainer(el: HTMLElement): void {
  el.innerHTML = ''
  const pristine = pristineAttributes.get(el)
  if (!pristine) return
  restoreAttribute(el, 'class', pristine.className)
  restoreAttribute(el, 'style', pristine.style)
  pristineAttributes.delete(el)
}

function assertValid(abc: string, validation: AbcValidation, strict: boolean | undefined): void {
  if (!strict || validation.valid) return
  throw new Ava8AbcjsError(
    `This ABC does not validate: ${validation.errors.join('; ')}`,
    { cause: { abc, validation } },
  )
}

/** Run `fn` with the DOM globals abcjs reads, when this runtime has none of its own. */
function inElementView<T>(el: { ownerDocument?: Document | null }, fn: () => T): T {
  if (getDocument()) return fn()
  const view: DomView | null = ownerView(el)
  return view ? withDomGlobals(view, fn) : fn()
}

/**
 * Render `abc` into `el`, replacing whatever was there.
 *
 * abcjs reads the bare `document` global rather than `el.ownerDocument`, so when
 * this runs in node the element's own view is published onto `globalThis` for
 * the duration of the call and restored immediately after.
 *
 * One tune is engraved — `tuneIndex`, default the first. When the ABC holds
 * more, `warnings` says so instead of dropping them in silence; `renderTunebook`
 * paints them all.
 */
export async function renderScore(
  el: HTMLElement,
  abc: string,
  opts: RenderOptions = {},
): Promise<RenderResult> {
  const abcjs = await loadAbcjs(opts.source)
  const validation = validateAbc(abc)
  assertValid(abc, validation, opts.strict)

  captureContainer(el)
  el.innerHTML = ''

  const params = abcjsRenderParams(opts)
  const visualObjs = inElementView(el, () => abcjs.renderAbc(el, abc, params))
  const visualObj = Array.isArray(visualObjs) ? visualObjs[0] : undefined

  const tuneIndex = opts.tuneIndex ?? 0
  const tuneCount = countTunes(abcjs, abc)
  const warnings = parseWarnings(visualObj)
  if (tuneCount > 1) {
    warnings.push(
      `This ABC holds ${tuneCount} tunes; only tune ${tuneIndex + 1} was engraved. Use renderTunebook() to paint them all, or tuneIndex to choose another.`,
    )
  }

  return {
    visualObj: visualObj ?? null,
    svg: el.querySelector('svg'),
    warnings,
    validation,
    tuneIndex,
    tuneCount,
    cleanup: () => releaseScoreContainer(el),
  }
}

/**
 * Render **every** tune of a multi-tune ABC, one child `<div>` each.
 *
 * `renderAbc` paints one tune per target element, so a two-tune tunebook handed
 * to a single element loses tune two with `warnings === []` — and core's
 * `symphonyToAbc` emits multi-tune ABC by design. abcjs accepts an array of
 * targets natively; this builds that array.
 *
 * `el` is cleared first and each child div is owned by this call, so abcjs's
 * container mutations land on those and never on the element you passed.
 */
export async function renderTunebook(
  el: HTMLElement,
  abc: string,
  opts: RenderOptions = {},
): Promise<TunebookResult> {
  const abcjs = await loadAbcjs(opts.source)
  const validation = validateAbc(abc)
  assertValid(abc, validation, opts.strict)

  const doc = el.ownerDocument
  if (!doc) {
    throw new Ava8AbcjsError('renderTunebook needs an element attached to a document.')
  }

  captureContainer(el)
  el.innerHTML = ''

  const tuneCount = countTunes(abcjs, abc)
  const targets: HTMLElement[] = []
  for (let i = 0; i < tuneCount; i += 1) {
    const child = doc.createElement('div')
    child.setAttribute('class', 'ava8-tune')
    child.setAttribute('data-tune-index', String(i))
    el.appendChild(child)
    targets.push(child)
  }

  const params = abcjsRenderParams(opts)
  const visualObjs = inElementView(el, () => abcjs.renderAbc(targets, abc, params))
  const parsed = Array.isArray(visualObjs) ? visualObjs : []

  const tunes: RenderResult[] = targets.map((target, index) => {
    const visualObj = parsed[index]
    return {
      visualObj: visualObj ?? null,
      svg: target.querySelector('svg'),
      warnings: parseWarnings(visualObj),
      validation,
      tuneIndex: index,
      tuneCount,
      cleanup: () => releaseScoreContainer(target),
    }
  })

  if (parsed.length < tuneCount && tunes.length > 0) {
    const missing = tuneCount - parsed.length
    tunes[0]?.warnings.push(
      `abcjs returned ${parsed.length} of ${tuneCount} tunes; ${missing} were not engraved.`,
    )
  }

  return { tunes }
}

/**
 * Make engraved markup stand on its own.
 *
 * A responsive `<svg>` carries a `viewBox` and `style="position:absolute"` and no
 * dimensions at all: abcjs sizes it from the `padding-bottom` aspect ratio it
 * wrote onto the container. Serialised to a string, that container is gone —
 * every host is left with a 4px-tall box in the corner of the viewport. The
 * `viewBox` still holds the true dimensions, so they are written back.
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
 * abcjs makes the small signs smaller (the 8 of a clef, the note of the tempo) with
 * a CSS `transform` around a CSS `transform-origin`. Browsers read both. Inkscape
 * and rsvg read the first only, and draw the sign somewhere else on the page. The
 * same placing is written as an SVG `transform`, which all of them read.
 */
function placeSmallSigns(svg: SVGSVGElement): void {
  for (const el of Array.from(svg.querySelectorAll('[style*="transform-origin"]'))) {
    const style = el.getAttribute('style') ?? ''
    const scale = /transform\s*:\s*scale\(\s*([-\d.e]+)\s*,\s*([-\d.e]+)\s*\)/.exec(style)
    const origin = /transform-origin\s*:\s*([-\d.e]+)px\s+([-\d.e]+)px/.exec(style)
    if (!scale || !origin) continue
    const [sx, sy, x, y] = [scale[1], scale[2], origin[1], origin[2]].map(Number) as [number, number, number, number]
    el.setAttribute('transform', `matrix(${sx} 0 0 ${sy} ${x * (1 - sx)} ${y * (1 - sy)})`)
    const rest = style.split(';').filter((rule) => rule.trim() && !/^\s*transform(-origin)?\s*:/i.test(rule)).join(';')
    if (rest) el.setAttribute('style', rest)
    else el.removeAttribute('style')
  }
}

/**
 * Serialise an `<svg>` node into a valid standalone document.
 *
 * `outerHTML` emits `xmlns:xlink` but **not** `xmlns="http://www.w3.org/2000/svg"`,
 * so the result is rejected by `<img src>`, by Inkscape and by every XML parser.
 * `XMLSerializer` writes the namespace.
 */
function serializeSvg(svg: SVGSVGElement, view: DomView | null): string {
  const Serializer = (view ?? (globalThis as unknown as Record<string, unknown>))[
    'XMLSerializer'
  ] as (new () => { serializeToString: (node: Node) => string }) | undefined
  if (typeof Serializer === 'function') {
    return new Serializer().serializeToString(svg)
  }
  // No serializer in this runtime: patch the namespace onto the markup by hand
  // rather than hand back a document that will not parse.
  const markup = svg.outerHTML
  return markup.startsWith('<svg') && !markup.includes('xmlns="http://www.w3.org/2000/svg"')
    ? `<svg xmlns="http://www.w3.org/2000/svg"${markup.slice(4)}`
    : markup
}

async function exportDocument(opts: SvgExportOptions): Promise<{ doc: Document; view: DomView | null }> {
  if (opts.document) {
    const own = opts.document.defaultView as unknown as DomView | null
    return { doc: opts.document, view: own }
  }
  const global = getDocument()
  if (global) return { doc: global, view: null }
  const built = await createJsdomView()
  return { doc: built.document, view: built }
}

/**
 * `responsive` defaults to **false** for the string forms.
 *
 * A live element has a container to be responsive *to*; a string does not. The
 * default therefore differs from `renderScore` on purpose — and `standalone`
 * repairs the markup even when you ask for `responsive: true` anyway.
 */
function exportOptions(opts: SvgExportOptions): RenderOptions {
  return { ...opts, responsive: opts.responsive ?? false }
}

/**
 * Standalone-ise and serialise. **Internal**, and deliberately the only place the
 * string forms turn a live `<svg>` into markup: a frame and a plain export that
 * disagreed about `standalone` or about `xmlns` would be the v0.1.0 defect —
 * "the same feature, written twice" — reintroduced one layer down.
 */
export function finishExport(
  svg: SVGSVGElement | null,
  opts: SvgExportOptions,
  view: DomView | null,
): string {
  if (!svg) {
    throw new Ava8AbcjsError('abcjs rendered no <svg> for this tune.')
  }
  if (opts.standalone ?? true) {
    makeStandalone(svg)
    placeSmallSigns(svg)
  }
  return serializeSvg(svg, view)
}

/**
 * Engrave into a scratch container owned by this call, hand the live result to
 * `use`, and tear the container down whatever `use` does. **Internal.**
 *
 * `use` runs while the nodes are still attached, so it may read `visualObj`,
 * walk the engraved elements and mutate them — which is what
 * `renderScoreFrameToSvgString` needs and what `renderScoreToSvgString` could
 * never offer, because it destroyed the container before returning. Whatever
 * `use` returns must already be a value that outlives the DOM (a string, a
 * number, a plain object); the nodes themselves do not.
 *
 * The container is released through `releaseScoreContainer` before it is
 * removed, so abcjs's `class` / `style` mutations are undone by the one function
 * that owns that contract rather than by dropping the element on the floor.
 */
export async function withExportContainer<T>(
  opts: SvgExportOptions,
  use: (container: HTMLElement, view: DomView | null) => Promise<T>,
): Promise<T> {
  const { doc, view } = await exportDocument(opts)
  const host = doc.body ?? doc.documentElement
  const container = doc.createElement('div')
  host.appendChild(container)
  try {
    return await use(container, view)
  } finally {
    releaseScoreContainer(container)
    container.remove()
  }
}

/**
 * The single-tune export path: one document resolution, one `renderScore`, one
 * teardown. **Internal.**
 *
 * Every string form of a single tune goes through here, so `responsive`
 * defaulting to `false`, the `standalone` repair and the scratch container's
 * lifetime are decided once.
 */
export async function withScoreExport<T>(
  abc: string,
  opts: SvgExportOptions,
  use: (result: RenderResult, view: DomView | null) => T | Promise<T>,
): Promise<T> {
  return withExportContainer(opts, async (container, view) => {
    const result = await renderScore(container, abc, exportOptions(opts))
    return use(result, view)
  })
}

/**
 * Render to a standalone SVG string — what powers `orpheus render`.
 *
 * Document resolution, in order: the one you pass, the global one (browser, or
 * a test that already published jsdom globals), then a JSDOM built on demand.
 * Only the last of those needs the optional `jsdom` dependency.
 */
export async function renderScoreToSvgString(
  abc: string,
  opts: SvgExportOptions = {},
): Promise<string> {
  return withScoreExport(abc, opts, (result, view) => finishExport(result.svg, opts, view))
}

/** One standalone SVG string per tune — the multi-tune counterpart of `renderScoreToSvgString`. */
export async function renderTunebookToSvgStrings(
  abc: string,
  opts: SvgExportOptions = {},
): Promise<string[]> {
  return withExportContainer(opts, async (container, view) => {
    const { tunes } = await renderTunebook(container, abc, exportOptions(opts))
    return tunes.map((tune) => finishExport(tune.svg, opts, view))
  })
}
