/**
 * `<companion-on-the-go>`: a companion's page for somebody who walks, in the cold, with gloves. Three large places, one way
 * out, and a voice that says what happened. A custom element, so a plain page and a React one use the same mode. Importing
 * this module defines it where a browser runs it, and does nothing on a server.
 *
 *   <companion-on-the-go open name="Mia" companion="mia" place="Episode 587" lang="en" wait="5" place-mm="20"></companion-on-the-go>
 *
 * It lies over the page, which keeps its recorder, its recordings and its one audio element. The page tells it what it
 * knows with `tell(page)`, at each change, and gives it a voice (`sayWhenFree`). It answers these events:
 *
 *   companion-record      { goOn }     begin a recording, or go on with the one that is held
 *   companion-hold        { leaving }  hold the recording. `leaving`: it goes after the wait, unless the person goes on
 *   companion-send        { what }     send the `recording`, the `words` alone, or the recording `as-is`
 *   companion-hear        { act }      the companion's voice: `hear`, `hold-voice`, `go-on-voice`, `back` or `again`
 *   companion-whole-page               the person wants their page again
 *
 * Attributes: `wait` is the seconds before a recording leaves, `place-mm` the least size of a large place, in both
 * directions, and `say-in-pause="no"` keeps the page silent while a recording is held. The states, the words and the sentences are `./on-the-go-state`.
 */
import {
  firstState, headWords, langOf, nextState, ON_THE_GO, placesFor, saysOn, soundFile, soundFiles, stripFor,
  type Lang, type OnTheGoAct, type OnTheGoEvent, type OnTheGoPage, type OnTheGoPlace, type OnTheGoSign, type OnTheGoSound, type OnTheGoState,
} from "./on-the-go-state.js"

export * from "./on-the-go-state.js"

// ---------- a touch with a glove ----------

/** The fingers on a page: two of them do nothing, wherever they are. */
interface Fingers { down: Set<number>; several: boolean }
const fingersOf = new WeakMap<Document, Fingers>()
function watchFingers(page: Document): Fingers {
  const known = fingersOf.get(page)
  if (known) return known
  const fingers: Fingers = { down: new Set(), several: false }
  const options = { capture: true, passive: true }
  page.addEventListener("pointerdown", (event) => {
    // The first finger of a touch: one that the browser lost sight of before is not on the screen any more.
    if (event.isPrimary) { fingers.down.clear(); fingers.several = false }
    fingers.down.add(event.pointerId)
    if (fingers.down.size > 1) fingers.several = true
  }, options)
  for (const name of ["pointerup", "pointercancel"] as const) page.addEventListener(name, (event) => { fingers.down.delete(event.pointerId) }, options)
  fingersOf.set(page, fingers)
  return fingers
}

export interface GuardedTouch {
  /** It does something else from now on, so it takes no touch for a while, and a finger already on it does nothing. */
  changed(): void
  free(): void
}

/**
 * One touch of a button, as a glove gives it (G3, G4). It acts when the finger is lifted, on the button where it came down,
 * however long it stayed and however far it slipped inside. A finger that left the button does nothing, two fingers do
 * nothing, and a button that has just changed takes no touch for `settle` milliseconds. A keyboard and a screen reader
 * work as on any button. While it is touched it has the class `touched`, and while it takes no touch, `settling`.
 */
export function guardTouch(element: HTMLElement, { settle = ON_THE_GO.settleMs, press }: { settle?: number; press: () => void }): GuardedTouch {
  const fingers = watchFingers(element.ownerDocument)
  let down: { id: number; change: number } | null = null, change = 0, changedAt = -Infinity, lifted = -Infinity
  let settled: ReturnType<typeof setTimeout> | undefined
  const now = () => performance.now()
  const inside = (event: PointerEvent) => { const box = element.getBoundingClientRect(); return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom }
  const act = () => { if (now() - changedAt >= settle) press() }
  const lift = () => { down = null; element.classList.remove("touched") }
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return
    down = { id: event.pointerId, change }
    if (now() - changedAt >= settle) element.classList.add("touched")
    // The finger is followed when it slips out, so its lifting is known.
    try { element.setPointerCapture(event.pointerId) } catch { /* the pointer is gone already */ }
  }
  const onUp = (event: PointerEvent) => {
    if (!down || down.id !== event.pointerId) return
    const same = down.change === change && !fingers.several && inside(event)
    lift()
    lifted = now()
    if (same) act()
  }
  const onCancel = () => { lift(); lifted = now() }
  // A finger's own click comes just after it was lifted. A click with no finger before it is a key or a screen reader.
  const onClick = () => { if (now() - lifted > 700) act() }
  element.addEventListener("pointerdown", onDown)
  element.addEventListener("pointerup", onUp)
  element.addEventListener("pointercancel", onCancel)
  element.addEventListener("click", onClick)
  return {
    changed() {
      change += 1
      changedAt = now()
      element.classList.add("settling")
      clearTimeout(settled)
      settled = setTimeout(() => element.classList.remove("settling"), settle)
    },
    free() {
      clearTimeout(settled)
      element.removeEventListener("pointerdown", onDown)
      element.removeEventListener("pointerup", onUp)
      element.removeEventListener("pointercancel", onCancel)
      element.removeEventListener("click", onClick)
    },
  }
}

// ---------- the page's own voice ----------

export interface PageVoice {
  /** Says these in order, once nothing records. True when all were heard. `still`: whether it is true yet when its turn comes. */
  say(sounds: OnTheGoSound[], options?: { still?: () => boolean }): Promise<boolean>
  /** Drops what waits and what is being said, and leaves the audio element as it is. */
  stop(): void
  /** Something is said, or waits. */
  readonly busy: boolean
}
export interface PageVoiceOptions {
  /** Where a sound is. */
  url: (sound: OnTheGoSound) => string
  /** The voice takes the audio element, and gives it back. */
  before?: () => void
  after?: () => void
  /** The longest a sound may take, in milliseconds, before the next one: a page that was put to sleep may never hear its end. */
  most?: number
}

/**
 * The page's sentences on its one audio element, one at a time, and never while the recorder runs (G7, G8). `recorder`
 * answers the recorder, or null when there is none. A browser lets a page play from its first touch on, and that
 * belongs to one audio element, so the page gives the one the companion's voice plays in.
 */
export function sayWhenFree(audio: HTMLAudioElement, recorder: () => { state: string } | null, { url, before, after, most = 15000 }: PageVoiceOptions): PageVoice {
  interface Turn { sounds: OnTheGoSound[]; still: () => boolean; done: (heard: boolean) => void }
  let turns: Turn[] = [], round = 0, runs = false, taken = false, giveUp: (() => void) | null = null
  const runsNow = () => recorder()?.state === "recording"
  const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
  const one = (sound: OnTheGoSound) => new Promise<boolean>((done) => {
    let over = false
    const end = (heard: boolean) => {
      if (over) return
      over = true
      clearTimeout(guard)
      audio.removeEventListener("ended", ended)
      audio.removeEventListener("error", failed)
      giveUp = null
      done(heard)
    }
    const ended = () => end(true), failed = () => end(false)
    const guard = setTimeout(failed, most)
    giveUp = failed
    audio.loop = false
    audio.src = url(sound)
    audio.addEventListener("ended", ended)
    audio.addEventListener("error", failed)
    // Refused without a touch before it: what follows would be refused too, and nothing waits for it.
    Promise.resolve(audio.play()).catch(failed)
  })
  // The first sound starts in the same step as the touch that asked for it: a browser may allow no other.
  async function run() {
    const mine = round
    runs = true
    while (turns.length && mine === round) {
      const turn = turns[0]!
      while (mine === round && turn.still() && runsNow()) await pause(200)
      if (mine !== round) return
      let heard = turn.still()
      if (heard) {
        if (!taken) { taken = true; before?.() }
        for (const sound of turn.sounds) {
          heard = await one(sound)
          if (mine !== round) return
          if (!heard || !turn.still() || runsNow()) break
        }
      }
      turns.shift()
      turn.done(heard)
    }
    if (mine !== round) return
    runs = false
    if (taken) { taken = false; after?.() }
  }
  return {
    say(sounds, { still = () => true } = {}) {
      if (!sounds.length) return Promise.resolve(true)
      return new Promise((done) => {
        turns.push({ sounds, still, done })
        if (!runs) void run()
      })
    },
    stop() {
      round += 1
      const left = turns
      turns = []
      runs = taken = false
      giveUp?.()
      left.forEach((turn) => turn.done(false))
    },
    get busy() { return runs },
  }
}

/** The mode's sound files, read into memory so they play without a network. Until they are, `url` answers their address. */
export function loadSounds(base: string, { lang = "en", companion = "" }: { lang?: Lang; companion?: string } = {}): { ready: Promise<boolean>; url: (sound: OnTheGoSound) => string } {
  const root = base.replace(/\/$/, ""), held = new Map<string, string>()
  const mine = soundFiles().filter((one) => (!one.lang || one.lang === lang)).map((one) => one.file).filter((file) => {
    const [, sound] = /^(?:\w+\/)?([\w-]+)/.exec(file)!
    return file === soundFile(sound as OnTheGoSound, { lang, companion })
  })
  const read = async (file: string) => {
    const answer = await fetch(`${root}/${file}`)
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    held.set(file, URL.createObjectURL(await answer.blob()))
  }
  return {
    ready: Promise.allSettled(mine.map(read)).then((all) => all.every((one) => one.status === "fulfilled")),
    url: (sound) => { const file = soundFile(sound, { lang, companion }); return held.get(file) ?? `${root}/${file}` },
  }
}

// ---------- what is kept on the device ----------

/** For the next visit: that the mode was on, and that its first explanation was heard. A storage that refuses keeps nothing. */
export function rememberMode(storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null | undefined) {
  const read = (key: string) => { try { return storage?.getItem(key) ?? null } catch { return null } }
  const write = (key: string, on: boolean) => { try { if (on) storage?.setItem(key, "1"); else storage?.removeItem(key) } catch { /* nothing is kept */ } }
  return {
    get on() { return read("on-the-go") === "1" },
    set on(yes: boolean) { write("on-the-go", yes) },
    get explained() { return read("on-the-go-explained") === "1" },
    set explained(yes: boolean) { write("on-the-go-explained", yes) },
  }
}

// ---------- the element ----------

export interface CompanionOnTheGoElement extends HTMLElement {
  readonly state: OnTheGoState
  /** It speaks while a recording is held: the page asks before its note, when a held recording goes on. */
  readonly saysInPause: boolean
  /** What says the sentences. Without it the mode is silent. */
  voice: PageVoice | null
  /** What the page knows now. */
  tell(page: OnTheGoPage): void
  /** The person touched Record in another way, or the page goes on by itself: the recorder is about to begin. */
  begins(): void
}

const icon = (path: string, width = 1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'
const SIGNS: Record<OnTheGoSign, string> = {
  mic: icon(MIC),
  stop: icon('<rect x="5.5" y="5.5" width="13" height="13" rx="2" fill="currentColor"/>'),
  hold: icon('<path d="M8 5v14M16 5v14"/>', 3.6),
  play: icon('<path d="M7 4.5v15L19.5 12z" fill="currentColor"/>'),
  send: icon('<path d="M12 20V5M5 12l7-7 7 7"/>', 2.6),
  back: icon('<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 4 14"/>', 2.2),
  start: icon('<path d="M6 5v14"/><path d="M19 5v14L9 12z" fill="currentColor"/>', 2.4),
  nomic: icon(`${MIC}<path d="M4 3l16 18"/>`, 2.1),
  here: icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.6),
  dot: icon('<circle cx="12" cy="12" r="7" fill="currentColor"/>'),
  phone: icon('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>'),
  voice: icon('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>', 2.4),
}
const WHOLE = icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', 2.1)

const STYLE = `
:host { --size: calc(var(--on-the-go-mm, ${ON_THE_GO.placeMm}) * ${ON_THE_GO.pxPerMm.toFixed(3)}px); --between: ${Math.round(ON_THE_GO.betweenMm * ON_THE_GO.pxPerMm)}px;
  --bg: var(--on-the-go-bg, #0b1512); --lift: var(--on-the-go-lift, #1b3129); --line: var(--on-the-go-line, #2a4a3e); --edge: var(--on-the-go-edge, #477b65); --ink: var(--on-the-go-ink, #e8f1ec); --muted: var(--on-the-go-muted, #9fb3a9);
  --mint: var(--on-the-go-mint, #7fe0b4); --on-mint: #062117; --live: var(--on-the-go-live, #ff8a7a); --on-live: #2b0906; --gold: var(--on-the-go-gold, #e8c46a); --on-gold: #241a02;
  display: none; position: fixed; inset: 0; z-index: 60; box-sizing: border-box; overflow: hidden; gap: var(--between);
  --tall: min(var(--size), 29vh); /* in a window too low for them, the places are lower and nothing is cut */
  grid-template: "head head" auto "strip strip" minmax(0, min(6.8rem, 118px)) "big big" minmax(var(--tall), 1.4fr) "left right" minmax(var(--tall), 1fr) / minmax(var(--size), 1fr) minmax(var(--size), 1fr);
  padding: calc(env(safe-area-inset-top, 0px) + 10px) calc(env(safe-area-inset-right, 0px) + 14px) max(14px, env(safe-area-inset-bottom, 0px)) calc(env(safe-area-inset-left, 0px) + 14px);
  background: var(--bg); color: var(--ink); line-height: 1.25; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
:host([open]) { display: grid; }
/* The phone on its side: the three stand beside one another. */
@media (max-height: 480px) and (min-width: 560px) { :host { grid-template: "head strip strip" 100px "big left right" minmax(min(var(--size), 50vh), 1fr) / minmax(var(--size), 1.5fr) minmax(var(--size), 1fr) minmax(var(--size), 1fr); } }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: none; }
button:focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; }
svg { display: block; flex: none; }
.head, .strip, .place { min-width: 0; min-height: 0; }
/* Whom the person speaks with, and the one small way out, at the top, where a thumb does not rest. */
.head { grid-area: head; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: -6px; }
.head div { min-width: 0; }
.head strong, .head small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.head strong { font-size: 1.35rem; line-height: 1.15; }
.head small { color: var(--muted); font-size: .95rem; }
.whole { flex: none; display: flex; align-items: center; gap: 9px; min-height: 56px; padding: 0 16px; border: 1px solid var(--edge); border-radius: 18px; background: none; font-size: min(1.05rem, 20px); font-weight: 700; }
.whole svg { width: 22px; height: 22px; }
.whole.touched { background: var(--lift); }
/* What happens now, in a word that is read at a glance. The same words are said aloud. */
.strip { grid-area: strip; display: grid; grid-template-columns: 38px minmax(0, 1fr) auto; align-content: center; align-items: center; gap: 3px min(14px, 2.8vw); padding: 8px min(16px, 3vw); border-radius: 20px; border: 2px solid transparent; }
.strip .sign { grid-row: 1 / span 2; }
.strip .sign svg { width: 38px; height: 38px; }
.strip b { font-size: calc(min(1.7rem, 6.8vw, 34px) * var(--fit, 1) * var(--wide, 1)); line-height: 1.12; white-space: nowrap; }
.strip.short b { grid-column: 2 / -1; }
.strip p { grid-column: 2 / -1; margin: 0; font-size: calc(min(1.12rem, 21px, 4.8vw) * var(--fit, 1)); line-height: 1.25; }
.strip time { font: 700 calc(min(2rem, 7.4vw, 38px) * var(--fit, 1) * var(--wide, 1))/1 ui-monospace, "SF Mono", Menlo, monospace; font-variant-numeric: tabular-nums; }
.strip.live { color: var(--live); border-color: var(--live); }
.strip.live p, .strip.mint p { color: var(--ink); }
.strip.gold { background: var(--gold); color: var(--on-gold); }
.strip.mint { color: var(--mint); border-color: var(--edge); }
/* Trouble is the lightest thing on the screen, with a sign: it is not told from a recording by its colour alone. */
.strip.trouble { background: var(--ink); color: var(--bg); }
.heard { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
/* A place: one large thing to touch. Its sign, one or two words, and at most one line more. The letters begin large and
   follow the size set on the device, up to what the place can hold (fitPart). */
.place { position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(8px * var(--fit, 1)); width: 100%; padding: 6px 10px; border: 2px solid var(--edge); border-radius: 30px; background: var(--lift); color: var(--ink); text-align: center; }
.place > * { position: relative; }
.place b { font-size: calc(min(1.5rem, 7vw, 30px) * var(--fit, 1)); line-height: 1.12; font-weight: 800; }
.place small { font-size: calc(min(1.1rem, 21px) * var(--fit, 1)); line-height: 1.2; }
/* A sign gives way before the letters do. */
.place .sign svg { width: calc(var(--sign, 54px) * var(--fit, 1) * var(--fit, 1)); height: calc(var(--sign, 54px) * var(--fit, 1) * var(--fit, 1)); }
.big { grid-area: big; } .left { grid-area: left; } .right { grid-area: right; }
.big b { font-size: calc(min(2.15rem, 9.4vw, 44px) * var(--fit, 1)); }
.big { --sign: 78px; }
/* Too low for a sign over its words: it stands beside them. */
.place.beside { --sign: 38px; display: grid; grid-template-columns: auto minmax(0, max-content); align-content: center; justify-content: center; align-items: center; gap: 2px calc(10px * var(--fit, 1)); }
.place.beside .sign { grid-row: 1 / span 2; }
.place.beside.alone .sign { grid-row: 1; }
.place.beside :is(b, small) { grid-column: 2; }
.big.beside { --sign: 62px; column-gap: calc(18px * var(--fit, 1)); }
.place.mint { background: var(--mint); border-color: var(--mint); color: var(--on-mint); }
.place.live { background: var(--live); border-color: var(--live); color: var(--on-live); }
.place.gold { background: var(--gold); border-color: var(--gold); color: var(--on-gold); }
.place.live-line { background: var(--bg); border-color: var(--live); color: var(--live); }
/* It keeps its place when there is nothing for it to do, and it says so by its lines. */
.place[aria-disabled="true"] { background: none; border-color: var(--line); color: var(--muted); cursor: default; }
/* A touch is seen at once, and during the second when another touch does nothing. */
.place:not([aria-disabled="true"]):is(.touched, .settling) { box-shadow: inset 0 0 0 7px rgba(255, 255, 255, .42); }
.place .gone { position: absolute; inset: 0 auto 0 0; width: 0; background: rgba(0, 0, 0, .17); }
@media (prefers-reduced-motion: no-preference) { .place .gone { transition: width .25s linear; } }
`

/**
 * The largest letters with which a part holds all its words, from the size it asks for down to four tenths of it. A long
 * name, larger letters on the device and a low window all lead here, and no word is ever cut.
 */
function fitPart(part: HTMLElement, name: string, holds: () => boolean): number {
  const at = (size: number) => part.style.setProperty(name, String(size))
  at(1)
  if (holds()) return 1
  let low = .4, high = 1
  for (let n = 0; n < 6; n += 1) { const middle = (low + high) / 2; at(middle); if (holds()) low = middle; else high = middle }
  at(low)
  return low
}

export function defineCompanionOnTheGo(tag = "companion-on-the-go"): void {
  if (typeof customElements === "undefined" || typeof HTMLElement === "undefined" || customElements.get(tag)) return
  const NAMES = ["big", "left", "right"] as const
  type PlaceName = (typeof NAMES)[number]
  interface Drawn { button: HTMLButtonElement; sign: HTMLElement; words: HTMLElement; small: HTMLElement; gone: HTMLElement; touch: GuardedTouch; act: string; shows: string }

  class CompanionOnTheGo extends HTMLElement implements CompanionOnTheGoElement {
    static observedAttributes = ["open", "name", "place", "lang", "wait", "place-mm"]
    voice: PageVoice | null = null
    private now: OnTheGoState = firstState()
    private places = {} as Record<PlaceName, Drawn>
    private parts = {} as Record<"title" | "at" | "whole" | "strip" | "stripSign" | "stripTitle" | "stripTime" | "stripLine" | "status", HTMLElement>
    private stripShows = ""
    private fitted = new Map<HTMLElement, string>()
    private beat: ReturnType<typeof setInterval> | undefined
    private last = 0

    get state() { return this.now }
    private get about() { return { lang: langOf(this.getAttribute("lang")), name: this.getAttribute("name") || "" } }

    connectedCallback() {
      if (!this.shadowRoot) this.build()
      this.setAttribute("role", "region")
      if (this.hasAttribute("open")) this.begin()
      this.draw()
    }
    disconnectedCallback() { this.end() }
    attributeChangedCallback(name: string, was: string | null, is: string | null) {
      if (!this.shadowRoot || was === is) return
      if (name === "place-mm") this.measure()
      if (name === "open" && (was === null) !== (is === null)) { if (is !== null) this.begin(); else this.end() }
      this.draw()
    }

    get saysInPause() { const said = this.getAttribute("say-in-pause"); return said === null ? ON_THE_GO.sayInPause : said !== "no" }
    tell(page: OnTheGoPage) { this.on({ type: "page", page }) }
    begins() { this.on({ type: "begin" }) }

    private fire(name: string, detail: Record<string, unknown> = {}) { this.dispatchEvent(new CustomEvent(`companion-${name}`, { detail, bubbles: true })) }

    /** Everything that happens passes here: the next state, its drawing, what the page does of it, and what is said. */
    private on(event: OnTheGoEvent, act?: () => void) {
      const before = this.now, after = this.now = nextState(before, event)
      if (!this.hasAttribute("open")) return
      this.draw()
      act?.() // the page holds its recorder before anything is said (G7)
      // Said while it is true: what waited for the recorder and is over by then is dropped. An arrival stays true.
      const sounds = saysOn(before, after, { inPause: this.saysInPause })
      if (sounds.length) void this.voice?.say(sounds, { still: () => this.hasAttribute("open") && (this.now.at === after.at || after.at === "sent") })
      // The wait is over. A page that says it is sending already has not to be asked.
      if (event.type === "tick" && before.at === "leaving" && after.at === "sending") this.fire("send", { what: "recording" })
    }

    private build() {
      const root = this.attachShadow({ mode: "open" })
      root.innerHTML = `<style>${STYLE}</style>
        <header class="head"><div><strong></strong><small></small></div><button type="button" class="whole">${WHOLE}<span></span></button></header>
        <div class="strip" aria-hidden="true"><span class="sign"></span><b></b><time></time><p></p></div>
        ${NAMES.map((name) => `<button type="button" class="place ${name}" data-place="${name}"><i class="gone"></i><span class="sign"></span><b></b><small></small></button>`).join("")}
        <div class="heard" role="status"></div>`
      const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
      this.parts = { title: find(".head strong"), at: find(".head small"), whole: find(".whole"), strip: find(".strip"), stripSign: find(".strip .sign"), stripTitle: find(".strip b"), stripTime: find(".strip time"), stripLine: find(".strip p"), status: find(".heard") }
      for (const name of NAMES) {
        const button = find<HTMLButtonElement>(`.${name}`), part = (selector: string) => button.querySelector<HTMLElement>(selector)!
        this.places[name] = { button, sign: part(".sign"), words: part("b"), small: part("small"), gone: part(".gone"), act: "", shows: "", touch: guardTouch(button, { press: () => this.press(name) }) }
      }
      guardTouch(this.parts.whole, { settle: 0, press: () => this.fire("whole-page") })
      // The page closes the mode within this touch, and a browser makes a click of the touch after that: it would land on
      // what was under the finger.
      this.parts.whole.addEventListener("touchend", (event) => { if (event.cancelable) event.preventDefault() })
      root.addEventListener("contextmenu", (event) => event.preventDefault())
      this.measure()
    }
    private measure() {
      const mm = Number(this.getAttribute("place-mm"))
      if (mm > 0) this.style.setProperty("--on-the-go-mm", String(mm)); else this.style.removeProperty("--on-the-go-mm")
    }

    private begin() {
      if (this.beat !== undefined) return
      const wait = Number(this.getAttribute("wait"))
      this.now = { ...firstState(), wait: this.hasAttribute("wait") && wait >= 0 ? wait : ON_THE_GO.waitSeconds }
      this.last = performance.now()
      this.beat = setInterval(() => {
        const now = performance.now(), seconds = (now - this.last) / 1000
        this.last = now
        this.on({ type: "tick", seconds })
      }, 250)
      this.ownerDocument.addEventListener("visibilitychange", this.hides)
      this.ownerDocument.defaultView?.addEventListener("pagehide", this.leaves)
    }
    // What was about to leave leaves, whoever closes the mode: the person had touched Stop and send.
    private end() {
      if (this.beat === undefined) return
      clearInterval(this.beat)
      this.beat = undefined
      this.ownerDocument.removeEventListener("visibilitychange", this.hides)
      this.ownerDocument.defaultView?.removeEventListener("pagehide", this.leaves)
      this.leaves()
    }
    // A hidden page may not run, so nothing waits in it (G5).
    private hides = () => { if (this.ownerDocument.visibilityState === "hidden") this.leaves() }
    private leaves = () => {
      if (this.now.at !== "leaving") return
      this.now = nextState(this.now, { type: "leave" })
      this.draw()
      this.fire("send", { what: "recording" })
    }

    private press(name: PlaceName) {
      const act = this.places[name].act as OnTheGoAct | ""
      switch (act) {
        case "": return
        case "record": case "go-on":
          this.on({ type: "begin" })
          return this.fire("record", { goOn: act === "go-on" })
        case "stop":
          return this.on({ type: "stop" }, () => this.fire("hold", { leaving: true }))
        case "hold":
          return this.on({ type: "hold" }, () => this.fire("hold", { leaving: false }))
        case "words": case "as-is": return this.fire("send", { what: act })
        default: return this.fire("hear", { act })
      }
    }

    private draw() {
      if (!this.shadowRoot) return
      const { parts, about } = this, head = headWords(about), strip = stripFor(this.now, about), places = placesFor(this.now, about)
      const put = (part: HTMLElement, text: string) => { if (part.textContent !== text) part.textContent = text }
      this.setAttribute("aria-label", head.mode)
      this.setAttribute("at", this.now.at)
      put(parts.title, this.getAttribute("name") || "")
      put(parts.at, this.getAttribute("place") || "")
      put(parts.whole.querySelector("span")!, head.whole)
      const shows = `${strip.tone} ${strip.sign} ${strip.time === undefined}`
      if (shows !== this.stripShows) {
        this.stripShows = shows
        parts.strip.className = `strip ${strip.tone}${strip.time === undefined ? " short" : ""}`
        parts.stripSign.innerHTML = SIGNS[strip.sign]
      }
      put(parts.stripTitle, strip.title)
      put(parts.stripLine, strip.line)
      parts.stripLine.hidden = !strip.line
      parts.stripTime.hidden = strip.time === undefined
      put(parts.stripTime, strip.time === undefined ? "" : `${Math.floor(strip.time / 60)}:${String(Math.floor(strip.time) % 60).padStart(2, "0")}`)
      put(parts.status, strip.status)
      for (const name of NAMES) this.drawPlace(this.places[name], places[name])
      if (this.hasAttribute("open")) this.fit()
    }
    /** Read again at each drawing, and changed only when the words, the window or the device's letters changed. */
    private fit() {
      const { strip, stripTitle, stripTime, stripLine } = this.parts
      const inStrip = () => strip.scrollHeight <= strip.clientHeight, inLine = () => stripTitle.scrollWidth <= stripTitle.clientWidth
      const again = (part: HTMLElement, words: string, holds: () => boolean) => {
        const key = `${words} ${part.clientWidth} ${part.clientHeight} ${getComputedStyle(this.ownerDocument.documentElement).fontSize}`
        if (this.fitted.get(part) === key && holds()) return false
        this.fitted.set(part, key)
        return true
      }
      // The time counts by its length, so the title keeps one size while the seconds go by.
      if (again(strip, `${stripTitle.textContent!.replace(/\d/g, "0")} ${stripTime.textContent!.length} ${stripLine.textContent}`, () => inStrip() && inLine())) {
        fitPart(strip, "--fit", inStrip)
        fitPart(strip, "--wide", inLine)
      }
      for (const { button, words, small, shows } of Object.values(this.places)) {
        const inside = (part: HTMLElement) => part.scrollWidth <= part.clientWidth && part.offsetWidth <= button.clientWidth - 20
        const holds = () => button.scrollHeight <= button.clientHeight && inside(words) && inside(small)
        if (!again(button, shows, holds)) continue
        button.classList.remove("beside")
        const over = fitPart(button, "--fit", holds)
        // Where the letters would be small under a sign, they are larger beside it.
        if (over > .9) continue
        button.classList.add("beside")
        if (fitPart(button, "--fit", holds) > over) continue
        button.classList.remove("beside")
        fitPart(button, "--fit", holds)
      }
    }
    private drawPlace(drawn: Drawn, place: OnTheGoPlace) {
      const { button } = drawn, act = place.act ?? ""
      // A place that now does something else takes no touch for a second, and shows it (G4).
      if (drawn.shows && drawn.act !== act) drawn.touch.changed()
      drawn.act = act
      drawn.gone.style.width = `${(place.done ?? 0) * 100}%`
      const shows = [act, place.sign, place.words, place.small, place.tone].join("|")
      if (drawn.shows === shows) return
      drawn.shows = shows
      for (const tone of ["mint", "live", "live-line", "gold"]) button.classList.toggle(tone, place.tone === tone)
      button.setAttribute("aria-disabled", String(!act))
      if (drawn.sign.dataset.sign !== place.sign) { drawn.sign.dataset.sign = place.sign; drawn.sign.innerHTML = SIGNS[place.sign] }
      drawn.words.textContent = place.words
      drawn.small.textContent = place.small ?? ""
      drawn.small.hidden = !place.small
      button.classList.toggle("alone", !place.small)
    }
  }

  customElements.define(tag, CompanionOnTheGo)
}

defineCompanionOnTheGo()
