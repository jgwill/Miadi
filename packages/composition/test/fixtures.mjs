import { mkdtemp, mkdir, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

export async function makeRoots() {
  const base = await mkdtemp(join(tmpdir(), "miadi-composition-"))
  const compositionsRoot = join(base, "compositions-nyro")
  const chronicleRoot = join(base, "miadi-chronicle")
  await mkdir(compositionsRoot, { recursive: true })
  await mkdir(chronicleRoot, { recursive: true })
  return { base, compositionsRoot, chronicleRoot }
}

/** Write a composition folder. Pass `manifest: null` for a virtual composition. */
export async function makeComposition(compositionsRoot, slug, manifest) {
  const dir = join(compositionsRoot, slug)
  await mkdir(dir, { recursive: true })
  if (manifest !== null) {
    await writeFile(join(dir, "composition.json"), JSON.stringify(manifest, null, 2), "utf8")
  }
  return dir
}

/** A manifest shaped like the ones the current pixel-recorder editor writes. */
export function editorManifest(slug, overrides = {}) {
  return {
    title: slug,
    slug,
    created: "2026-07-19T17:18:33.207Z",
    updated: "2026-07-19T17:19:00.269Z",
    chords: [],
    sections: [],
    rhythm: "",
    bpm: null,
    bpmDetected: false,
    key: "",
    capo: "",
    notes: "",
    clips: [
      { filename: "260719124124.m4a", label: "", addedAt: "2026-07-19T17:18:40.000Z" },
    ],
    texts: [
      {
        filename: "transcription_20260719171900_FR.txt",
        lang: "fr",
        label: "FrenchTranscript",
        source: "260719124124.m4a",
        content: "Une prise de parole.",
        addedAt: "2026-07-19T17:19:00.000Z",
      },
    ],
    images: [],
    ...overrides,
  }
}
