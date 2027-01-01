/**
 * A keyboard plugged in by cable, through the browser's Web MIDI.
 *
 * It asks the browser only when told to: a page that opens must not raise a question nobody called for. Every input is
 * listened to, since a computer lists ports that are no keyboard beside the one that is.
 */
import { readMidiMessage, type PlayedEvent } from '@miadi/orpheus-core/played-take'

/**
 * - `absent`: this browser gives a page no MIDI
 * - `asleep`: it can, and nobody asked it yet
 * - `asking`: the browser is asking the person
 * - `refused`: the person, the browser or its settings said no
 * - `failed`: it was allowed, and this machine did not open its MIDI ports to the browser
 * - `ready`: the page hears what is plugged in, now or later
 */
export type CableState = 'absent' | 'asleep' | 'asking' | 'refused' | 'failed' | 'ready'

export interface Cable {
  readonly state: CableState
  /** The keyboards plugged in, by the names they give. */
  readonly names: string[]
  /** Ask the browser. Settles when it has answered. */
  connect(): Promise<void>
  /** Connect when the person has already said yes, and ask nothing otherwise. */
  connectIfAllowed(): Promise<void>
  /** Stop listening. The notes held are let go. `connect` listens again. */
  close(): void
}

type Access = Pick<MIDIAccess, 'inputs' | 'onstatechange'>
export interface CableHost {
  requestMIDIAccess?: (options?: MIDIOptions) => Promise<Access>
  permissions?: { query(what: { name: PermissionName }): Promise<{ state: PermissionState }> }
}

/** Ports that carry other programs' notes and are no keyboard. They are heard and not named. */
const NO_KEYBOARD = /^midi through\b/i

export function createCable(host: CableHost, heard: (event: PlayedEvent, at: number) => void, changed: () => void): Cable {
  let state: CableState = typeof host.requestMIDIAccess === 'function' ? 'asleep' : 'absent'
  let access: Access | null = null, asked: Promise<void> | null = null, wanted = false
  /** What each input holds down, so a cable pulled out leaves no note sounding. */
  const holds = new Map<MIDIInput, { notes: Set<number>; pedal: boolean }>()

  const letGo = (input: MIDIInput) => {
    const held = holds.get(input)
    input.onmidimessage = null
    holds.delete(input)
    for (const note of held?.notes ?? []) heard({ type: 'noteOff', note }, performance.now())
    if (held?.pedal) heard({ type: 'pedal', value: 0 }, performance.now())
  }
  const inputs = () => [...(access?.inputs.values() ?? [])].filter((input) => input.state !== 'disconnected')

  function listen() {
    const here = inputs()
    for (const input of [...holds.keys()]) if (!here.includes(input)) letGo(input)
    for (const input of here) {
      if (holds.has(input)) continue
      const held = { notes: new Set<number>(), pedal: false }
      holds.set(input, held)
      input.onmidimessage = (message: MIDIMessageEvent) => {
        const event = message.data && readMidiMessage(message.data)
        if (!event) return
        if (event.type === 'noteOn') held.notes.add(event.note)
        else if (event.type === 'noteOff') held.notes.delete(event.note)
        else held.pedal = event.value >= 64
        heard(event, message.timeStamp || performance.now())
      }
    }
  }

  const cable: Cable = {
    get state() { return state },
    get names() { return wanted ? inputs().map((input) => input.name || 'A MIDI keyboard').filter((name) => !NO_KEYBOARD.test(name)) : [] },
    connect() {
      wanted = true
      if (state === 'absent') return Promise.resolve()
      if (access) { listen(); changed(); return Promise.resolve() }
      return (asked ??= (async () => {
        state = 'asking'
        changed()
        try {
          access = await host.requestMIDIAccess!({ sysex: false })
          state = 'ready'
          access.onstatechange = () => { if (wanted) listen(); changed() }
          if (wanted) listen()
        } catch (error) {
          state = ['NotAllowedError', 'SecurityError'].includes((error as Error)?.name) ? 'refused' : 'failed'
        } finally {
          asked = null
          changed()
        }
      })())
    },
    async connectIfAllowed() {
      if (state === 'absent') return
      if (access) return cable.connect()
      // A browser that does not know this permission throws: the person then has the button.
      const allowed = await host.permissions?.query({ name: 'midi' as PermissionName }).then((answer) => answer.state === 'granted', () => false)
      if (allowed) await cable.connect()
    },
    close() {
      wanted = false
      for (const input of [...holds.keys()]) letGo(input)
    },
  }
  return cable
}
