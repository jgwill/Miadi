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
    if (tag === "f") {
      const buf = Buffer.alloc(4)
      buf.writeFloatBE(Number(value))
      parts.push(buf)
    } else if (tag === "i") {
      const buf = Buffer.alloc(4)
      buf.writeInt32BE(Math.trunc(Number(value)))
      parts.push(buf)
    } else if (tag === "d") {
      const buf = Buffer.alloc(8)
      buf.writeDoubleBE(Number(value))
      parts.push(buf)
    } else if (tag === "s") {
      parts.push(paddedString(String(value)))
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
    if (types.startsWith(",")) types = types.slice(1)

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
