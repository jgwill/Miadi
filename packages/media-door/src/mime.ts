const TYPES: Record<string, string> = {
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska",
  mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", flac: "audio/flac", aac: "audio/aac",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
  pdf: "application/pdf", txt: "text/plain", md: "text/markdown", vtt: "text/vtt", srt: "application/x-subrip",
  json: "application/json", html: "text/html", zip: "application/zip",
}

export function mimeOf(name: string): string {
  const ext = name.toLowerCase().split(".").pop() ?? ""
  return TYPES[ext] ?? "application/octet-stream"
}
