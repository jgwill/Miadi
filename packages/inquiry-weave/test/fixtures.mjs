import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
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

export async function makeArtefact(inquiryRoot, name, { files = {}, hch = {} } = {}) {
  const dir = join(inquiryRoot, name)
  await mkdir(dir, { recursive: true })
  for (const [rel, content] of Object.entries(files)) {
    const filePath = join(dir, rel)
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(filePath, content)
  }
  if (Object.keys(hch).length > 0) {
    await mkdir(join(dir, ".hch"), { recursive: true })
    for (const [rel, content] of Object.entries(hch)) {
      await writeFile(join(dir, ".hch", rel), content)
    }
  }
  return dir
}

export async function makeEpisode(chronicleRoot, name, { episodeYaml } = {}) {
  const dir = join(chronicleRoot, name)
  await mkdir(dir, { recursive: true })
  if (episodeYaml) await writeFile(join(dir, "episode.yaml"), episodeYaml)
  return dir
}

/** A bash lib mimicking fn_github_issue.sh's issue_add for tests (no network). */
export async function makeFakeIssueLib(base, { issueNumber = 77 } = {}) {
  const lib = join(base, "fake_fn_github_issue.sh")
  await writeFile(
    lib,
    [
      "issue_add() {",
      '  local title="$1" body="$2" repo="$3"',
      "  mkdir -p .hch",
      `  {`,
      `    echo "issue_id=${issueNumber}"`,
      '    echo "issue_title=\\"$title\\""',
      `    echo "issue_url=https://github.com/$repo/issues/${issueNumber}"`,
      `  } > .hch/issue_${issueNumber}.env`,
      `  echo "* $repo#${issueNumber}"`,
      `  echo "issue #${issueNumber}"`,
      "}",
      "",
    ].join("\n"),
  )
  return lib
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

export const EP126_ENV = [
  "issue_id=245",
  'issue_title="/a/src/IAIP/prototypes/artefacts/ep126-mila-ai-event"',
  "issue_url=https://github.com/miadisabelle/Etuaptmumk-RSM/issues/245",
  "",
].join("\n")
