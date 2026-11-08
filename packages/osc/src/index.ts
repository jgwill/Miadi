/**
 * Open Sound Control over UDP for the Miadi stack — the wire of the Episode
 * 083 movement practice, extracted from a one-off capture script into the one
 * implementation.
 *
 * Specification of record: `rispecs/movement-conductor/osc-wire.spec.md` in miadisabelle/gmtermux.
 *
 * @packageDocumentation
 */

export { encodeMessage, decodeMessage } from "./message.js"
export type { DecodedMessage, OscValue } from "./message.js"
export { OscSender } from "./sender.js"
export type { OscSenderOptions } from "./sender.js"
export { OscListener } from "./listener.js"
export type { OscListenerOptions, ReceivedPacket } from "./listener.js"
