declare module "music-tempo" {
  /** Simon Dixon's beat tracking over mono samples; `tempo` is in beats per minute. */
  export default class MusicTempo {
    constructor(audioData: Float32Array | number[], params?: Record<string, number>)
    tempo: number
    beats: number[]
  }
}
