"use strict"

/**
 * mkchapter — open a chapter in an episode that exists (jgwill/Miadi#1347).
 *
 * The birth itself is @miadi/inquiry-weave's openEpisodeChapter, as an episode's
 * directory is its scaffoldEpisode: this file is the command. It writes the
 * chapter's text and its record in episode.yaml, and prints the address and the
 * path-limited commit. It mints no episode number and writes nothing on the wheel.
 */

const path = require("node:path")
const os = require("node:os")
const { execFileSync } = require("node:child_process")
const { loadInquiryWeave } = require("./mkepisode.js")

const USAGE = `Usage: mkchapter --episode <ref> -t <title> --answers <text> [flags]
       mkchapter --episode <ref> --existing <chapter-NN|stem> [flags]

A chapter is a part of the goal its episode already states. When the work has a
goal of its own it is an episode: mkepisode --nearest shows the rule.

Flags:
  -e, --episode <ref>      required: a number, epNNN or the folder's name
  -t, --title <text>       required for a new chapter
  -a, --answers <text>     required for a new chapter: what it answers in the
                           episode's goal
      --opened-from <ref>  what opened it: a take, a screenwalk, a mission, an issue
      --relates-to <ref>   repeatable: what else it relates to
      --relation <text>    how, in words, for the --opened-from or --relates-to before it
      --opened-by <who>    who opens it: a name or a session's address (default: this
                           tmux session's address, when there is one)
      --slug <text>        the file name's slug, when the title makes a long one
      --existing <chapter> record a chapter whose files are already there; its files
                           are left as they are
      --chronicle-root <dir>  explicit root (default: $MIADI_CHRONICLE_ROOT)
      --dry-run            say what would be written, write nothing
  -h, --help

A new chapter is one file, chapter-<NN>-<slug>-script.md, and a record under
chapters: in episode.yaml. NN is one past the episode's highest chapter.
`

class MkchapterUsageError extends Error {}

const TEXT_FLAGS = new Map([
  ["-e", "episode"], ["--episode", "episode"],
  ["-t", "title"], ["--title", "title"],
  ["-a", "answers"], ["--answers", "answers"],
  ["--opened-by", "openedBy"],
  ["--slug", "slug"],
  ["--existing", "existing"],
  ["--chronicle-root", "chronicleRoot"],
])

function parseArgs(argv) {
  const parsed = { relatesTo: [] }
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (token === "-h" || token === "--help") {
      parsed.help = true
      continue
    }
    if (token === "--dry-run") {
      parsed.dryRun = true
      continue
    }
    const known = TEXT_FLAGS.has(token) || token === "--opened-from" || token === "--relates-to" || token === "--relation"
    if (!known) throw new MkchapterUsageError(`unknown argument '${token}'`)
    const value = argv[index + 1]
    if (value === undefined || value.trim() === "") throw new MkchapterUsageError(`flag ${token} requires a value`)
    index += 1
    if (token === "--opened-from") parsed.relatesTo.unshift((parsed.last = { ref: value.trim(), relation: "opened from" }))
    else if (token === "--relates-to") parsed.relatesTo.push((parsed.last = { ref: value.trim() }))
    else if (token === "--relation") {
      if (!parsed.last) throw new MkchapterUsageError("--relation follows an --opened-from or a --relates-to")
      parsed.last.relation = value.trim()
    } else parsed[TEXT_FLAGS.get(token)] = value.trim()
  }
  if (parsed.help) return parsed
  if (!parsed.episode) throw new MkchapterUsageError("--episode is required")
  if (!parsed.existing && !parsed.title) throw new MkchapterUsageError("-t/--title is required for a new chapter")
  if (!parsed.existing && !parsed.answers) throw new MkchapterUsageError("-a/--answers is required: what the chapter answers in the episode's goal")
  if (parsed.existing && parsed.slug) throw new MkchapterUsageError("--slug names a new chapter's file; an existing one keeps its name")
  return parsed
}

/** `miadi-tmux://<account>@<host>:<session>` of the session running this, or undefined outside tmux. */
function tmuxAddress(env) {
  if (!env.TMUX) return undefined
  try {
    const args = ["display-message", "-p", ...(env.TMUX_PANE ? ["-t", env.TMUX_PANE] : []), "#{session_name}"]
    const session = execFileSync("tmux", args, { encoding: "utf8", timeout: 2000, env }).trim()
    return session ? `miadi-tmux://${os.userInfo().username}@${os.hostname().split(".")[0]}:${session}` : undefined
  } catch {
    return undefined
  }
}

async function runMkchapter(argv, options = {}) {
  const stdout = options.stdout ?? process.stdout
  const stderr = options.stderr ?? process.stderr
  const env = options.env ?? process.env
  const load = options.loadInquiryWeave ?? loadInquiryWeave
  try {
    if (argv.length === 0) {
      stdout.write(USAGE)
      return 2
    }
    const parsed = parseArgs(argv)
    if (parsed.help) {
      stdout.write(USAGE)
      return 0
    }
    const weave = await load()
    if (typeof weave.openEpisodeChapter !== "function") {
      throw new Error("the loaded @miadi/inquiry-weave has no openEpisodeChapter — 0.22.0 or later is required")
    }
    const { chronicleRoot } = weave.resolveEnv({ chronicleRoot: parsed.chronicleRoot }, env)
    const episode = await weave.resolveEpisode(chronicleRoot, parsed.episode)
    const opened = await weave.openEpisodeChapter({
      episodeDir: episode.dir,
      title: parsed.title,
      answers: parsed.answers,
      // Recording an older chapter: whoever runs this did not open it.
      openedBy: parsed.openedBy ?? (parsed.existing ? undefined : tmuxAddress(env)),
      relatesTo: parsed.relatesTo,
      slug: parsed.slug,
      existing: parsed.existing,
      now: options.now?.(),
      dryRun: parsed.dryRun,
    })
    const files = [...opened.files, "episode.yaml"]
    const done = opened.created ? (parsed.dryRun ? "would open" : "opened") : parsed.dryRun ? "would record" : "recorded"
    const paths = files.map((file) => `'${path.join(episode.path, file)}'`).join(" ")
    stdout.write(
      [
        `${done}: chapter ${opened.number} of episode ${episode.number ?? episode.name}, ${opened.entry.title}`,
        `  address: ${opened.address}`,
        ...(opened.script ? [`  text: ${path.join(episode.dir, opened.script)}`] : []),
        `  record: ${path.join(episode.dir, "episode.yaml")} (chapters: ${opened.entry.id})`,
        ...(parsed.dryRun
          ? []
          : [`  land it from ${chronicleRoot}:`, `    git add ${paths} && git commit -m "ep${episode.number ?? ""} chapter ${opened.number}: ${opened.entry.title.replace(/["$`\\]/g, "")}" -- ${paths}`]),
        "",
      ].join("\n"),
    )
    return 0
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    stderr.write(`mkchapter: ${message}\n${error instanceof MkchapterUsageError ? USAGE : ""}`)
    return error instanceof MkchapterUsageError ? 2 : 1
  }
}

module.exports = { runMkchapter, parseArgs, MkchapterUsageError }
