// The brief: one <input …> block in a file of the factory queue. The parts of the factory
// that write briefs (the connector's approval door, Miadi's review doors) and the runner that
// delivers them share this one definition (jgwill/Miadi#911).
//
//   <input to="new:connector-261101-9e7e2c1f" status="send" type="connector-run" provider="claude" cwd="/srv/work">
//   the text the session reads
//   </input>

/** Every attribute the runner reads, and what it means. Other attributes are kept and ignored. */
export const BRIEF_ATTRIBUTES = Object.freeze({
  to: 'the tmux session that receives the brief, or "new:<name>" to open a session with that name',
  status: '"send" is delivered at once; "ready" only through a consumer that checks readiness; "draft" and "consult" never',
  type: "what wrote the brief: connector-run, deepdive, review-workflow, …",
  record: "the connector record the brief carries out",
  cwd: "the folder a new session opens in (new:<name> only; default: the runner's defaultCwd)",
  account: "the local account whose session receives the brief, or where new:<name> opens it (default: the runner's own), reached through the host's door",
  provider: "the agent CLI a new session starts: claude, codex, pi, copilot, or a launcher named in the config",
  launcher: "the exact command a new session starts; wins over provider",
  remote_control: '"0" (or false, off, no) starts a new Claude Code session without --remote-control <name>',
  model: "the Claude Code model a new session starts on, passed as --model; a brief naming one for another provider or an existing session is refused",
  model_source: "who chose the model: request, jev, configured_fallback or cli_default; kept in the receipt",
});

export const STATUSES = Object.freeze(["send", "ready", "draft", "consult"]);

/** A session name the runner will create or type: tmux-safe and one shell word. */
export const SESSION_NAME = /^[A-Za-z0-9._-]{1,80}$/;

/** A model name the runner will type: one plain word. */
export const MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

const OFF = /^(0|false|off|no)$/i;
export const isOff = (value) => OFF.test(String(value ?? "").trim());

/** An attribute value: no quote, angle bracket or newline can close the tag or open another. */
export function attr(value) {
  return String(value ?? "").replace(/["<>\r\n]/g, " ");
}

/**
 * Text placed inside the block. A reader finds every <input …> block in a file with its
 * attributes, so text someone else wrote must not open or close a tag: a "<" that starts one
 * becomes "‹". Other "<" (a < b) stay.
 */
export function text(value) {
  return String(value ?? "").replace(/<(?=[/!?]?[A-Za-z])/g, "‹");
}

/**
 * One brief. Attributes keep the order given; empty ones are left out. The body is written as
 * given: pass anything a requester wrote through text() first.
 */
export function formatBrief(attrs, body) {
  const open = Object.entries(attrs)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => {
      if (!/^[\w-]+$/.test(k)) throw new Error(`brief attribute name ${JSON.stringify(k)} is not a word`);
      return `${k}="${attr(v)}"`;
    });
  const lines = Array.isArray(body) ? body : [String(body ?? "")];
  return `<input ${open.join(" ")}>\n${lines.join("\n")}\n</input>\n`;
}

const ATTR = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;

export function parseAttrs(source) {
  const attrs = {};
  for (const m of source.matchAll(ATTR)) attrs[m[1]] = m[2] ?? m[3] ?? m[4];
  return attrs;
}

/** Every <input …> block in a text, with its attributes (quoted or not) and the line it starts on. */
export function parseBlocks(source) {
  const blocks = [];
  for (const m of source.matchAll(/<input\b([^>]*)>([\s\S]*?)<\/input>/g)) {
    blocks.push({ line: source.slice(0, m.index).split("\n").length, attrs: parseAttrs(m[1]), body: m[2] });
  }
  return blocks;
}

/**
 * What the runner needs from a block before it acts: a target it can name safely and values
 * it knows. Returns { ok, errors, target } where target is { kind: "new" | "existing", name }.
 */
export function validateBrief(attrs) {
  const errors = [];
  const to = attrs.to;
  let target = null;
  if (!to) errors.push('no to="…": name a session, or new:<name>');
  else {
    const isNew = to.startsWith("new:");
    const name = isNew ? to.slice(4) : to;
    if (!SESSION_NAME.test(name)) errors.push(`session name ${JSON.stringify(name)} is not 1 to 80 of A-Z a-z 0-9 . _ -`);
    else target = { kind: isNew ? "new" : "existing", name };
  }
  if (attrs.status !== undefined && !STATUSES.includes(attrs.status)) errors.push(`status ${JSON.stringify(attrs.status)} is not one of ${STATUSES.join(", ")}`);
  if (attrs.cwd !== undefined && !attrs.cwd.startsWith("/") && !attrs.cwd.startsWith("~/")) errors.push(`cwd ${JSON.stringify(attrs.cwd)} is not an absolute path or ~/…`);
  if (attrs.model !== undefined && !MODEL_NAME.test(attrs.model)) errors.push(`model ${JSON.stringify(attrs.model)} is not one plain word`);
  if (attrs.account !== undefined && !/^[a-z_][a-z0-9_-]{0,31}$/.test(attrs.account)) errors.push(`account ${JSON.stringify(attrs.account)} is not a local account name`);
  if (attrs.remote_control !== undefined && !/^(0|1|true|false|on|off|yes|no)$/i.test(attrs.remote_control.trim())) {
    errors.push(`remote_control ${JSON.stringify(attrs.remote_control)} is not 0 or 1`);
  }
  return { ok: errors.length === 0, errors, target };
}
