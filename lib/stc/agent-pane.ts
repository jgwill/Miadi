/**
 * Which panes of a tmux session hold the agent a steer is addressed to.
 *
 * tmux's `pane_current_command` names the leader of the pane's foreground
 * process group. An agent started through a shell function or a wrapper script
 * runs one level below it: on 2026-10-12 the stcbot seat's `claude` was the
 * child of a nested `bash`, tmux answered "bash", and every webhook steer was
 * refused as "no pane running claude" while the agent sat in the pane. A pane
 * holds the agent when its current command is the agent's, or when a process of
 * that name descends from the pane's own process.
 *
 * Pure functions over the text tmux and ps print, so the rule is testable
 * without either (tests/stc-agent-pane.test.mjs).
 */

export interface PaneRow {
  id: string;
  active: boolean;
  pid: number;
  command: string;
}

/** The format `parsePaneListing` reads. The command goes last: it is the only
 *  field that may contain a space. */
export const PANE_FORMAT = '#{pane_id} #{pane_active} #{pane_pid} #{pane_current_command}';

export function parsePaneListing(stdout: string): PaneRow[] {
  const rows: PaneRow[] = [];
  for (const line of stdout.split('\n')) {
    const m = line.trim().match(/^(\S+)\s+([01])\s+(\d+)\s+(.+)$/);
    if (m) rows.push({ id: m[1], active: m[2] === '1', pid: Number(m[3]), command: m[4].trim() });
  }
  return rows;
}

/** Children by parent pid, from `ps -e -o pid=,ppid=,comm=`. A comm may hold
 *  spaces ("npm exec inquir"), so everything after the two numbers is the name. */
export function parseProcessTable(stdout: string): Map<number, Array<{ pid: number; comm: string }>> {
  const children = new Map<number, Array<{ pid: number; comm: string }>>();
  for (const line of stdout.split('\n')) {
    const m = line.trim().match(/^(\d+)\s+(\d+)\s+(.+)$/);
    if (!m) continue;
    const ppid = Number(m[2]);
    const list = children.get(ppid) ?? [];
    list.push({ pid: Number(m[1]), comm: m[3].trim() });
    children.set(ppid, list);
  }
  return children;
}

/** Linux truncates a comm to 15 characters. */
function sameCommand(comm: string, command: string): boolean {
  return comm === command || comm === command.slice(0, 15);
}

export function descendsTo(
  rootPid: number,
  command: string,
  children: Map<number, Array<{ pid: number; comm: string }>>,
): boolean {
  const queue = [rootPid];
  const seen = new Set<number>();
  while (queue.length) {
    const pid = queue.shift()!;
    if (seen.has(pid)) continue;
    seen.add(pid);
    for (const child of children.get(pid) ?? []) {
      if (sameCommand(child.comm, command)) return true;
      queue.push(child.pid);
    }
  }
  return false;
}

/** The panes holding `command`: those whose current command it is, and, only
 *  when none is, those with it among their descendants. `processTable` is read
 *  lazily, so the common case costs no `ps`. */
export async function panesHolding(
  panes: PaneRow[],
  command: string,
  processTable: () => Promise<string>,
): Promise<PaneRow[]> {
  const direct = panes.filter((p) => sameCommand(p.command, command));
  if (direct.length || !panes.length) return direct;
  const children = parseProcessTable(await processTable());
  return panes.filter((p) => descendsTo(p.pid, command, children));
}

/** An active pane wins over an inactive one; otherwise the first listed. */
export function pickPane(matches: PaneRow[]): string | null {
  if (!matches.length) return null;
  return (matches.find((p) => p.active) ?? matches[0]).id;
}
