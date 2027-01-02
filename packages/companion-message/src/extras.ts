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
 *   await extras.reopen(id)          // the recording held no sound: what went with it is in the box again
 *
 * The box says how much one message still takes when a person comes near its limit. Words over it stay in the box: `seal`
 * closes the message without them, and `empty` is then false.
 *
 * With the attribute `send`, what the box holds can go without a recording: a button in the panel fires `extras-send`,
 * and the page closes the message with `seal()` and sends it. Set it while nothing is being recorded.
 *
 * With the attribute `sounds`, the person may choose a sound file. Once it is there they say how it goes: with the
 * message, where it is kept as a picture is, or, while `send` is set, as if they had just said it. The second fires
 * `extras-sound` with `{ file, name }`, and the page sends it as a recording. A MIDI file is chosen the same way. It holds
 * no voice, so it goes with the message only.
 *
 * `attach(file)` adds a sound file or a MIDI file that the page itself holds, such as what a person just played, and the
 * slot `add` takes the page's own button beside "Add a sound file".
 *
 * Every control is 44 px or more. `::part(plus)`, `::part(panel)` and `::part(send)` place and dress them.
 */
import { MAX_PICTURES, MAX_PICTURE_BYTES, MAX_SOUNDS, MAX_SOUND_BYTES, MAX_TEXT_CHARS, PICTURE_TYPES, sayExtras, soundType } from "./index.js"

interface KeptFile { key: string; name: string; blob: Blob; remote: string | null }
/** `gone`: what the person took off and the host still holds, as its routes name it (`sounds/<id>`). */
interface Kept { id: string; text: string; textSent: string; pictures: KeptFile[]; sounds: KeptFile[]; gone?: string[]; at: number }
/** As the browser stores it. A file is stored as its bytes: WebKit can refuse to store a Blob itself. */
type ShelvedFile = Omit<KeptFile, "blob"> & { type: string; data: ArrayBuffer }
/** `sounds` is absent in what 0.3 stored. */
interface Shelved extends Omit<Kept, "pictures" | "sounds"> { pictures: ShelvedFile[]; sounds?: ShelvedFile[] }
/** The two kinds of file, as the host's routes name them. */
type FileKind = "pictures" | "sounds"

export interface CompanionExtrasElement extends HTMLElement {
  /** Settles once what the browser kept from an earlier visit is back in the control. */
  readonly restored: Promise<void>
  /** The message being written now. */
  readonly message: string
  readonly empty: boolean
  /** It holds typed words within the limit, so it can be sent without a recording. */
  readonly written: boolean
  /** Open the panel, so the person sees what the box holds, or close it. */
  show(open?: boolean): void
  /**
   * Close the message being written (or `id`, when it is that one) and start an empty one. Answers its id, or "" when it held
   * nothing. Words over the limit stay in the box, for the next one: `empty` is false then.
   */
  seal(id?: string): string
  /** Send what the host has not received of a message. Throws when some of it could not be sent. */
  flush(id?: string): Promise<void>
  /** Delete the browser's copy of a message whose recording is stored. */
  forget(id: string): void
  /**
   * Put a closed message back into the box, under its own id. What was added since follows it. Answers false when this
   * browser holds nothing of it.
   */
  reopen(id: string): Promise<boolean>
  /** Add a sound file or a MIDI file to the message, as if the person had chosen it. Throws the sentence that says why it was not added. */
  attach(file: File): Promise<void>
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
    const back = (files: ShelvedFile[] = []) => files.map(({ data, type, ...file }) => ({ ...file, blob: new Blob([data], { type }) }))
    const kept = { ...shelved, pictures: back(shelved.pictures), sounds: back(shelved.sounds) }
    this.memory.set(id, kept)
    return kept
  }
  async put(kept: Kept): Promise<void> {
    this.memory.set(kept.id, kept)
    // One write after another, so an older state never lands over a newer one.
    this.writes = this.writes.then(async () => {
      if (!this.memory.has(kept.id)) return
      const bytes = (files: KeptFile[]) => Promise.all(files.map(async ({ blob, ...file }) => ({ ...file, type: blob.type, data: await blob.arrayBuffer() })))
      const shelved = { ...kept, pictures: await bytes(kept.pictures), sounds: await bytes(kept.sounds) }
      await this.run("readwrite", (store) => store.put(shelved))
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
const blank = (id = newId()): Kept => ({ id, text: "", textSent: "", pictures: [], sounds: [], at: Date.now() })
const isEmpty = (kept: Kept) => !kept.text.trim() && !kept.pictures.length && !kept.sounds.length
const isTooLong = (text: string) => text.length > MAX_TEXT_CHARS
const characters = (count: number) => `${count.toLocaleString("en-US")} character${count === 1 ? "" : "s"}`
const megabytes = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
const SOUNDS_TAKEN = `A sound file is an m4a, mp3, wav, ogg or webm, up to ${MAX_SOUND_BYTES / 1024 / 1024} MB. A MIDI file can go too.`

const STYLE = `
:host { display: block; font: inherit; color: inherit; }
:host([hidden]) { display: none; }
button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; }
button:focus-visible, textarea:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.plus { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 4px 10px; border-radius: 18px; font-size: 13px; opacity: .72; }
.plus:hover, .plus[aria-expanded="true"], .plus.holds { opacity: 1; }
.plus svg, .add svg, .send svg, .sound svg { flex: 0 0 auto; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.panel { margin-top: 6px; padding: 10px; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 12px; text-align: left; }
.panel[hidden] { display: none; }
textarea { box-sizing: border-box; display: block; width: 100%; min-height: 72px; max-height: 40vh; resize: vertical; padding: 8px; border: 0; border-radius: 8px;
  font: inherit; font-size: 16px; line-height: 1.4; color: inherit; background: color-mix(in srgb, currentColor 7%, transparent); }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 8px; }
.add, ::slotted(button) { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 4px 10px; border-radius: 8px; font-size: 14px; background: color-mix(in srgb, currentColor 10%, transparent); }
::slotted(button) { border: 0; font-family: inherit; color: inherit; cursor: pointer; }
::slotted([hidden]) { display: none; }
.thumb { position: relative; width: 56px; height: 56px; }
.thumb img { width: 100%; height: 100%; object-fit: cover; border-radius: 8px; display: block; }
.thumb.waits img { opacity: .5; }
.thumb button { position: absolute; top: -16px; right: -16px; width: 44px; height: 44px; padding: 0; display: grid; place-items: center; }
.thumb button span { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: #222; color: #fff; font-size: 14px; line-height: 1; }
.sounds { display: grid; gap: 8px; }
.sounds:not(:empty) { margin-top: 8px; }
.sound { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; padding: 0 0 0 10px; border-radius: 8px; font-size: 14px; background: color-mix(in srgb, currentColor 7%, transparent); }
.sound .name { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sound .size { font-size: 13px; opacity: .8; }
.sound.waits .name { opacity: .7; }
.sound .off { width: 44px; height: 44px; padding: 0; display: grid; place-items: center; }
.sound .ways { flex: 1 1 100%; padding: 0 10px 10px 0; }
.sounds p { margin: 0; font-size: 13px; opacity: .85; }
.send { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; margin-left: auto; padding: 4px 18px; border-radius: 8px; font-size: 15px; font-weight: 700;
  background: color-mix(in srgb, currentColor 18%, transparent); }
.send[hidden], .add[hidden] { display: none; }
.send:disabled { opacity: .5; cursor: default; }
.note, .limit { margin: 8px 0 0; font-size: 13px; opacity: .85; white-space: pre-line; }
.note:empty, .limit:empty, .hint[hidden] { display: none; }
.hint { margin: 6px 0 0; font-size: 13px; opacity: .8; }
.limit.over { font-weight: 700; opacity: 1; }
`
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
const PICTURE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>'
const SOUND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/></svg>'
const NOTES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15" r="2.5"/></svg>'
const SPOKEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>'

const SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>'
const OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'

export function defineCompanionExtras(tag = "companion-extras"): void {
  if (typeof customElements === "undefined" || typeof HTMLElement === "undefined" || customElements.get(tag)) return

  class CompanionExtras extends HTMLElement implements CompanionExtrasElement {
    static observedAttributes = ["send", "sounds"]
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
    private files!: HTMLDivElement
    private go!: HTMLButtonElement

    private limit!: HTMLParagraphElement
    private note!: HTMLParagraphElement
    /** What was not taken of the message being written, a sentence each, said until the message is closed. */
    private refused: string[] = []
    /** The host has not received all of it yet. */
    private waits = false

    get message() { return this.kept.id }
    get empty() { return isEmpty(this.kept) }
    get written() { return !!this.kept.text.trim() && !isTooLong(this.kept.text) }
    /** How many pictures wait with it. */
    get pictures() { return this.kept.pictures.length }
    private get base() { return (this.getAttribute("base") || "api/messages").replace(/\/$/, "") }
    private get slotKey() { return `companion-extras:${this.base}` }

    connectedCallback() {
      if (this.shadowRoot) return
      const root = this.attachShadow({ mode: "open" })
      root.innerHTML = `<style>${STYLE}</style>
        <button type="button" class="plus" part="plus" aria-expanded="false" aria-controls="panel">${PLUS}<span></span></button>
        <div class="panel" part="panel" id="panel" hidden>
          <textarea aria-describedby="limit"></textarea>
          <p class="limit" id="limit"></p>
          <div class="sounds"></div>
          <div class="row"><button type="button" class="add pictures">${PICTURE}<span>Add pictures</span></button><button type="button" class="add sounded">${SOUND}<span>Add a sound file</span></button><slot name="add"></slot><button type="button" class="send" part="send">${SEND}<span>Send</span></button></div>
          <p class="hint">${SOUNDS_TAKEN}</p>
          <input type="file" class="pictured" multiple hidden>
          <input type="file" class="heard" accept="audio/*,.m4a,.mp3,.wav,.ogg,.oga,.opus,.webm,.mid,.midi" hidden>
          <p class="note" role="status"></p>
        </div>`
      this.plus = root.querySelector(".plus")!
      this.panel = root.querySelector(".panel")!
      this.words = root.querySelector("textarea")!
      this.row = root.querySelector(".row")!
      this.limit = root.querySelector(".limit")!
      this.note = root.querySelector(".note")!
      this.files = root.querySelector(".sounds")!
      this.go = root.querySelector(".send")!
      const input = root.querySelector<HTMLInputElement>(".pictured")!, heard = root.querySelector<HTMLInputElement>(".heard")!
      // Named types rather than image/*: an iPhone then gives a HEIC photo as JPEG.
      input.accept = Object.keys(PICTURE_TYPES).join(",")
      this.plus.addEventListener("click", () => this.toggle())
      root.querySelector(".add.pictures")!.addEventListener("click", () => input.click())
      input.addEventListener("change", () => { this.add([...(input.files ?? [])]); input.value = "" })
      root.querySelector(".add.sounded")!.addEventListener("click", () => heard.click())
      heard.addEventListener("change", () => { const file = heard.files?.[0]; heard.value = ""; if (file) void this.addSound(file).then((why) => { if (why) this.refuse(why) }) })
      this.go.addEventListener("click", () => { if (this.written) this.dispatchEvent(new CustomEvent("extras-send", { detail: { message: this.kept.id } })) })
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

    attributeChangedCallback() { if (this.shadowRoot) this.draw() }

    show(open = true) { this.toggle(open) }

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
      this.note.textContent = [...this.refused, ...(this.waits && !this.empty ? [`Kept on this device. It goes ${this.hasAttribute("send") ? "when you send or record" : "with your recording"}.`] : [])].join("\n")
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

    async attach(file: File): Promise<void> {
      await this.restored
      const why = await this.addSound(file)
      if (why) throw new Error(why)
    }

    /**
     * A sound file goes with the message like a picture, and nothing waits for an answer (jgwill/miadi-orchestration-kit#390).
     * Answers why it was not added, or "".
     */
    private async addSound(file: File): Promise<string> {
      const type = soundType(new Uint8Array(await file.slice(0, 16).arrayBuffer().catch(() => new ArrayBuffer(0))))
      if (file.size > MAX_SOUND_BYTES) return `Not added: ${file.name} is over ${MAX_SOUND_BYTES / 1024 / 1024} MB.`
      if (!type) return `Not added: ${file.name} is not an m4a, mp3, wav, ogg or webm sound file, or a MIDI file.`
      if (this.kept.sounds.length >= MAX_SOUNDS) return `Not added: a message takes ${MAX_SOUNDS} sound files.`
      this.kept.sounds.push({ key: newId(), name: file.name, blob: new File([file], file.name, { type }), remote: null })
      this.draw()
      void this.shelf.put(this.kept)
      this.quietly()
      return ""
    }

    private takeOff(kind: FileKind, key: string) {
      const off = this.kept[kind].find((file) => file.key === key)
      this.kept[kind] = this.kept[kind].filter((file) => file.key !== key)
      if (off?.remote) (this.kept.gone ??= []).push(`${kind}/${off.remote}`)
      this.draw()
      this.sayNote()
      void this.shelf.put(this.kept)
      this.quietly()
    }

    /** The host drops what the person took off, before the message goes: without that it would go with it. */
    private async dropGone(kept: Kept) {
      for (const path of [...(kept.gone ?? [])]) {
        const answer = await fetch(`${this.base}/${kept.id}/${path}`, { method: "DELETE" })
        if (!answer.ok && ![400, 404, 409].includes(answer.status)) throw new Error(`a file taken off is still there (${answer.status})`)
        kept.gone = kept.gone!.filter((other) => other !== path)
      }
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
      await this.dropGone(kept)
      await this.sendFiles(kept, "pictures")
      await this.sendFiles(kept, "sounds")
      await this.dropGone(kept)
      if (id === this.kept.id || !isEmpty(kept)) await this.shelf.put(kept)
    }

    private async sendFiles(kept: Kept, kind: FileKind) {
      const at = `${this.base}/${kept.id}/${kind}`
      for (const file of [...kept[kind]]) {
        if (file.remote) continue
        const answer = await fetch(`${at}?name=${encodeURIComponent(file.name)}`, { method: "POST", headers: { "content-type": file.blob.type }, body: file.blob })
        if (answer.ok) {
          const got = (await answer.json()) as { picture?: { id: string }; sound?: { id: string } }
          file.remote = String((got.picture ?? got.sound)!.id)
          // Taken off the message while it was on its way.
          if (!kept[kind].includes(file)) (kept.gone ??= []).push(`${kind}/${file.remote}`)
        } else if ([409, 413, 415, 422].includes(answer.status)) {
          // The host will not take it on a later try either, and the recording must not wait for it.
          const why = ((await answer.json().catch(() => null)) as { error?: string } | null)?.error ?? answer.statusText
          kept[kind] = kept[kind].filter((other) => other !== file)
          this.refuse(`${file.name} was not taken: ${why}.`)
          if (kept !== this.kept) this.toggle(true) // the message has left, and the box is closed
        } else throw new Error(`${file.name} was not received (${answer.status})`)
        if (kept === this.kept) this.draw()
      }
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

    async reopen(id: string): Promise<boolean> {
      await this.restored
      await (this.sending.get(id) ?? Promise.resolve()).catch(() => {})
      const back = await this.shelf.get(id)
      if (id === this.kept.id) return !this.empty // it is there, also when it was asked for twice at once
      if (!back || isEmpty(back)) return false
      const since = this.kept
      clearTimeout(this.timer)
      back.text = [back.text, since.text].filter((text) => text.trim()).join("\n\n")
      for (const [kind, most, said] of [["pictures", MAX_PICTURES, "pictures"], ["sounds", MAX_SOUNDS, "sound files"]] as const) {
        const room = Math.max(0, most - back[kind].length)
        // The host holds them under the other message, so they are sent again under this one.
        back[kind] = [...back[kind], ...since[kind].slice(0, room).map((file) => ({ ...file, remote: null }))]
        if (since[kind].length > room) this.refuse(`Not added: a message takes ${most} ${said}.`)
      }
      this.kept = back
      this.remember()
      this.words.value = back.text
      this.grow()
      this.draw()
      await this.shelf.put(back)
      this.forget(since.id)
      this.quietly()
      return true
    }

    private button(label: string, className: string, content: string, act: () => void) {
      const button = document.createElement("button")
      button.type = "button"
      button.className = className
      button.innerHTML = content
      if (label) button.setAttribute("aria-label", label)
      button.addEventListener("click", act)
      return button
    }

    /** Each sound file with its name and its size. It goes with the message, and one touch sends it now instead. A MIDI file says nothing aloud, so it has no such touch. */
    private drawSounds() {
      const alone = this.hasAttribute("send"), { sounds } = this.kept
      this.files.textContent = ""
      for (const { key, name, blob, remote } of sounds) {
        const row = document.createElement("div"), midi = blob.type === "audio/midi"
        row.className = `sound${remote ? "" : " waits"}`
        row.setAttribute("role", "group")
        row.setAttribute("aria-label", name || "Sound file")
        row.innerHTML = `${midi ? NOTES : SOUND}<span class="name"></span><span class="size">${megabytes(blob.size)}</span>`
        const called = row.querySelector(".name") as HTMLElement
        called.textContent = called.title = name || "Sound file"
        row.append(this.button(`Remove ${name || "the sound file"}`, "off", OFF, () => this.takeOff("sounds", key)))
        if (alone && !midi) {
          const ways = document.createElement("div")
          ways.className = "ways"
          ways.append(this.button("", "add now", `${SPOKEN}<span>Send it now, as if I had just said it</span>`, () => {
            this.takeOff("sounds", key)
            this.dispatchEvent(new CustomEvent("extras-sound", { detail: { file: new File([blob], name, { type: blob.type }), name } }))
          }))
          row.append(ways)
        }
        this.files.append(row)
      }
      if (!sounds.length) return
      const line = document.createElement("p")
      line.textContent = `${sounds.length > 1 ? "They go" : "It goes"} with ${!alone ? "your recording" : this.written ? "these words when you touch Send, or with your next recording" : "your next recording, or with words: write some, then touch Send"}.`
      this.files.append(line)
    }

    private draw() {
      const said = sayExtras({ text: this.kept.text.trim(), pictures: this.kept.pictures, sounds: this.kept.sounds.map((sound) => sound.blob) })
      const count = this.kept.pictures.length + this.kept.sounds.length + (this.kept.text.trim() ? 1 : 0)
      const alone = this.hasAttribute("send"), heard = this.hasAttribute("sounds")
      const offers = alone ? `Write, or add ${heard ? "pictures or a sound file" : "pictures"}` : `Add words${heard ? ", pictures or a sound file" : " or pictures"}`
      this.words.placeholder = alone ? "Write a message, or words that go with your recording" : "Words that go with your recording"
      this.words.setAttribute("aria-label", this.words.placeholder)
      for (const part of this.shadowRoot!.querySelectorAll<HTMLElement>(".add.sounded, .hint")) part.hidden = !heard || (part.matches(".hint") && this.kept.sounds.length > 0)
      this.go.hidden = !alone
      this.go.disabled = !this.written
      this.drawSounds()
      this.plus.querySelector("span")!.textContent = count ? `${count} added` : "Add"
      this.plus.setAttribute("aria-label", said ? `${said} added. Open to change them` : offers)
      this.plus.title = said || offers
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
        gone.addEventListener("click", () => this.takeOff("pictures", picture.key))
        thumb.append(image, gone)
        this.go.before(thumb)
      })
      this.dispatchEvent(new CustomEvent("extras-change", { detail: { message: this.kept.id, empty: !said, said } }))
    }
  }

  customElements.define(tag, CompanionExtras)
}

defineCompanionExtras()
