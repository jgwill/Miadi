/**
 * `<companion-extras base="api/messages">`: a small plus that opens a text box and a picture picker,
 * for the words and pictures that go with a recording. A custom element, so a plain page and a React
 * one use the same control. Importing this module defines it where a browser runs it, and does
 * nothing on a server.
 *
 * What the person adds is kept in their browser at once and sent to the host as they add it, so a
 * reload, a lost network or a closed page loses nothing. The page that records does three things:
 *
 *   const id = extras.message        // name it on the parts of a recording still running
 *   const id = extras.seal()         // the recording ended: "" when nothing was added
 *   await extras.flush(id)           // before sending the recording; throws when the host has not got it all
 *   extras.forget(id)                // the host stored the recording
 *
 * The box says how much one message still takes when a person comes near its limit. Words over it stay in the box: `seal`
 * closes the message without them, and `empty` is then false.
 *
 * Every control is 44 px or more. `::part(plus)` and `::part(panel)` place and dress the plus and what it opens.
 */
import { MAX_PICTURES, MAX_PICTURE_BYTES, MAX_TEXT_CHARS, PICTURE_TYPES, sayExtras } from "./index.js"

interface KeptPicture { key: string; name: string; blob: Blob; remote: string | null }
interface Kept { id: string; text: string; textSent: string; pictures: KeptPicture[]; at: number }
/** As the browser stores it. A picture is stored as its bytes: WebKit can refuse to store a Blob itself. */
interface Shelved extends Omit<Kept, "pictures"> { pictures: Array<Omit<KeptPicture, "blob"> & { type: string; data: ArrayBuffer }> }

export interface CompanionExtrasElement extends HTMLElement {
  /** Settles once what the browser kept from an earlier visit is back in the control. */
  readonly restored: Promise<void>
  /** The message being written now. */
  readonly message: string
  readonly empty: boolean
  /**
   * Close the message being written (or `id`, when it is that one) and start an empty one. Answers its id, or "" when it held
   * nothing. Words over the limit stay in the box, for the next one: `empty` is false then.
   */
  seal(id?: string): string
  /** Send what the host has not received of a message. Throws when some of it could not be sent. */
  flush(id?: string): Promise<void>
  /** Delete the browser's copy of a message whose recording is stored. */
  forget(id: string): void
}

/** Where the browser keeps messages: IndexedDB, or this page's memory when it is refused. */
class Shelf {
  private memory = new Map<string, Kept>()
  private writes: Promise<void> = Promise.resolve()
  private db: Promise<IDBDatabase | null> | null = null

  private open(): Promise<IDBDatabase | null> {
    this.db ??= new Promise((done) => {
      try {
        const request = indexedDB.open("companion-extras", 1)
        request.onupgradeneeded = () => request.result.createObjectStore("messages", { keyPath: "id" })
        request.onsuccess = () => done(request.result)
        request.onerror = () => done(null)
        request.onblocked = () => done(null)
      } catch { done(null) }
    })
    return this.db
  }

  private async run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
    const db = await this.open()
    if (!db) return undefined
    return new Promise((done) => {
      try {
        const request = act(db.transaction("messages", mode).objectStore("messages"))
        request.onsuccess = () => done(request.result)
        request.onerror = () => done(undefined)
      } catch { done(undefined) }
    })
  }

  async get(id: string): Promise<Kept | null> {
    const here = this.memory.get(id)
    if (here) return here
    const shelved = await this.run("readonly", (store) => store.get(id) as IDBRequest<Shelved | undefined>)
    if (!shelved) return null
    const kept = { ...shelved, pictures: shelved.pictures.map(({ data, type, ...picture }) => ({ ...picture, blob: new Blob([data], { type }) })) }
    this.memory.set(id, kept)
    return kept
  }
  async put(kept: Kept): Promise<void> {
    this.memory.set(kept.id, kept)
    // One write after another, so an older state never lands over a newer one.
    this.writes = this.writes.then(async () => {
      if (!this.memory.has(kept.id)) return
      const pictures = await Promise.all(kept.pictures.map(async ({ blob, ...picture }) => ({ ...picture, type: blob.type, data: await blob.arrayBuffer() })))
      await this.run("readwrite", (store) => store.put({ ...kept, pictures }))
    }).catch(() => {})
    await this.writes
  }
  async delete(id: string): Promise<void> {
    this.memory.delete(id)
    this.writes = this.writes.then(async () => { await this.run("readwrite", (store) => store.delete(id) as IDBRequest<undefined>) }).catch(() => {})
    await this.writes
  }
}

const newId = () => `m${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12).padEnd(10, "0")}`
const blank = (id = newId()): Kept => ({ id, text: "", textSent: "", pictures: [], at: Date.now() })
const isEmpty = (kept: Kept) => !kept.text.trim() && !kept.pictures.length
const isTooLong = (text: string) => text.length > MAX_TEXT_CHARS
const characters = (count: number) => `${count.toLocaleString("en-US")} character${count === 1 ? "" : "s"}`

const STYLE = `
:host { display: block; font: inherit; color: inherit; }
:host([hidden]) { display: none; }
button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; }
button:focus-visible, textarea:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.plus { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 4px 10px; border-radius: 18px; font-size: 13px; opacity: .72; }
.plus:hover, .plus[aria-expanded="true"], .plus.holds { opacity: 1; }
.plus svg, .add svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.panel { margin-top: 6px; padding: 10px; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 12px; text-align: left; }
.panel[hidden] { display: none; }
textarea { box-sizing: border-box; display: block; width: 100%; min-height: 72px; max-height: 40vh; resize: vertical; padding: 8px; border: 0; border-radius: 8px;
  font: inherit; font-size: 16px; line-height: 1.4; color: inherit; background: color-mix(in srgb, currentColor 7%, transparent); }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 8px; }
.add { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 4px 10px; border-radius: 8px; font-size: 14px; background: color-mix(in srgb, currentColor 10%, transparent); }
.thumb { position: relative; width: 56px; height: 56px; }
.thumb img { width: 100%; height: 100%; object-fit: cover; border-radius: 8px; display: block; }
.thumb.waits img { opacity: .5; }
.thumb button { position: absolute; top: -16px; right: -16px; width: 44px; height: 44px; padding: 0; display: grid; place-items: center; }
.thumb button span { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: #222; color: #fff; font-size: 14px; line-height: 1; }
.note, .limit { margin: 8px 0 0; font-size: 13px; opacity: .85; white-space: pre-line; }
.note:empty, .limit:empty { display: none; }
.limit.over { font-weight: 700; opacity: 1; }
`
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
const PICTURE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>'

export function defineCompanionExtras(tag = "companion-extras"): void {
  if (typeof customElements === "undefined" || typeof HTMLElement === "undefined" || customElements.get(tag)) return

  class CompanionExtras extends HTMLElement implements CompanionExtrasElement {
    private shelf = new Shelf()
    private kept: Kept = blank()
    private back!: () => void
    readonly restored = new Promise<void>((done) => { this.back = done })
    private sending = new Map<string, Promise<void>>()
    private timer: ReturnType<typeof setTimeout> | undefined
    private urls = new Map<string, string>()
    private plus!: HTMLButtonElement
    private panel!: HTMLDivElement
    private words!: HTMLTextAreaElement
    private row!: HTMLDivElement
    private limit!: HTMLParagraphElement
    private note!: HTMLParagraphElement
    /** What was not taken of the message being written, a sentence each, said until the message is closed. */
    private refused: string[] = []
    /** The host has not received all of it yet. */
    private waits = false

    get message() { return this.kept.id }
    get empty() { return isEmpty(this.kept) }
    private get base() { return (this.getAttribute("base") || "api/messages").replace(/\/$/, "") }
    private get slotKey() { return `companion-extras:${this.base}` }

    connectedCallback() {
      if (this.shadowRoot) return
      const root = this.attachShadow({ mode: "open" })
      root.innerHTML = `<style>${STYLE}</style>
        <button type="button" class="plus" part="plus" aria-expanded="false" aria-controls="panel">${PLUS}<span></span></button>
        <div class="panel" part="panel" id="panel" hidden>
          <textarea aria-label="Words that go with your recording" aria-describedby="limit" placeholder="Words that go with your recording"></textarea>
          <p class="limit" id="limit"></p>
          <div class="row"><button type="button" class="add">${PICTURE}<span>Add pictures</span></button></div>
          <input type="file" multiple hidden>
          <p class="note" role="status"></p>
        </div>`
      this.plus = root.querySelector(".plus")!
      this.panel = root.querySelector(".panel")!
      this.words = root.querySelector("textarea")!
      this.row = root.querySelector(".row")!
      this.limit = root.querySelector(".limit")!
      this.note = root.querySelector(".note")!
      const input = root.querySelector("input")!
      // Named types rather than image/*: an iPhone then gives a HEIC photo as JPEG.
      input.accept = Object.keys(PICTURE_TYPES).join(",")
      this.plus.addEventListener("click", () => this.toggle())
      root.querySelector(".add")!.addEventListener("click", () => input.click())
      input.addEventListener("change", () => { this.add([...(input.files ?? [])]); input.value = "" })
      this.words.addEventListener("paste", (event) => {
        const files = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith("image/"))
        if (files.length) { event.preventDefault(); this.add(files) }
      })
      this.words.addEventListener("input", () => {
        this.kept.text = this.words.value
        this.grow()
        this.draw()
        void this.shelf.put(this.kept)
        clearTimeout(this.timer)
        this.timer = setTimeout(() => this.quietly(), 800)
      })
      this.draw()
      void this.restore().catch(() => {}).then(() => this.back())
    }

    private async restore() {
      let id = ""
      try { id = localStorage.getItem(this.slotKey) ?? "" } catch {}
      const found = id ? await this.shelf.get(id) : null
      // Words typed while the browser was being read are the newer ones.
      if (found && isEmpty(this.kept)) this.kept = found
      this.remember()
      this.words.value = this.kept.text
      this.grow()
      this.draw()
      if (!isEmpty(this.kept)) this.quietly()
    }

    private remember() { try { localStorage.setItem(this.slotKey, this.kept.id) } catch {} }

    /** The box is as tall as its words, up to its max-height, so a person reads all they wrote. */
    private grow() {
      this.words.style.height = "auto"
      // Closed, the box measures 0: it is measured again when it opens.
      if (this.words.scrollHeight) this.words.style.height = `${this.words.scrollHeight}px`
    }

    private toggle(open = this.panel.hidden) {
      this.panel.hidden = !open
      if (open) this.grow()
      this.plus.setAttribute("aria-expanded", String(open))
      // On a phone the keyboard would cover the page's own button: the person taps the box when they write.
      if (open && !matchMedia("(pointer: coarse)").matches) this.words.focus()
    }

    private sayNote() {
      this.note.textContent = [...this.refused, ...(this.waits ? ["Kept on this device. It goes with your recording."] : [])].join("\n")
    }

    private refuse(why: string) {
      if (!this.refused.includes(why)) this.refused.push(why)
      this.sayNote()
    }

    private add(files: File[]) {
      const room = MAX_PICTURES - this.kept.pictures.length
      if (files.length > room) this.refuse(`Not added: a message takes ${MAX_PICTURES} pictures.`)
      for (const file of files.slice(0, Math.max(0, room))) {
        if (file.size > MAX_PICTURE_BYTES) this.refuse(`Not added: ${file.name} is over ${MAX_PICTURE_BYTES / 1024 / 1024} MB.`)
        else if (!(file.type in PICTURE_TYPES)) this.refuse(`Not added: ${file.name} is not a PNG, JPEG, WebP or GIF picture.`)
        else this.kept.pictures.push({ key: newId(), name: file.name, blob: file, remote: null })
      }
      this.draw()
      void this.shelf.put(this.kept)
      this.quietly()
    }

    private takeOff(key: string) {
      const gone = this.kept.pictures.find((picture) => picture.key === key)
      this.kept.pictures = this.kept.pictures.filter((picture) => picture.key !== key)
      this.draw()
      void this.shelf.put(this.kept)
      const id = this.kept.id
      // After what is being sent: the picture may be on its way.
      void (this.sending.get(id) ?? Promise.resolve()).catch(() => {}).then(() => {
        if (gone?.remote) return fetch(`${this.base}/${id}/pictures/${gone.remote}`, { method: "DELETE" })
      }).catch(() => {})
    }

    /** Send what was just added. A failure is said, and `flush` sends it again with the recording. */
    private quietly() {
      const id = this.kept.id
      const received = (all: boolean) => { if (id === this.kept.id) { this.waits = !all; this.sayNote() } }
      this.flush(id).then(() => received(true), () => received(false))
    }

    async flush(id = this.kept.id): Promise<void> {
      await this.restored
      const before = this.sending.get(id) ?? Promise.resolve()
      const next = before.catch(() => {}).then(() => this.sendNow(id))
      this.sending.set(id, next)
      try { await next } finally { if (this.sending.get(id) === next) this.sending.delete(id) }
    }

    private async sendNow(id: string) {
      const kept = id === this.kept.id ? this.kept : await this.shelf.get(id)
      if (!kept) return
      // Words over the limit are not sent while they are in the box: the host would refuse them, and they can be made shorter.
      if (kept.text !== kept.textSent && !(kept === this.kept && isTooLong(kept.text))) {
        const text = kept.text
        const answer = await fetch(`${this.base}/${id}/text`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) })
        if (!answer.ok) throw new Error(`the typed words were not received (${answer.status})`)
        kept.textSent = text
      }
      for (const picture of [...kept.pictures]) {
        if (picture.remote) continue
        const answer = await fetch(`${this.base}/${id}/pictures?name=${encodeURIComponent(picture.name)}`, { method: "POST", headers: { "content-type": picture.blob.type }, body: picture.blob })
        if (answer.ok) {
          picture.remote = String(((await answer.json()) as { picture: { id: string } }).picture.id)
          // Taken off the message while it was on its way.
          if (!kept.pictures.includes(picture)) await fetch(`${this.base}/${id}/pictures/${picture.remote}`, { method: "DELETE" }).catch(() => {})
        } else if ([409, 413, 415].includes(answer.status)) {
          // The host will not take it on a later try either, and the recording must not wait for it.
          const why = ((await answer.json().catch(() => null)) as { error?: string } | null)?.error ?? answer.statusText
          kept.pictures = kept.pictures.filter((other) => other !== picture)
          this.refuse(`${picture.name} was not taken: ${why}.`)
        } else throw new Error(`${picture.name} was not received (${answer.status})`)
        if (id === this.kept.id) this.draw()
      }
      if (id === this.kept.id || kept.pictures.length || kept.text) await this.shelf.put(kept)
    }

    seal(id = this.kept.id): string {
      if (id !== this.kept.id) return id
      clearTimeout(this.timer)
      const closed = this.kept
      const stays = isTooLong(closed.text) ? closed.text : ""
      // Closed with no words, the message tells the host to drop the first part of them, which it got while they were shorter.
      if (stays) closed.text = ""
      const goes = !isEmpty(closed) || !!closed.textSent
      if (!goes && !stays) return ""
      if (goes) {
        void this.shelf.put(closed)
        this.kept = blank()
      }
      this.kept.text = stays
      if (stays) void this.shelf.put(this.kept)
      this.remember()
      this.words.value = stays
      this.refused = stays ? ["These words did not go with your recording: there were too many."] : []
      this.waits = false
      this.sayNote()
      if (!stays) this.toggle(false)
      this.draw()
      return goes ? closed.id : ""
    }

    forget(id: string) {
      if (!id || id === this.kept.id) return
      void (this.sending.get(id) ?? Promise.resolve()).catch(() => {}).then(() => this.shelf.delete(id))
    }

    private draw() {
      const said = sayExtras({ text: this.kept.text.trim(), pictures: this.kept.pictures })
      const count = this.kept.pictures.length + (this.kept.text.trim() ? 1 : 0)
      this.plus.querySelector("span")!.textContent = count ? `${count} added` : "Add"
      this.plus.setAttribute("aria-label", said ? `${said} added. Open to change them` : "Add words or pictures")
      this.plus.title = said || "Add words or pictures"
      this.plus.classList.toggle("holds", !!said)
      const left = MAX_TEXT_CHARS - this.kept.text.length
      this.limit.classList.toggle("over", left < 0)
      this.limit.textContent = left < 0 ? `${characters(-left)} too many. One message takes ${MAX_TEXT_CHARS.toLocaleString("en-US")}. Make it shorter, or it stays here when your recording goes.`
        : left <= MAX_TEXT_CHARS / 10 ? `${characters(left)} left.` : ""
      const shown = new Set(this.kept.pictures.map((picture) => picture.key))
      for (const [key, url] of this.urls) if (!shown.has(key)) { URL.revokeObjectURL(url); this.urls.delete(key) }
      this.row.querySelectorAll(".thumb").forEach((thumb) => thumb.remove())
      this.kept.pictures.forEach((picture, index) => {
        if (!this.urls.has(picture.key)) this.urls.set(picture.key, URL.createObjectURL(picture.blob))
        const thumb = document.createElement("div")
        thumb.className = `thumb${picture.remote ? "" : " waits"}`
        const image = document.createElement("img")
        image.src = this.urls.get(picture.key)!
        image.alt = picture.name || `Picture ${index + 1}`
        const gone = document.createElement("button")
        gone.type = "button"
        gone.setAttribute("aria-label", `Remove ${picture.name || `picture ${index + 1}`}`)
        gone.innerHTML = "<span>×</span>"
        gone.addEventListener("click", () => this.takeOff(picture.key))
        thumb.append(image, gone)
        this.row.append(thumb)
      })
      this.dispatchEvent(new CustomEvent("extras-change", { detail: { message: this.kept.id, empty: !said, said } }))
    }
  }

  customElements.define(tag, CompanionExtras)
}

defineCompanionExtras()
