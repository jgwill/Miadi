/**
 * `<companion-menu>`: one line at the top of a companion's page, with a button that opens the rest over
 * the page. A custom element, so a plain page and a React one use the same control. Importing this module
 * defines it where a browser runs it, and does nothing on a server.
 *
 *   <companion-menu label="Episode and conversations">
 *     <h1 slot="title">Episode 587</h1>
 *     <span slot="state">Mia is listening</span>
 *     <span slot="note">Where a conversation is kept</span>
 *     …anything: pickers, links, settings…
 *   </companion-menu>
 *
 * What it holds stays the page's own markup, with the page's own style. Opening lays it over the page, so
 * nothing under it moves. Attributes:
 *
 *   open     the menu is open. Set it or take it off to open or close it.
 *   pinned   nothing is chosen yet: what the menu holds stands in the page, and there is no button.
 *   signal   `on`, `busy` or `off`: the colour of the mark beside the state. Without it there is no mark.
 *
 * It closes on Escape, on a tap beside it and when a link in it is followed, and fires `menu-change` with
 * `{ open }`.
 */

export interface CompanionMenuElement extends HTMLElement {
  readonly isOpen: boolean
}

const STYLE = `
:host { display: block; position: relative; font: inherit; color: inherit; }
:host([hidden]) { display: none; }
:host([open]:not([pinned])) { z-index: 20; }
.bar { position: relative; z-index: 1; display: flex; align-items: center; gap: 6px; min-height: 44px; }
.toggle { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin-left: -10px; padding: 0; border: 0; border-radius: 12px; background: none; color: inherit; cursor: pointer; }
.toggle:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
.toggle svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.head { flex: 1; min-width: 0; }
.line { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.title, .note { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.title ::slotted(*) { display: inline; margin: 0; }
.state { flex: none; font-size: .82rem; opacity: .85; }
.note { font-size: .82rem; opacity: .7; }
.mark { display: none; width: 8px; height: 8px; margin-right: 6px; border-radius: 50%; background: currentColor; }
:host([signal]) .mark { display: inline-block; }
:host([signal="on"]) .mark { background: var(--companion-menu-on, #3fbf8a); }
:host([signal="busy"]) .mark { background: var(--companion-menu-busy, #d9a93a); }
:host([signal="off"]) .mark { background: none; box-shadow: inset 0 0 0 2px var(--companion-menu-off, currentColor); }
.shade { position: fixed; inset: 0; background: var(--companion-menu-shade, rgba(0, 0, 0, .55)); }
.panel { position: absolute; z-index: 1; top: calc(100% + 6px); left: 0; right: 0; box-sizing: border-box; max-height: var(--room, 80vh); overflow-y: auto; overscroll-behavior: contain;
  padding: 14px; border: 1px solid var(--companion-menu-line, color-mix(in srgb, currentColor 25%, transparent)); border-radius: 16px;
  background: var(--companion-menu-background, Canvas); box-shadow: 0 16px 40px rgba(0, 0, 0, .45); }
.shade[hidden], .panel[hidden] { display: none; }
:host([pinned]) .toggle, :host([pinned]) .shade { display: none; }
:host([pinned]) .panel { position: static; display: block; max-height: none; overflow: visible; margin-top: 12px; padding: 0; border: 0; background: none; box-shadow: none; }
`
const LINES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'

export function defineCompanionMenu(tag = "companion-menu"): void {
  if (typeof customElements === "undefined" || typeof HTMLElement === "undefined" || customElements.get(tag)) return

  class CompanionMenu extends HTMLElement implements CompanionMenuElement {
    static observedAttributes = ["open", "pinned", "label"]
    private toggle!: HTMLButtonElement
    private shade!: HTMLDivElement
    private panel!: HTMLDivElement
    private was = false

    get isOpen() { return this.hasAttribute("open") && !this.hasAttribute("pinned") }

    connectedCallback() {
      if (this.shadowRoot) return
      const root = this.attachShadow({ mode: "open" })
      root.innerHTML = `<style>${STYLE}</style>
        <div class="shade" part="shade" hidden></div>
        <div class="bar" part="bar">
          <button type="button" class="toggle" part="button" aria-controls="panel"></button>
          <div class="head">
            <div class="line"><div class="title"><slot name="title"></slot></div><div class="state" role="status"><span class="mark"></span><slot name="state"></slot></div></div>
            <div class="note"><slot name="note"></slot></div>
          </div>
        </div>
        <div class="panel" part="panel" id="panel" role="group" hidden><slot></slot></div>`
      this.toggle = root.querySelector(".toggle")!
      this.shade = root.querySelector(".shade")!
      this.panel = root.querySelector(".panel")!
      this.toggle.addEventListener("click", () => this.toggleAttribute("open", !this.isOpen))
      this.shade.addEventListener("click", () => this.removeAttribute("open"))
      // The page under the shade stays where it is while a finger moves on it.
      this.shade.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false })
      this.panel.addEventListener("click", (event) => {
        if (event.composedPath().some((node) => node instanceof HTMLAnchorElement)) this.removeAttribute("open")
      })
      this.draw()
    }

    disconnectedCallback() { document.removeEventListener("keydown", this.onKey) }

    // On the document: Safari gives a tapped button no focus, so the key may be pressed outside the menu.
    private onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      this.removeAttribute("open")
      this.toggle.focus()
    }

    attributeChangedCallback() { if (this.shadowRoot) this.draw() }

    private draw() {
      const open = this.isOpen
      const label = this.getAttribute("label") || "Menu"
      this.toggle.innerHTML = open ? CROSS : LINES
      this.toggle.setAttribute("aria-expanded", String(open))
      this.toggle.setAttribute("aria-label", open ? `Close: ${label}` : label)
      this.panel.setAttribute("aria-label", label)
      this.panel.hidden = !open && !this.hasAttribute("pinned")
      this.shade.hidden = !open
      if (open) {
        // As tall as what is left under the line, so its last entry is always reached.
        const under = this.getBoundingClientRect().bottom
        this.panel.style.setProperty("--room", `${Math.max(200, Math.round(innerHeight - under - 18))}px`)
      }
      if (open === this.was) return
      this.was = open
      if (open) document.addEventListener("keydown", this.onKey)
      else document.removeEventListener("keydown", this.onKey)
      if (open) this.panel.scrollTop = 0
      this.dispatchEvent(new CustomEvent("menu-change", { detail: { open } }))
    }
  }

  customElements.define(tag, CompanionMenu)
}

defineCompanionMenu()
