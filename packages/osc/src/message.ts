/**
 * OSC 1.0 messages, both directions — the wire the Episode 083 movement
 * practice speaks. Encoding is strict; decoding is total: any datagram yields
 * either a message or the fields that could be read plus a named
 * `parse_error`. (Beloved quality carried from the donor capture script: a
 * malformed packet keeps its metadata instead of vanishing.)
 *
 * Type tags supported both directions: `f` float32, `i` int32, `d` float64,
 * `s` padded string — all big-endian, per the OSC 1.0 specification.
 */

export type OscValue = number | string

export interface DecodedMessage {
  /** Null only when the address itself could not be read. */
  address: string | null
  /** The type tag string without its leading comma. */
  types: string
  values: OscValue[]
  /** Present only when decoding stopped early. */
  parse_error?: string
}

/** Bytes of `text`, NUL-terminated and padded to a four-byte boundary. */
function paddedString(text: string): Buffer {
  const raw = Buffer.from(text, "utf8")
  const padded = Buffer.alloc(Math.floor(raw.length / 4) * 4 + 4)
  raw.copy(padded)
  return padded
}

/** The NUL that ends a padded string, and the offset of what follows it. */
function paddedEnd(
  data: Buffer,
  start: number,
): { end: number; next: number } | null {
  const zero = data.indexOf(0, start)
  if (zero < 0) return null
  return { end: zero, next: (Math.floor(zero / 4) + 1) * 4 }
}

function inferTag(value: OscValue): string {
  return typeof value === "string" ? "s" : "f"
}

/**
 * Encode one OSC message. Numbers encode as `f` (the Wekinator dialect)
 * unless an explicit type tag string overrides.
 */
export function encodeMessage(
  address: string,
  values: readonly OscValue[],
  types?: string,
): Buffer {
  if (!address.startsWith("/")) {
    throw new Error(`OSC address must begin with '/': ${address}`)
  }
  if (address.includes("\0")) {
    throw new Error("OSC address must not contain NUL")
  }
  const tags = types ?? values.map(inferTag).join("")
  if (tags.length !== values.length) {
    throw new Error(
      `type tag string '${tags}' names ${tags.length} arguments for ${values.length} values`,
    )
  }
  const parts: Buffer[] = [paddedString(address), paddedString("," + tags)]
  for (let i = 0; i < values.length; i++) {
    const tag = tags[i]
    const value = values[i]
    if (tag === "f" || tag === "i" || tag === "d") {
      const num = Number(value)
      // A NaN/Infinity written to the wire becomes JSON null in a score —
      // a line the family's own replay cannot read. Refuse at the source.
      if (!Number.isFinite(num)) {
        throw new Error(`argument ${i} is not a finite number: ${String(value)}`)
      }
      if (tag === "f") {
        const buf = Buffer.alloc(4)
        buf.writeFloatBE(num)
        parts.push(buf)
      } else if (tag === "i") {
        const buf = Buffer.alloc(4)
        buf.writeInt32BE(Math.trunc(num))
        parts.push(buf)
      } else {
        const buf = Buffer.alloc(8)
        buf.writeDoubleBE(num)
        parts.push(buf)
      }
    } else if (tag === "s") {
      const text = String(value)
      // A NUL inside a string truncates the packet at decode — silent loss.
      if (text.includes("\0")) {
        throw new Error(`argument ${i} string contains NUL`)
      }
      parts.push(paddedString(text))
    } else {
      throw new Error(`unsupported OSC type tag '${tag}'`)
    }
  }
  return Buffer.concat(parts)
}

/**
 * Decode one datagram, totally: whatever could be read is returned, and an
 * early stop names itself in `parse_error` rather than throwing.
 */
export function decodeMessage(data: Buffer): DecodedMessage {
  try {
    // An OSC bundle, not a message. TouchOSC, Max/MSP udpsend, python-osc and
    // liblo all bundle by default or on request; without this guard the 8-byte
    // time tag reads as an empty type-tag string and the bundle becomes a
    // valid-looking empty message — a completely silent capture (B1, review
    // 2026-08-16). Declared unsupported, loudly, until bundles are decoded.
    if (
      data.length >= 8 &&
      data.subarray(0, 8).toString("latin1") === "#bundle\0"
    ) {
      return {
        address: "#bundle",
        types: "",
        values: [],
        parse_error: "bundle_unsupported",
      }
    }
    const addressEnd = paddedEnd(data, 0)
    if (addressEnd === null) {
      return {
        address: null,
        types: "",
        values: [],
        parse_error: "no_null_after_address",
      }
    }
    const address = data.subarray(0, addressEnd.end).toString("utf8")
    if (!address.startsWith("/")) {
      // encodeMessage refuses exactly this; foreign traffic must not decode
      // into legitimate-looking silence.
      return {
        address,
        types: "",
        values: [],
        parse_error: "address_not_absolute",
      }
    }
    const typesEnd = paddedEnd(data, addressEnd.next)
    if (typesEnd === null) {
      return {
        address,
        types: "",
        values: [],
        parse_error: "no_null_after_typetag",
      }
    }
    let types = data.subarray(addressEnd.next, typesEnd.end).toString("utf8")
    if (!types.startsWith(",")) {
      // OSC 1.0 requires the comma; without it, arbitrary bytes decode into
      // legitimate-looking zeros.
      return {
        address,
        types: "",
        values: [],
        parse_error: "missing_typetag_comma",
      }
    }
    types = types.slice(1)

    const values: OscValue[] = []
    let offset = typesEnd.next
    for (const tag of types) {
      if (tag === "f") {
        if (offset + 4 > data.length) {
          return { address, types, values, parse_error: "truncated_float" }
        }
        values.push(data.readFloatBE(offset))
        offset += 4
      } else if (tag === "i") {
        if (offset + 4 > data.length) {
          return { address, types, values, parse_error: "truncated_int" }
        }
        values.push(data.readInt32BE(offset))
        offset += 4
      } else if (tag === "d") {
        if (offset + 8 > data.length) {
          return { address, types, values, parse_error: "truncated_double" }
        }
        values.push(data.readDoubleBE(offset))
        offset += 8
      } else if (tag === "s") {
        const stringEnd = paddedEnd(data, offset)
        if (stringEnd === null) {
          return { address, types, values, parse_error: "truncated_string" }
        }
        values.push(data.subarray(offset, stringEnd.end).toString("utf8"))
        offset = stringEnd.next
      } else {
        return {
          address,
          types,
          values,
          parse_error: `unsupported_typetag:${tag}`,
        }
      }
    }
    return { address, types, values }
  } catch (error) {
    return {
      address: null,
      types: "",
      values: [],
      parse_error: String(error),
    }
  }
}
