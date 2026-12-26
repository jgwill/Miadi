/** The pitches a Standard MIDI File starts, track after track. Enough of a reader to count notes. */
export function noteOns(bytes) {
  const pitches = []
  let p = 14
  while (p < bytes.length) {
    const end = p + 8 + ((bytes[p + 4] << 24) | (bytes[p + 5] << 16) | (bytes[p + 6] << 8) | bytes[p + 7])
    p += 8
    let status = 0
    const varlen = () => {
      let v = 0
      for (;;) {
        const b = bytes[p++]
        v = v * 128 + (b & 0x7f)
        if (!(b & 0x80)) return v
      }
    }
    while (p < end) {
      varlen()
      if (bytes[p] & 0x80) status = bytes[p++]
      if (status === 0xff) {
        p += 1
        const length = varlen()
        p += length
        continue
      }
      const kind = status & 0xf0
      if (kind === 0x90 && bytes[p + 1] > 0) pitches.push(bytes[p])
      p += kind === 0xc0 || kind === 0xd0 ? 1 : 2
    }
    p = end
  }
  return pitches
}
