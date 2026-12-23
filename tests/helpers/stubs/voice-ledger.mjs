// Stub for "@miadi/voice" in suites that ask who may read or hear a voice: the ledger answers
// globalThis.__testVoiceMessages and every key in it has audio. Nothing is spoken or stored.
export function getLedger() {
  return { async read() { return { messages: [...(globalThis.__testVoiceMessages ?? [])] } } }
}

export function getAudioStore() {
  return {
    async fetch(key) {
      const held = (globalThis.__testVoiceMessages ?? []).some((message) => message.audio_file === key)
      return held ? { kind: "bytes", bytes: Buffer.from("audio"), contentType: "audio/mpeg" } : null
    },
  }
}

export function assertSafeKey(key) {
  if (!key || key.includes("..") || key.includes("/")) throw new Error("unsafe key")
}
