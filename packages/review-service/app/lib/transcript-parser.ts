export type SpeakerNames = Record<string, { name: string; by: string; at: string }>
export type TranscriptTurn = { at: string | null; label: string | null; speaker: string | null; text: string }
export function parseTranscript(text: string, speakers: SpeakerNames = {}) {
  const turns: TranscriptTurn[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const stamp = line.match(/^\[(\d+:\d{2}(?::\d{2})?)\]\s*/)
    const rest = stamp ? line.slice(stamp[0].length) : line
    const labelled = rest.match(/^([^:\r\n]{1,39}):(?:\s+|$)/)
    if (stamp || labelled) {
      const label = labelled?.[1].trim() ?? null
      turns.push({ at: stamp?.[1] ?? null, label, speaker: label && Object.hasOwn(speakers, label) ? speakers[label].name : null, text: labelled ? rest.slice(labelled[0].length) : rest })
    } else if (turns.length) turns[turns.length - 1].text += `\n${line}`
    else turns.push({ at: null, label: null, speaker: null, text: line })
  }
  return turns
}
export function transcriptLabels(text: string) {
  return [...new Set(parseTranscript(text).flatMap((turn) => turn.label ? [turn.label] : []))]
}
