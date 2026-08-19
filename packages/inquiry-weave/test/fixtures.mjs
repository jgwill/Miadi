import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

export async function makeRoots() {
  const base = await mkdtemp(join(tmpdir(), "inquiry-weave-test-"))
  const inquiryRoot = join(base, "inquiry-root")
  const chronicleRoot = join(base, "chronicle")
  await mkdir(inquiryRoot, { recursive: true })
  await mkdir(chronicleRoot, { recursive: true })
  return {
    base,
    inquiryRoot,
    chronicleRoot,
    cleanup: () => rm(base, { recursive: true, force: true }),
  }
}

export async function makeArtefact(inquiryRoot, name, { files = {} } = {}) {
  const dir = join(inquiryRoot, name)
  await mkdir(dir, { recursive: true })
  for (const [rel, content] of Object.entries(files)) {
    const filePath = join(dir, rel)
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(filePath, content)
  }
  return dir
}

export async function makeEpisode(chronicleRoot, name, { episodeYaml } = {}) {
  const dir = join(chronicleRoot, name)
  await mkdir(dir, { recursive: true })
  if (episodeYaml) await writeFile(join(dir, "episode.yaml"), episodeYaml)
  return dir
}

/** A fake `gh issue create` executable for tests (no network). */
export async function makeFakeGh(base, { issueNumber = 77 } = {}) {
  const bin = join(base, "fake-gh")
  await writeFile(
    bin,
    [
      "#!/bin/sh",
      "repo=",
      "while [ $# -gt 0 ]; do",
      '  if [ "$1" = "--repo" ]; then repo="$2"; shift 2; else shift; fi',
      "done",
      `echo "https://github.com/$repo/issues/${issueNumber}"`,
      "",
    ].join("\n"),
  )
  await chmod(bin, 0o755)
  return bin
}

export function captureStream() {
  let text = ""
  return {
    write(chunk) {
      text += chunk
      return true
    },
    get text() {
      return text
    },
  }
}
