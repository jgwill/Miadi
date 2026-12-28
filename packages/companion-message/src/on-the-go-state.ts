/**
 * The On-the-go mode of a companion's page, without its drawing: the states, what each of the three places holds, what
 * the strip shows and what is said aloud, in English and in French. Plain functions and plain values, so they are read
 * and tested without a browser. `./on-the-go` draws them.
 *
 * The page tells what it knows (`OnTheGoPage`) at each change, and `nextState` reads it. The mode adds only what the page
 * does not have: the seconds before a recording leaves, how long a state is shown, and what was said already.
 */

/** Every measure of the mode. `placeMm`, `waitSeconds` and `sayInPause` are where the trial starts: the element's attributes change them. */
export const ON_THE_GO = Object.freeze({
  /** A large place, in both directions, and what is between two of them. */
  placeMm: 20,
  betweenMm: 3,
  /** What a millimetre is on an iPhone: 1170 pixels in 64.6 mm, three of them to one of the page's. */
  pxPerMm: 1170 / 3 / 64.6,
  /** From the touch on Stop until the recording leaves. */
  waitSeconds: 5,
  /** The page speaks while a recording is held, with the microphone still open. A phone that ends the recording for it needs false. */
  sayInPause: true,
  /** A place that has just changed takes no touch. */
  settleMs: 1000,
  /** A pause is said again. */
  remindSeconds: 30,
  /** How far "Back" goes in an answer. */
  backSeconds: 10,
  /** How long "Sent" is shown before what comes next. */
  sentSeconds: 3,
  /** How long the mode shows that the recorder is about to begin, when the page does not say so. */
  beginSeconds: 2,
})

export type Lang = "en" | "fr"
export const langOf = (tag: unknown): Lang => (/^fr\b/i.test(String(tag ?? "")) ? "fr" : "en")

/** What the page knows. It keeps the recorder, the recordings on their way and the companion's voice. */
export interface OnTheGoPage {
  /** `loading`: the page is not ready. `closed`: nobody can record here. `sending`: the recorder is not free yet. */
  recorder: "loading" | "closed" | "idle" | "starting" | "recording" | "paused" | "sending"
  /** What is recorded, in seconds. */
  seconds: number
  /** Why the page held the recorder itself: no sound since the start, a muted track, or a recorder that stopped by itself. */
  mic: "" | "silent" | "muted" | "stopped"
  /** The host receives what is recorded. */
  network: boolean
  /** The last thing sent: its id, and where it is. `fragile`: this phone could not keep a copy. `refused`: the host will not take it. */
  rec: string
  way: "" | "sending" | "sent" | "kept" | "fragile" | "refused"
  /** What waits for an answer: nothing was recorded, the microphone was refused, or the recording holds no sound. */
  nothing: "" | "empty" | "refused" | "silent"
  /** The microphone was muted, so perhaps a call took it. */
  taken: boolean
  /** Typed words wait, and how many pictures. `asIs`: the companion hears sound, and may be sent a recording without any. */
  words: boolean
  pictures: number
  asIs: boolean
  /** Answers not heard yet, whether there is one to hear at all, and what came with them. */
  unheard: number
  last: boolean
  brings: "" | "drawing" | "film" | "more"
  /** An answer is awaited, and whether the companion is writing it. */
  answering: "" | "answering" | "waiting"
  /** The companion's voice, in seconds. `total` is 0 while it is not known. */
  voice: null | { playing: boolean; at: number; total: number }
}

export const EMPTY_PAGE: Readonly<OnTheGoPage> = Object.freeze({
  recorder: "loading", seconds: 0, mic: "", network: true, rec: "", way: "", nothing: "", taken: false, words: false, pictures: 0, asIs: false,
  unheard: 0, last: false, brings: "", answering: "", voice: null,
})

export type OnTheGoAt =
  | "opening" | "closed" | "rest" | "starting" | "recording" | "paused" | "leaving" | "sending" | "kept" | "sent" | "arrived" | "playing" | "held" | "nosound"

export interface OnTheGoState {
  at: OnTheGoAt
  page: OnTheGoPage
  /** The seconds left before the recording leaves, and how many there were. */
  left: number
  wait: number
  /** How long this state has been shown, in seconds. */
  shown: number
  /** How many times a pause was said again. */
  reminded: number
  /** The recording whose arrival was shown. */
  arrivedRec: string
  /** What was said of a recording that did not leave, or that holds nothing: it is not said twice. */
  told: string
  /** The first Stop of this visit was explained. */
  explained: boolean
}

export type OnTheGoEvent =
  | { type: "page"; page: OnTheGoPage }
  /** The person touched Record, or Go on: the recorder is about to begin. */
  | { type: "begin" }
  /** They touched Stop and send. */
  | { type: "stop"; wait?: number }
  /** They touched Pause while the recording was about to leave. */
  | { type: "hold" }
  /** The recording leaves now: the page is hidden, or the person left the mode. */
  | { type: "leave" }
  | { type: "tick"; seconds: number }

export function firstState(page: OnTheGoPage = EMPTY_PAGE): OnTheGoState {
  return nextState({ at: "opening", page: EMPTY_PAGE, left: 0, wait: ON_THE_GO.waitSeconds, shown: 0, reminded: 0, arrivedRec: "", told: "", explained: false }, { type: "page", page })
}

const DONE = 1e-6

/** What the state is once this happened. What does not concern it leaves it as it is. */
export function nextState(before: OnTheGoState, event: OnTheGoEvent): OnTheGoState {
  // What had arrived before the mode opened is not news.
  const state = before.at === "opening" && event.type === "page" && event.page.way === "sent" ? { ...before, arrivedRec: event.page.rec } : before
  const to = (at: OnTheGoAt, more: Partial<OnTheGoState> = {}): OnTheGoState => ({ ...state, ...(at === state.at ? {} : { shown: 0, reminded: 0 }), at, ...more })
  switch (event.type) {
    case "page": {
      const at = readsAs(event.page, state)
      return to(at, {
        page: event.page,
        ...(at === "sent" ? { arrivedRec: event.page.rec } : {}),
        // What was said of a recording that holds nothing is over once another begins, or the question is answered.
        told: at === "nosound" ? sayOf(event.page) : at === "kept" ? `${event.page.rec} ${event.page.way}` : at === "recording" || (!event.page.nothing && (event.page.way === "sent" || !event.page.way)) ? "" : state.told,
      })
    }
    case "begin":
      return ["recording", "starting", "opening", "closed"].includes(state.at) ? state : to("starting")
    case "stop": {
      const wait = event.wait ?? state.wait
      return state.at === "recording" || state.at === "paused" ? to("leaving", { left: wait, wait, explained: true }) : state
    }
    case "hold":
      return state.at === "leaving" ? to("paused") : state
    case "leave":
      return state.at === "leaving" ? to("sending", { left: 0 }) : state
    case "tick": {
      const shown = state.shown + event.seconds
      if (state.at === "leaving") {
        const left = state.left - event.seconds
        return left > DONE ? { ...state, left, shown } : to("sending", { left: 0 })
      }
      if (state.at === "paused") return { ...state, shown, reminded: Math.floor((shown + DONE) / ON_THE_GO.remindSeconds) }
      const later = { ...state, shown }
      // "Sent" and "about to begin" end by themselves, and what the page last said is read again.
      return state.at === "sent" || state.at === "starting" ? nextState(later, { type: "page", page: state.page }) : later
    }
  }
}

function readsAs(page: OnTheGoPage, was: OnTheGoState): OnTheGoAt {
  // Between a touch on Record or Go on and the recorder, a note is heard: the page still says what it said before.
  const begins = was.at === "starting" && was.page.recorder === page.recorder && was.shown < ON_THE_GO.beginSeconds
  switch (page.recorder) {
    case "loading": return "opening"
    case "closed": return "closed"
    case "starting": return "starting"
    case "recording": return "recording"
    case "sending": return "sending"
    case "paused": return was.at === "leaving" || begins ? was.at : "paused"
  }
  if (begins) return "starting"
  if (page.voice) return page.voice.playing ? "playing" : "held"
  if (page.nothing) return "nosound"
  if (page.way === "sending") return "sending"
  if (page.way === "sent" && (page.rec !== was.arrivedRec || (was.at === "sent" && was.shown < ON_THE_GO.sentSeconds))) return "sent"
  if (page.way === "kept" || page.way === "fragile" || page.way === "refused") {
    // A recording the host refuses stays: an answer that came since is told, once this was shown.
    if (!(page.unheard && page.way === "refused" && was.told === `${page.rec} ${page.way}` && was.shown >= ON_THE_GO.sentSeconds)) return "kept"
  }
  return page.unheard ? "arrived" : "rest"
}
const sayOf = (page: OnTheGoPage) => [page.nothing, page.words, page.words && page.pictures > 0, page.asIs].join(" ")

// ---------- the words ----------

export type OnTheGoSign = "mic" | "stop" | "hold" | "play" | "send" | "back" | "start" | "nomic" | "here" | "dot" | "phone" | "voice"
export type OnTheGoTone = "" | "mint" | "live" | "live-line" | "gold" | "trouble"
/** What a touch on a place asks for. */
export type OnTheGoAct = "record" | "stop" | "go-on" | "hold" | "words" | "as-is" | "hear" | "hold-voice" | "go-on-voice" | "back" | "again"
export interface OnTheGoPlace {
  /** Without it the place keeps its spot and does nothing. */
  act?: OnTheGoAct
  sign: OnTheGoSign
  words: string
  /** One line more, at most. */
  small?: string
  tone?: OnTheGoTone
  /** From 0 to 1: how much of the wait has gone. */
  done?: number
}
export interface OnTheGoStrip {
  title: string
  line: string
  sign: OnTheGoSign
  tone: OnTheGoTone
  /** In seconds. */
  time?: number
  /** The same for a screen reader, without what changes each second. */
  status: string
}
export interface OnTheGoAbout { lang?: Lang; name?: string }

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`

const WORDS = {
  en: {
    mode: "On the go", whole: "Whole page", nobody: "your companion",
    record: "Record", stop: "Stop and send", goOnRecording: "Go on recording", sending: "Sending", again: "Record again",
    pause: "Pause", goOn: "Go on", mine: "Send my words", asIs: "Send it as it is",
    hear: (name: string) => `Hear ${name}`, back: `Back ${ON_THE_GO.backSeconds}\u00a0s`, start: "From the start",
    fresh: (count: number) => `${count} new`, waits: (count: number) => (count > 1 ? `${count} wait` : "1 waits"),
    opening: ["One moment", "The conversation opens."], closed: ["Not here", "The whole page says why."], starting: ["One moment", "The microphone opens."],
    ready: "Ready", speak: (name: string) => `You speak with ${name}.`,
    recording: "Recording", offline: "No network. Kept on this phone.",
    paused: ["Paused", "Nothing is recorded now."], muted: ["Mic is taken", "Perhaps a call took it. What you said is kept."],
    silent: ["No sound", "No voice reaches this phone. The recording is kept."], stopped: ["It stopped", "The recorder stopped. What you said is kept."],
    leaving: (left: number) => `Sending in ${left}`, still: "You can still go on.",
    kept: ["Kept on this phone", "No network. It leaves by itself."], fragile: ["Not sent yet", "No network. Keep this page open."], refused: ["Not sent", "It is kept. The whole page says why."],
    sent: "Sent", whole_: "It arrived whole.", answering: (name: string) => `${name} is answering.`, waiting: (name: string) => `It waits for ${name}.`,
    answered: (name: string) => `${name} answered`, speaks: (name: string) => `${name} speaks`, held: "Voice paused", long: (time: string) => `${time} long.`,
    brings: { drawing: "A drawing waits in the whole page.", film: "A film waits in the whole page.", more: "More waits in the whole page." },
    nosound: "No sound", nomic: "No microphone", taken: "Mic is taken", nothing: "Nothing was recorded.", refusedMic: "This phone did not give it.", call: "Perhaps a call took it.", quiet: "The recording is kept.",
    alone: (pictures: number) => (pictures ? `Your words and ${pictures} picture${pictures > 1 ? "s" : ""} wait. Send them alone?` : "Your words wait. Send them alone?"),
  },
  fr: {
    mode: "En chemin", whole: "Page entière", nobody: "votre compagnon",
    record: "Enregistrer", stop: "Arrêter et envoyer", goOnRecording: "Continuer à parler", sending: "Envoi", again: "Recommencer",
    pause: "Pause", goOn: "Continuer", mine: "Envoyer mes mots", asIs: "Envoyer tel quel",
    hear: (name: string) => `Écouter ${name}`, back: `Reculer ${ON_THE_GO.backSeconds}\u00a0s`, start: "Depuis le début",
    fresh: (count: number) => (count > 1 ? `${count} nouveaux` : "1 nouveau"), waits: (count: number) => (count > 1 ? `${count} attendent` : "1 attend"),
    opening: ["Un instant", "La conversation s'ouvre."], closed: ["Pas ici", "La page entière dit pourquoi."], starting: ["Un instant", "Le micro s'ouvre."],
    ready: "Prêt", speak: (name: string) => `Vous parlez avec ${name}.`,
    recording: "J'enregistre", offline: "Pas de réseau. Gardé sur ce téléphone.",
    paused: ["En pause", "Rien n'est enregistré."], muted: ["Micro occupé", "Peut-être un appel. Ce que vous avez dit est gardé."],
    silent: ["Aucun son", "Aucune voix n'arrive. L'enregistrement est gardé."], stopped: ["Arrêté", "Le micro s'est arrêté. Ce que vous avez dit est gardé."],
    leaving: (left: number) => `Envoi dans ${left}`, still: "Vous pouvez encore continuer.",
    kept: ["Gardé ici", "Pas de réseau. Il partira tout seul."], fragile: ["Pas encore envoyé", "Pas de réseau. Gardez cette page ouverte."], refused: ["Pas envoyé", "Il est gardé. La page entière dit pourquoi."],
    sent: "Envoyé", whole_: "Tout est arrivé.", answering: (name: string) => `${name} répond.`, waiting: (name: string) => `Il attend ${name}.`,
    answered: (name: string) => `${name} a répondu`, speaks: (name: string) => `${name} parle`, held: "Voix en pause", long: (time: string) => `${time} en tout.`,
    brings: { drawing: "Un dessin attend dans la page entière.", film: "Un film attend dans la page entière.", more: "Le reste attend dans la page entière." },
    nosound: "Aucun son", nomic: "Pas de micro", taken: "Micro occupé", nothing: "Rien n'est enregistré.", refusedMic: "Ce téléphone ne l'a pas donné.", call: "Peut-être un appel.", quiet: "L'enregistrement est gardé.",
    alone: (pictures: number) => (pictures ? `Vos mots et ${pictures} image${pictures > 1 ? "s" : ""} attendent. Les envoyer seuls\u00a0?` : "Vos mots attendent. Les envoyer seuls\u00a0?"),
  },
}
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const wordsFor = ({ lang = "en", name = "" }: OnTheGoAbout) => { const words = WORDS[lang] ?? WORDS.en; return { words, name: name || words.nobody } }

/** The mode's own name and its way out. */
export const headWords = (about: OnTheGoAbout = {}) => { const { words } = wordsFor(about); return { mode: words.mode, whole: words.whole } }

/** What each of the three places holds in a state, and nothing about where it stands (G1). */
export function placesFor(state: OnTheGoState, about: OnTheGoAbout = {}): { big: OnTheGoPlace; left: OnTheGoPlace; right: OnTheGoPlace } {
  const { words, name } = wordsFor(about), { at, page } = state
  const record: OnTheGoPlace = { act: "record", sign: "mic", words: words.record, tone: "mint" }
  const pause: OnTheGoPlace = { sign: "hold", words: words.pause }
  const waits = page.unheard ? { small: words.waits(page.unheard) } : {}
  const hear: OnTheGoPlace = { sign: "play", words: words.hear(name), ...waits }
  const free: OnTheGoPlace = page.unheard ? { act: "hear", sign: "play", words: words.hear(name), small: words.fresh(page.unheard), tone: "gold" } : page.last ? { ...hear, act: "hear" } : hear
  switch (at) {
    case "opening": case "closed": case "starting":
      return { big: { sign: "mic", words: words.record }, left: pause, right: hear }
    case "recording":
      return { big: { act: "stop", sign: "stop", words: words.stop, tone: "live" }, left: { ...pause, act: "hold" }, right: hear }
    case "paused":
      return page.mic === "stopped"
        ? { big: { act: "stop", sign: "stop", words: words.stop, tone: "live" }, left: { sign: "mic", words: words.goOn }, right: hear }
        : { big: { act: "stop", sign: "stop", words: words.stop, tone: "live-line" }, left: { act: "go-on", sign: "mic", words: words.goOn, tone: "mint" }, right: hear }
    case "leaving":
      return { big: { act: "go-on", sign: "mic", words: words.goOnRecording, tone: "gold", done: state.wait ? Math.min(1, Math.max(0, 1 - state.left / state.wait)) : 1 }, left: { ...pause, act: "hold" }, right: hear }
    case "sending":
      // The recorder is free again as soon as the host has the whole recording, or does not answer.
      return page.recorder === "idle" ? { big: record, left: pause, right: free } : { big: { sign: "send", words: words.sending }, left: pause, right: hear }
    case "playing":
      return { big: record, left: { ...pause, act: "hold-voice" }, right: { act: "back", sign: "back", words: words.back } }
    case "held":
      return { big: record, left: { act: "go-on-voice", sign: "play", words: words.goOn }, right: { act: "again", sign: "start", words: words.start } }
    case "nosound":
      return {
        big: { ...record, words: words.again },
        left: page.words ? { act: "words", sign: "send", words: words.mine } : page.asIs ? { act: "as-is", sign: "send", words: words.asIs } : pause,
        right: free,
      }
    default:
      return { big: record, left: pause, right: free }
  }
}

/** What happens now, in one to four words, and one line at most. */
export function stripFor(state: OnTheGoState, about: OnTheGoAbout = {}): OnTheGoStrip {
  const { words, name } = wordsFor(about), { at, page } = state
  const strip = (title: string, line: string, sign: OnTheGoSign, tone: OnTheGoTone = "", time?: number, status = title): OnTheGoStrip =>
    ({ title, line, sign, tone, ...(time === undefined ? {} : { time }), status: [status, line].filter(Boolean).join(". ").replace(/\.\. /g, ". ") })
  const said = ([title, line]: string[], sign: OnTheGoSign, tone: OnTheGoTone = "", time?: number) => strip(title!, line!, sign, tone, time)
  const brings = page.brings ? words.brings[page.brings] : ""
  switch (at) {
    case "opening": return said(words.opening, "mic")
    case "closed": return said(words.closed, "nomic", "trouble")
    case "starting": return said(words.starting, "mic")
    case "recording": return strip(words.recording, page.network ? "" : words.offline, "dot", "live", page.seconds)
    case "paused": return page.mic ? said(words[page.mic], "nomic", "trouble", page.seconds) : said(words.paused, "hold", "gold", page.seconds)
    case "leaving": return strip(words.leaving(Math.max(1, Math.ceil(state.left))), words.still, "send", "gold", page.seconds, words.sending)
    case "sending": return strip(words.sending, "", "send", "mint", page.recorder === "idle" ? undefined : page.seconds)
    case "kept": return said(words[page.way === "refused" ? "refused" : page.way === "fragile" ? "fragile" : "kept"], "phone", "trouble")
    case "sent": return strip(words.sent, words.whole_, "here", "mint")
    case "arrived": return strip(capital(words.answered(name)), brings, "voice", "mint")
    case "playing": case "held": {
      const { at: now, total } = page.voice ?? { at: 0, total: 0 }
      const line = [total > 0 ? words.long(clock(total)) : "", brings].filter(Boolean).join(" ")
      return at === "playing" ? strip(capital(words.speaks(name)), line, "voice", "mint", now) : strip(words.held, line, "hold", "mint", now)
    }
    case "nosound": {
      const title = page.nothing === "refused" ? words.nomic : page.taken && page.nothing === "empty" ? words.taken : words.nosound
      const line = page.words ? words.alone(page.pictures) : page.nothing === "silent" ? words.quiet : page.nothing === "refused" ? `${words.refusedMic} ${words.call}` : words.nothing
      return strip(title, line, "nomic", "trouble")
    }
    case "rest":
      return page.answering ? strip(words.sent, capital(page.answering === "answering" ? words.answering(name) : words.waiting(name)), "here", "mint") : strip(words.ready, brings || words.speak(name), "mic")
  }
}

// ---------- what is said aloud ----------

/** The sentences of the page's own voice, which is no companion's (G8). `{name}` is the companion's. */
export const SENTENCES = Object.freeze({
  en: Object.freeze({
    "opening": "On the go. The big button records for {name}.",
    "on": "On the go.",
    "paused": "Paused.",
    "still-paused": "Still paused.",
    "still-no-sound": "The microphone gives no sound.",
    "sending": "Sending.",
    "sending-first": "Sending. Press the big button to go on instead.",
    "sent": "Sent.",
    "no-network": "No network. Your recording is safe on this phone. It leaves by itself.",
    "keep-open": "No network. Keep this page open, and your recording leaves by itself.",
    "not-taken": "Your recording did not leave. It is safe on this phone, and the whole page says why.",
    "answered": "{name} answered.",
    "answered-drawing": "{name} answered, with a drawing.",
    "answered-film": "{name} answered, with a film.",
    "answered-more": "{name} answered, and more waits in the whole page.",
    "no-sound": "No sound reaches the microphone. What you said is kept. Press the left button to go on.",
    "stopped": "The recorder stopped. What you said is kept. Press the big button to send it.",
    "words-wait": "I hear no sound. Your words wait. Send them alone, with the left button?",
    "words-and-pictures-wait": "I hear no sound. Your words and pictures wait. Send them alone, with the left button?",
    "silent": "I hear no sound. The recording is kept. Press the big button to record again.",
    "silent-as-is": "I hear no sound. Press the big button to record again, or the left button to send it as it is.",
    "nothing": "Nothing was recorded. Press the big button to record again.",
    "no-microphone": "The microphone did not open. Perhaps a call took it. Press the big button to try again.",
  }),
  fr: Object.freeze({
    "opening": "En chemin. Le grand bouton enregistre pour {name}.",
    "on": "En chemin.",
    "paused": "En pause.",
    "still-paused": "Toujours en pause.",
    "still-no-sound": "Le micro ne donne aucun son.",
    "sending": "J'envoie.",
    "sending-first": "J'envoie. Touchez le grand bouton pour continuer à parler.",
    "sent": "C'est envoyé.",
    "no-network": "Pas de réseau. Votre enregistrement est en sécurité sur ce téléphone. Il partira tout seul.",
    "keep-open": "Pas de réseau. Gardez cette page ouverte, et votre enregistrement partira tout seul.",
    "not-taken": "Votre enregistrement n'est pas parti. Il est en sécurité sur ce téléphone, et la page entière dit pourquoi.",
    "answered": "{name} a répondu.",
    "answered-drawing": "{name} a répondu, avec un dessin.",
    "answered-film": "{name} a répondu, avec un film.",
    "answered-more": "{name} a répondu, et le reste attend dans la page entière.",
    "no-sound": "Aucun son n'arrive au micro. Ce que vous avez dit est gardé. Touchez le bouton de gauche pour continuer.",
    "stopped": "Le micro s'est arrêté. Ce que vous avez dit est gardé. Touchez le grand bouton pour l'envoyer.",
    "words-wait": "Je n'entends aucun son. Vos mots attendent. Les envoyer seuls, avec le bouton de gauche ?",
    "words-and-pictures-wait": "Je n'entends aucun son. Vos mots et vos images attendent. Les envoyer seuls, avec le bouton de gauche ?",
    "silent": "Je n'entends aucun son. L'enregistrement est gardé. Touchez le grand bouton pour recommencer.",
    "silent-as-is": "Je n'entends aucun son. Touchez le grand bouton pour recommencer, ou celui de gauche pour l'envoyer tel quel.",
    "nothing": "Rien n'est enregistré. Touchez le grand bouton pour recommencer.",
    "no-microphone": "Le micro ne s'est pas ouvert. Peut-être un appel. Touchez le grand bouton pour essayer encore.",
  }),
})
export type OnTheGoSentence = keyof (typeof SENTENCES)["en"]
/** Two short notes, rising before the recorder begins and falling after it stopped. */
export type OnTheGoSound = OnTheGoSentence | "up" | "down"

/** The companions whose name was recorded. Any other is "your companion". */
export const NAMED: Readonly<Record<string, string>> = Object.freeze({ mia: "Mia", orpheus: "Orpheus" })

/** The file of a sound, under the package's `sounds/`. */
export function soundFile(sound: OnTheGoSound, { lang = "en", companion = "" }: { lang?: Lang; companion?: string } = {}): string {
  if (sound === "up" || sound === "down") return `${sound}.wav`
  const named = SENTENCES[lang][sound].includes("{name}") && Object.hasOwn(NAMED, companion)
  return `${lang}/${sound}${named ? `.${companion}` : ""}.mp3`
}

/** Every sound file and what it says, for the command that makes them. The notes say nothing. */
export function soundFiles(): { file: string; lang: Lang | ""; says: string }[] {
  const spoken = (["en", "fr"] as const).flatMap((lang) => (Object.keys(SENTENCES[lang]) as OnTheGoSentence[]).flatMap((key) => {
    const text = SENTENCES[lang][key]
    const says = (companion: string, name: string) => ({ file: soundFile(key, { lang, companion }), lang, says: capital(text.replace("{name}", name)) })
    return text.includes("{name}") ? [says("", WORDS[lang].nobody), ...Object.entries(NAMED).map(([id, name]) => says(id, name))] : [says("", "")]
  }))
  return [{ file: "up.wav", lang: "", says: "" }, { file: "down.wav", lang: "", says: "" }, ...spoken]
}

/**
 * What is said when one state follows another, in order. Nothing while the recorder runs (G7): the note before a recording
 * is the page's, because the recorder waits for its end. Without `inPause` nothing is said, and no note is heard, while a
 * recording is held: the strip and the places say it alone.
 */
export function saysOn(before: OnTheGoState, after: OnTheGoState, { inPause = ON_THE_GO.sayInPause as boolean }: { inPause?: boolean } = {}): OnTheGoSound[] {
  const { at, page } = after, came = before.at !== at
  if (!inPause && (at === "paused" || at === "leaving")) return []
  switch (at) {
    case "paused": {
      const first: OnTheGoSound[] = page.mic === "stopped" ? ["down", "stopped"] : page.mic ? ["down", "no-sound"] : ["down", "paused"]
      if (came) return before.at === "opening" ? [] : first
      return after.reminded > before.reminded ? [page.mic === "stopped" ? "stopped" : page.mic ? "still-no-sound" : "still-paused"] : []
    }
    case "leaving": return !came ? [] : [...(before.at === "recording" ? ["down" as const] : []), before.explained ? "sending" : "sending-first"]
    case "sent": return came ? ["sent"] : []
    case "kept": return before.told === after.told ? [] : [page.way === "refused" ? "not-taken" : page.way === "fragile" ? "keep-open" : "no-network"]
    case "arrived": return came || page.unheard > before.page.unheard ? [page.brings ? `answered-${page.brings}` : "answered"] : []
    case "nosound":
      if (before.told === after.told) return []
      if (page.words) return [page.pictures ? "words-and-pictures-wait" : "words-wait"]
      return [page.nothing === "silent" ? (page.asIs ? "silent-as-is" : "silent") : page.nothing === "refused" ? "no-microphone" : "nothing"]
    default: return []
  }
}
