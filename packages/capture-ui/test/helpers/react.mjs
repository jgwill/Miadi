/**
 * Mounting helpers over `react-dom/client` + `act` from `react` (React 19).
 *
 * `./dom.mjs` must already have run — it is imported here so that any test file
 * importing this helper gets the DOM published first, whatever its own import
 * order looks like. (Same bench as `packages/orpheus-react/test/helpers/react.mjs`.)
 */

import './dom.mjs'

import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'

/** Let every async effect land — client calls resolve through microtask hops. */
async function settle() {
  for (let i = 0; i < 20; i += 1) await Promise.resolve()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/** Mount an element into a fresh container attached to the jsdom document. */
export async function mount(element) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)

  await act(async () => {
    root.render(element)
    await settle()
  })

  return {
    container,
    async update(next) {
      await act(async () => {
        root.render(next)
        await settle()
      })
    },
    async run(fn) {
      await act(async () => {
        await fn?.()
        await settle()
      })
    },
    async unmount() {
      await act(async () => {
        root.unmount()
        await settle()
      })
      container.remove()
    },
  }
}

/**
 * Drive a hook through a probe component.
 *
 * `result.current` is the hook's latest return value; `rerender(props)` renders
 * the probe again with new props, which is how a prop change is tested.
 */
export async function renderHook(hook, initialProps) {
  const result = { current: undefined, renders: 0 }

  function Probe({ hookProps }) {
    result.current = hook(hookProps)
    result.renders += 1
    return null
  }

  const harness = await mount(createElement(Probe, { hookProps: initialProps }))

  return {
    result,
    container: harness.container,
    async rerender(nextProps) {
      await harness.update(createElement(Probe, { hookProps: nextProps }))
    },
    run: harness.run,
    unmount: harness.unmount,
  }
}

/** A real click, dispatched the way a browser would. */
export function click(element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))
}

/** Change a `<select>` the way a browser would — value, then a change event. */
export function selectValue(element, value) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    'value',
  ).set
  setter.call(element, value)
  element.dispatchEvent(new window.Event('change', { bubbles: true }))
}
