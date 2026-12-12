import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { hostname, userInfo } from "node:os";
import { promisify } from "node:util";

const exec = promisify(execFile);
const DRAFT_SESSION_ID = "MIADI_DRAFT_SESSION_ID";
const PACKAGED_TIDE = "/usr/bin/tide";

export interface ParkedTideDraft {
  uri: string;
  id: string;
  state: string;
  version: number;
  pane: string;
  target_session: string | null;
  session_id: string | null;
  text: string;
}

type TideDraftRow = Omit<ParkedTideDraft, "uri">;

function readRow(line: string): TideDraftRow | null {
  try {
    const row: Partial<TideDraftRow> | null = JSON.parse(line);
    if (row && typeof row.id === "string" && typeof row.state === "string" &&
        typeof row.pane === "string" && typeof row.version === "number" && typeof row.text === "string") {
      return {
        id: row.id,
        state: row.state,
        version: row.version,
        pane: row.pane,
        target_session: typeof row.target_session === "string" ? row.target_session : null,
        session_id: typeof row.session_id === "string" ? row.session_id : null,
        text: row.text,
      };
    }
  } catch {
    // Ignore non-JSON lines. They may contain text from other drafts.
  }
  return null;
}

async function reservedSessionId(session: string): Promise<string | null> {
  try {
    const { stdout } = await exec("tmux", ["show-environment", "-t", `=${session}`, DRAFT_SESSION_ID], { timeout: 3000 });
    const match = /^MIADI_DRAFT_SESSION_ID=([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(stdout.trim());
    return match?.[1] ?? null;
  } catch {
    // A saved draft may still be present while tmux is down or before restore.
    return null;
  }
}

/** Read the saved draft version in the account that owns the addressed tmux session. */
export async function readTmuxDraft(uri: string): Promise<ParkedTideDraft> {
  const { canonicalTmuxRef, parseTmuxUri, tmuxHostMatches } = await import("@miadi/inquiry-weave/references");
  const address = parseTmuxUri(uri);
  if (!address) throw new Error("expected a miadi-tmux URI such as miadi-tmux://account@host/session");
  if (address.account !== userInfo().username || !tmuxHostMatches(address.host, hostname())) {
    throw new Error(`read this draft on ${address.host} as Unix account ${address.account}`);
  }

  const sessionId = await reservedSessionId(address.session);
  const tide = process.env.TIDE_BIN?.trim() || (existsSync(PACKAGED_TIDE) ? PACKAGED_TIDE : "tide");
  let stdout: string;
  try {
    ({ stdout } = await exec(tide, ["drafts", "list", "--json", "--text"], {
      timeout: 15_000,
      maxBuffer: 16 * 1024 * 1024,
    }));
  } catch {
    throw new Error("could not read the local Tide draft list; check that tide drafts list --json --text is available");
  }

  const matches: TideDraftRow[] = [];
  for (const line of stdout.split("\n")) {
    const row = readRow(line);
    if (!row) continue;
    // The reserved ID survives a rename. With no live ID, a saved pane address is exact.
    const matchesAddress = sessionId ? row.session_id === sessionId : row.pane.startsWith(`${address.session}:`);
    if (matchesAddress) matches.push(row);
  }
  if (!matches.length) throw new Error(`Tide has no open draft for ${canonicalTmuxRef(address)}`);
  if (matches.length > 1) throw new Error(`Tide has multiple open drafts for ${canonicalTmuxRef(address)}`);
  return { uri: canonicalTmuxRef(address), ...matches[0] };
}
