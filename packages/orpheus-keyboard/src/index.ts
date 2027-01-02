/**
 * `<orpheus-keyboard>`: a person plays, hears it, keeps a take, and the page receives it as a MIDI file.
 *
 *   <orpheus-keyboard></orpheus-keyboard>
 *
 *   keyboard.deliver = async (file) => { ... }     // the take goes where your page sends a file; throw to say why it cannot
 *   keyboard.setAttribute('paused', 'You are recording. The keys wait until it ends.')
 *
 * The notes come from the keys on the screen, from a keyboard plugged in by cable, or from `play`, which takes them from
 * anything else. They meet in one take. A custom element, so a plain page and a React one use the same keyboard.
 * Importing this module defines it where a browser runs it, and does nothing on a server.
 *
 * It asks the browser for MIDI when the person presses "Connect a MIDI keyboard", and at no other time. Where the browser
 * gives none, it says so in a sentence and the keys on the screen play.
 *
 * From the Playground page of miadisabelle/gmtermux (`web/pixel/views/playground.js`).
 */
import { chordName, createPlaying, midiNumberToNote, startTake, takeToMidiBytes, type PlayedEvent, type PlayedTake, type TakeInProgress } from '@miadi/orpheus-core/played-take'
import { createCable, type Cable, type CableHost } from './cable.js'
import { hearTake, type Hearing } from './hearing.js'
import { firstNote, keysFrom, octaveFrom, whitesIn } from './keys.js'
import { createPiano, type Piano } from './piano.js'

export { createCable, type Cable, type CableHost, type CableState } from './cable.js'
export { hearTake, type Hearing } from './hearing.js'
export { createPiano, type Piano } from './piano.js'
export { KEY_WIDTH, firstNote, keysFrom, octaveFrom, whitesIn, type Key } from './keys.js'

/** How hard a key on the screen is pressed: a finger on glass does not say. */
const SCREEN_VELOCITY = 90

export interface OrpheusKeyboardElement extends HTMLElement {
  /** Where a kept take goes. Without it the element offers no way to send one. An error's message is shown to the person. */
  deliver: ((file: File, take: PlayedTake) => void | Promise<void>) | null
  /** Play a note or move the pedal from any source, at a time of `performance.now()`. */
  play(event: PlayedEvent, at?: number): void
  /** The take that was kept last, or null. */
  readonly take: PlayedTake | null
  /** A take is being played now. */
  readonly taking: boolean
  /** A kept take went nowhere yet, or one is being played. */
  readonly unsent: boolean
  /** Something sounds or is being kept: a note, a take, or the playing back of one. */
  readonly active: boolean
  /** End what sounds. A take being played goes on. */
  silence(): void
  /** Let the browser start the sound. Call it in the click that shows the element. */
  wake(): void
}

const svg = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`
const ICON = {
  cable: svg('<path d="M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3"/>'),
  cut: svg('<path d="M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3M4 21 20 3"/>'),
  lower: svg('<path d="m14 6-6 6 6 6"/>'),
  higher: svg('<path d="m10 6 6 6-6 6"/>'),
  begin: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/>'),
  end: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>'),
  hear: svg('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
  add: svg('<path d="M12 5v14M5 12h14"/>'),
}

const STYLE = `
:host { display: flex; flex-direction: column; font: inherit; color: inherit; --accent: var(--orpheus-keyboard-accent, #d4a843); }
.line, .top, .keys, .bar, .say { flex: none; }
:host([hidden]), [hidden] { display: none !important; }
button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
button:disabled { opacity: .45; cursor: default; }
svg { flex: 0 0 auto; width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
p { margin: 0; }
.line { display: flex; align-items: center; gap: 8px; min-height: 44px; font-size: 14px; line-height: 1.35; }
.line > svg { opacity: .8; }
/* It asks for nothing, so it stands under what the person does. */
.line.none { order: 1; margin-top: 8px; }
.act { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 6px 14px; border-radius: 10px; font-size: 15px; background: color-mix(in srgb, currentColor 11%, transparent); }
.act.first { order: -1; font-weight: 700; color: #151515; background: var(--accent); }
.act.taking { font-weight: 700; box-shadow: inset 0 0 0 2px var(--accent); }
.top { display: flex; align-items: center; gap: 4px; min-height: 44px; margin-top: 4px; }
.held { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; }
.held b { margin-right: 8px; font-size: 19px; }
.shift { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; }
.keys { position: relative; height: clamp(150px, 26vh, 220px); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.key { position: absolute; top: 0; box-sizing: border-box; padding: 0; border-radius: 0 0 7px 7px; touch-action: none; }
.white { height: 100%; border: 1px solid #55524a; background: #f4f1e9; color: #4b4840; }
.black { height: 62%; z-index: 1; border: 1px solid #000; background: #1d1c1a; }
.key span { position: absolute; left: 0; right: 0; bottom: 7px; font-size: 12px; text-align: center; pointer-events: none; }
.key.down { background: var(--accent); color: #151515; }
.key:focus-visible { outline-offset: -4px; z-index: 2; }
.keys.waits { opacity: .4; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; }
.say { min-height: 1.4em; margin-top: 8px; font-size: 14px; line-height: 1.4; }
.say.bad { font-weight: 700; }
`

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
const notesOf = (count: number) => `${count} note${count === 1 ? '' : 's'}`
/** An iPad says it is a Mac, and no Mac has a touch screen. */
const isApple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)

/** What the page can say of the cable, for the browser it is in. */
export function sayNoMidi(apple: boolean, secure: boolean): string {
  if (apple) return 'A keyboard plugged into this device is not heard here: no browser on an iPhone or an iPad gives a page access to MIDI. The keys on the screen play.'
  if (!secure) return 'A keyboard plugged in by cable is heard only on a page opened with https. The keys on the screen play.'
  return 'A keyboard plugged in by cable is not heard here: this browser gives a page no access to MIDI. Chrome does, on a computer and on Android. The keys on the screen play.'
}

export function defineOrpheusKeyboard(tag = 'orpheus-keyboard'): void {
  if (typeof customElements === 'undefined' || typeof HTMLElement === 'undefined' || customElements.get(tag)) return

  class OrpheusKeyboard extends HTMLElement implements OrpheusKeyboardElement {
    static observedAttributes = ['paused']
    private to: OrpheusKeyboardElement['deliver'] = null
    private playing = createPlaying()
    private running: TakeInProgress | null = null
    private kept: PlayedTake | null = null
    private file: File | null = null
    /** Where the kept take is: on this page, on its way, or with the page that asked for it. */
    private where: 'here' | 'leaving' | 'gone' = 'here'
    private why = ''
    private pedal = 0
    private context: AudioContext | null = null
    private piano: Piano | null = null
    private hearing: Hearing | null = null
    private cable!: Cable
    private first = 60
    private whites = 0
    private fingers = new Map<number, number>()
    private typed = new Map<string, number>()
    private wasActive = false
    private ticks: ReturnType<typeof setInterval> | undefined
    private watch: ResizeObserver | null = null
    private parts!: Record<'cable' | 'held' | 'lower' | 'higher' | 'keys' | 'begin' | 'hear' | 'add' | 'say', HTMLElement>

    get deliver() { return this.to }
    set deliver(to) { this.to = to; this.draw() }
    get take() { return this.kept }
    get taking() { return !!this.running }
    get unsent() { return !!this.running || (!!this.kept && this.where !== 'gone') }
    get active() { return !!this.running || !!this.hearing || this.playing.sounding.length > 0 }
    private get paused() { return this.hasAttribute('paused') }

    connectedCallback() {
      // A page may set it before this module has loaded: the element then holds it over the accessor of its class.
      if (Object.hasOwn(this, 'deliver')) { const { deliver } = this; delete (this as Partial<OrpheusKeyboard>).deliver; this.deliver = deliver }
      if (!this.shadowRoot) this.build()
      this.watch = new ResizeObserver(() => this.fit())
      this.watch.observe(this.parts.keys)
      this.fit()
      void this.cable.connectIfAllowed()
      this.draw()
    }

    disconnectedCallback() {
      this.watch?.disconnect()
      this.cable.close()
      this.endTake()
      this.silence()
    }

    attributeChangedCallback() {
      if (!this.shadowRoot) return
      if (this.paused) { this.endTake(); this.silence(); void this.context?.suspend().catch(() => {}) }
      this.draw()
    }

    private build() {
      const root = this.attachShadow({ mode: 'open' })
      root.innerHTML = `<style>${STYLE}</style>
        <div class="line cable"></div>
        <div class="top"><p class="held"></p>
          <button type="button" class="shift lower" aria-label="An octave lower" title="An octave lower">${ICON.lower}</button>
          <button type="button" class="shift higher" aria-label="An octave higher" title="An octave higher">${ICON.higher}</button></div>
        <div class="keys" role="group" aria-label="Keyboard. Arrows choose a key, Space plays it."></div>
        <div class="bar"><button type="button" class="act begin"></button><button type="button" class="act hear"></button><button type="button" class="act add"></button></div>
        <p class="say" role="status"></p>`
      const get = (name: string) => root.querySelector<HTMLElement>(`.${name}`)!
      this.parts = { cable: get('cable'), held: get('held'), lower: get('lower'), higher: get('higher'), keys: get('keys'), begin: get('begin'), hear: get('hear'), add: get('add'), say: get('say') }
      const midi: CableHost = { requestMIDIAccess: navigator.requestMIDIAccess?.bind(navigator), permissions: navigator.permissions }
      this.cable = createCable(midi, (event, at) => this.play(event, at), () => this.draw())
      // A browser lets sound begin in a touch's end or a click, and not at its start.
      root.addEventListener('click', () => this.wake())
      root.addEventListener('pointerup', () => this.wake())
      this.parts.lower.addEventListener('click', () => this.shift(-1))
      this.parts.higher.addEventListener('click', () => this.shift(1))
      this.parts.begin.addEventListener('click', () => (this.running ? this.endTake() : this.beginTake()))
      this.parts.hear.addEventListener('click', () => (this.hearing ? this.hearing.stop() : this.hear()))
      this.parts.add.addEventListener('click', () => void this.send())
      this.parts.cable.addEventListener('click', (event) => { if ((event.target as Element).closest('button')) void this.cable.connect() })
      this.listenToKeys(this.parts.keys)
    }

    wake() {
      if (this.paused || typeof AudioContext === 'undefined') return
      if (!this.context) {
        this.context = new AudioContext({ latencyHint: 'interactive' })
        this.piano = createPiano(this.context)
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {})
    }

    play(event: PlayedEvent, at = performance.now()) {
      if (this.paused) { if (event.type === 'pedal') this.pedal = event.value; return }
      if (event.type === 'noteOn') { this.wake(); this.hearing?.stop() }
      if (event.type === 'pedal') this.pedal = event.value
      this.running?.add(event, at)
      const { start, stop } = this.playing.take(event)
      for (const note of stop) this.piano?.stop(note)
      if (start) this.piano?.start(start.note, start.velocity)
      this.drawPlayed()
    }

    silence() {
      this.hearing?.stop()
      this.fingers.clear()
      this.typed.clear()
      // The take has the release of every note that is ended here.
      for (const note of this.playing.held) this.running?.add({ type: 'noteOff', note }, performance.now())
      this.playing.silence()
      this.piano?.silence()
      this.drawPlayed()
    }

    private beginTake() {
      this.hearing?.stop()
      this.why = ''
      this.running = startTake(this.pedal)
      clearInterval(this.ticks)
      this.ticks = setInterval(() => this.sayWhere(), 250)
      this.draw()
    }

    private endTake() {
      const take = this.running?.end(performance.now())
      if (!this.running) return
      this.running = null
      clearInterval(this.ticks)
      if (take) {
        this.kept = take
        this.where = 'here'
        const now = new Date(), two = (part: number) => String(part).padStart(2, '0')
        const name = `keyboard-take-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.mid`
        this.file = new File([new Uint8Array(takeToMidiBytes(take))], name, { type: 'audio/midi' })
      } else this.why = 'No note was played, so there is no take.'
      this.draw()
    }

    private hear() {
      this.wake()
      if (!this.kept || !this.context || !this.piano) return
      this.playing.silence()
      this.piano.silence()
      const context = this.context
      this.hearing = hearTake(this.kept, this.piano, () => context.currentTime, () => { this.hearing = null; clearInterval(this.ticks); this.draw() })
      clearInterval(this.ticks)
      this.ticks = setInterval(() => this.sayWhere(), 250)
      this.draw()
    }

    private async send() {
      const { file, kept } = this
      if (!this.to || !file || !kept || this.where !== 'here') return
      this.where = 'leaving'
      this.why = ''
      this.draw()
      let why = ''
      try { await this.to(file, kept) } catch (error) { why = (error as Error)?.message || 'This take was not taken.' }
      // Another take was kept while this one was on its way.
      if (this.file !== file) return
      this.where = why ? 'here' : 'gone'
      this.why = why
      this.draw()
    }

    // ── the keys on the screen ──

    private fit() {
      const whites = whitesIn(this.parts.keys.clientWidth)
      if (!this.parts.keys.clientWidth || whites === this.whites) return
      if (!this.whites) this.first = firstNote(whites)
      this.whites = whites
      this.drawKeys()
    }

    private shift(step: -1 | 1) {
      const next = octaveFrom(this.first, step)
      if (next === null) return
      this.first = next
      this.drawKeys()
    }

    private drawKeys() {
      const wide = 100 / this.whites, keys = keysFrom(this.first, this.whites)
      this.parts.keys.innerHTML = keys.map(({ note, black, after }, i) => {
        const left = black ? after * wide - wide * 0.31 : after * wide, name = midiNumberToNote(note)
        return `<button type="button" class="key ${black ? 'black' : 'white'}" data-note="${note}" tabindex="${i ? -1 : 0}" aria-label="${name.replace('#', ' sharp ')}" style="left:${left}%;width:${black ? wide * 0.62 : wide}%">${note % 12 ? '' : `<span>${name}</span>`}</button>`
      }).join('')
      this.parts.lower.toggleAttribute('disabled', octaveFrom(this.first, -1) === null)
      this.parts.higher.toggleAttribute('disabled', octaveFrom(this.first, 1) === null)
      this.drawPlayed()
    }

    private listenToKeys(keys: HTMLElement) {
      const under = (event: PointerEvent) => {
        const key = this.shadowRoot!.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('.key')
        return key ? Number(key.dataset.note) : null
      }
      const off = (event: PointerEvent) => {
        const note = this.fingers.get(event.pointerId)
        this.fingers.delete(event.pointerId)
        // Two fingers can hold one key.
        if (note !== undefined && ![...this.fingers.values()].includes(note)) this.play({ type: 'noteOff', note }, event.timeStamp)
      }
      const on = (event: PointerEvent, note: number) => {
        this.fingers.set(event.pointerId, note)
        this.play({ type: 'noteOn', note, velocity: SCREEN_VELOCITY }, event.timeStamp)
      }
      keys.addEventListener('pointerdown', (event) => {
        const note = under(event)
        if (note === null || event.button || this.paused) return
        if (keys.setPointerCapture) try { keys.setPointerCapture(event.pointerId) } catch { /* a pointer that is gone already */ }
        on(event, note)
      })
      // A finger that slides plays the keys it meets.
      keys.addEventListener('pointermove', (event) => {
        if (!this.fingers.has(event.pointerId)) return
        const note = under(event)
        if (note === null || note === this.fingers.get(event.pointerId)) return
        off(event)
        on(event, note)
      })
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) keys.addEventListener(end, off)
      keys.addEventListener('contextmenu', (event) => event.preventDefault())
      keys.addEventListener('keydown', (event) => {
        const key = (event.target as Element).closest<HTMLElement>('.key')
        if (!key || event.ctrlKey || event.metaKey || event.altKey) return
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (step) {
          const other = this.keyOf(Number(key.dataset.note) + step)
          event.preventDefault()
          if (!other) return
          key.tabIndex = -1
          other.tabIndex = 0
          other.focus()
        } else if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault()
          if (event.repeat || this.typed.has(event.key)) return
          this.typed.set(event.key, Number(key.dataset.note))
          this.play({ type: 'noteOn', note: Number(key.dataset.note), velocity: SCREEN_VELOCITY }, event.timeStamp)
        }
      })
      const up = (key: string, at: number) => {
        const note = this.typed.get(key)
        if (this.typed.delete(key)) this.play({ type: 'noteOff', note: note! }, at)
      }
      keys.addEventListener('keyup', (event) => up(event.key, event.timeStamp))
      // The key that is up is not heard once another element has the focus.
      keys.addEventListener('focusout', (event) => { if (!keys.contains(event.relatedTarget as Node)) for (const key of [...this.typed.keys()]) up(key, event.timeStamp) })
    }

    private keyOf(note: number) { return this.parts.keys.querySelector<HTMLElement>(`[data-note="${note}"]`) }

    // ── what the person reads ──

    private draw() {
      if (!this.shadowRoot) return
      this.drawCable()
      const { begin, hear, add, keys } = this.parts, kept = !!this.kept && !this.running
      keys.classList.toggle('waits', this.paused)
      const act = (button: HTMLElement, icon: string, words: string) => { button.innerHTML = `${icon}<span>${words}</span>` }
      act(begin, this.running ? ICON.end : ICON.begin, this.running ? 'End the take' : this.kept ? 'Start another take' : 'Start a take')
      begin.classList.toggle('taking', !!this.running)
      begin.classList.toggle('first', !this.running && !this.kept)
      begin.toggleAttribute('disabled', this.paused)
      act(hear, this.hearing ? ICON.end : ICON.hear, this.hearing ? 'Stop' : 'Hear it')
      hear.hidden = !kept
      hear.toggleAttribute('disabled', this.paused)
      act(add, ICON.add, this.getAttribute('deliver-label') || 'Add this take')
      add.hidden = !kept || !this.to || this.where === 'gone'
      add.classList.add('first')
      add.toggleAttribute('disabled', this.where !== 'here')
      this.drawPlayed()
      this.sayWhere()
    }

    private drawCable() {
      const { state, names } = this.cable, line = this.parts.cable
      const offer = (words: string) => `<button type="button" class="act">${ICON.cable}<span>${words}</span></button>`
      const said: Record<typeof state, [icon: string, words: string, button?: string]> = {
        absent: [ICON.cut, sayNoMidi(isApple(), isSecureContext)],
        asleep: ['', '', offer('Connect a MIDI keyboard')],
        asking: [ICON.cable, 'Your browser asks if this page may use MIDI. Answer it to play by cable.'],
        refused: [ICON.cut, 'The browser does not let this page use MIDI. Allow it in the settings of this site, then try again. The keys on the screen play.', offer('Try again')],
        failed: [ICON.cut, 'The browser could not open the MIDI ports of this machine. The keys on the screen play.', offer('Try again')],
        ready: [ICON.cable, names.length ? `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} connected.` : 'No keyboard is plugged in. This page hears one as soon as it is.'],
      }
      const [icon, words, button = ''] = said[state]
      line.classList.toggle('none', state === 'absent')
      line.innerHTML = `${icon}<p hidden></p>${button}`
      const text = line.querySelector('p')!
      text.textContent = words
      text.hidden = !words
    }

    /** The keys that are down, and the name of what is held. Tells the page when the keyboard begins to sound, and when it rests. */
    private drawPlayed() {
      if (!this.shadowRoot) return
      const held = this.playing.held, chord = chordName(held)
      for (const key of this.parts.keys.querySelectorAll<HTMLElement>('.key')) key.classList.toggle('down', held.includes(Number(key.dataset.note)))
      this.parts.held.replaceChildren()
      if (chord) this.parts.held.append(Object.assign(document.createElement('b'), { textContent: chord }), ' ')
      this.parts.held.append(held.map(midiNumberToNote).join(' '))
      if (this.active !== this.wasActive) {
        this.wasActive = this.active
        this.dispatchEvent(new CustomEvent(this.active ? 'keyboard-active' : 'keyboard-rest'))
      }
    }

    private sayWhere() {
      const { say } = this.parts, kept = this.kept
      const words = this.paused ? this.getAttribute('paused') || 'The keys wait.'
        : this.running ? (this.running.notes ? `${clock(this.running.msAt(performance.now()))}, ${notesOf(this.running.notes)}.` : 'Play. The take begins with your first note.')
        : this.hearing && kept ? `${clock(this.hearing.at())} of ${clock(kept.ms)}`
        : this.why ? this.why
        : !kept ? ''
        : `${clock(kept.ms)}, ${notesOf(kept.notes)}. ${this.where === 'gone' ? this.getAttribute('delivered') || 'It was added.' : this.where === 'leaving' ? 'It is being added.' : `This take is on this page only${this.to ? ' until you add it' : ''}. Another one replaces it.`}`
      say.classList.toggle('bad', !this.paused && !this.running && !this.hearing && !!this.why)
      if (say.textContent !== words) say.textContent = words
      // The time moves four times a second: a screen reader is not told each of them.
      say.setAttribute('aria-live', this.running || this.hearing ? 'off' : 'polite')
    }
  }
  customElements.define(tag, OrpheusKeyboard)
}

defineOrpheusKeyboard()

declare global {
  interface HTMLElementTagNameMap { 'orpheus-keyboard': OrpheusKeyboardElement }
}
