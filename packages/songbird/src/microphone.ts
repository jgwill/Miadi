/**
 * The browser's half of recording a take: which container to ask
 * MediaRecorder for, opening the microphone, and saying why it failed.
 * Globals are read only when these are called, so importing this is safe
 * anywhere.
 */

/** iOS Safari records audio/mp4; Chrome on Android audio/webm. Mp4 first, so the take lists as audio everywhere. Null where there is no recorder. */
export function pickRecorderFormat(): { mime: string; ext: string } | null {
  const Recorder = (globalThis as { MediaRecorder?: { isTypeSupported?: (mime: string) => boolean } }).MediaRecorder
  if (typeof Recorder === "undefined") return null
  const candidates = [
    { mime: "audio/mp4", ext: ".m4a" },
    { mime: "audio/mp4;codecs=mp4a.40.2", ext: ".m4a" },
    { mime: "audio/webm;codecs=opus", ext: ".webm" },
    { mime: "audio/webm", ext: ".webm" },
  ]
  if (typeof Recorder.isTypeSupported === "function") {
    for (const candidate of candidates) if (Recorder.isTypeSupported(candidate.mime)) return candidate
  }
  return { mime: "", ext: ".webm" }
}

/** A microphone failure in words a singer can act on. */
export function micErrorMessage(error: { name?: string; message?: string } | null | undefined): string {
  let message = "Microphone access failed.\n\n"
  if (error?.name === "NotAllowedError") message += "Permission denied — tap the lock icon in your address bar and allow microphone."
  else if (error?.name === "NotFoundError") message += "No microphone found on this device."
  else if (error?.name === "NotReadableError") message += "Microphone is in use by another app. Close other apps using the mic and try again."
  else message += `${error?.name ? `${error.name}: ` : ""}${error?.message || "Unknown error"}\nMake sure you are using HTTPS.`
  return message
}

/** The microphone, raw: echo cancellation, noise suppression and gain control asked off, plain audio as the fallback. */
export function openMicrophone(): Promise<MediaStream> {
  const nav = (globalThis as { navigator?: Navigator & { getUserMedia?: unknown; webkitGetUserMedia?: unknown; mozGetUserMedia?: unknown } }).navigator
  if (!nav?.mediaDevices?.getUserMedia) {
    const legacy = (nav?.getUserMedia ?? nav?.webkitGetUserMedia ?? nav?.mozGetUserMedia) as
      | ((constraints: MediaStreamConstraints, resolve: (stream: MediaStream) => void, reject: (error: unknown) => void) => void)
      | undefined
    if (!legacy) return Promise.reject(new Error("This browser does not support microphone access. Try Chrome or Firefox."))
    return new Promise((resolve, reject) => legacy.call(nav, { audio: true }, resolve, reject))
  }
  return nav.mediaDevices
    .getUserMedia({ audio: { echoCancellation: { ideal: false }, noiseSuppression: { ideal: false }, autoGainControl: { ideal: false } } })
    .catch(() => nav.mediaDevices.getUserMedia({ audio: true }))
}
