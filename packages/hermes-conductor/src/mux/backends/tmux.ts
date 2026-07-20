import type {
  MuxBackend,
  MuxCommandRunner,
  MuxLaunchSpec,
  MuxPane,
  MuxSession
} from "./types";

function paneCommand(eventLogDir: string, paneId: string): string {
  const path = `${eventLogDir}/${paneId}.jsonl`;
  const quotedPath = `'${path.replaceAll("'", "'\\''")}'`;
  return `tail -F ${quotedPath} 2>/dev/null | jq -r '.message // .'`;
}

export class TmuxBackend implements MuxBackend {
  readonly descriptor = {
    name: "tmux",
    // One-shot CLI argv, not tmux control mode (-CC) — nothing here speaks the
    // control-mode protocol, and pane "events" are tail -F pipes, not tmux
    // notifications (EP152 capability matrix, lanes/tmux-compatibility.md).
    transport: "cli",
    capabilities: {
      createSessions: true,
      persistentSessions: true,
      structuredInventory: true,
      agentStatus: false,
      eventSubscription: false
    }
  } as const;

  async launch(spec: MuxLaunchSpec, run: MuxCommandRunner): Promise<MuxSession> {
    const panes: MuxPane[] = [];
    for (let index = 0; index < spec.layout.panes.length; index++) {
      const pane = spec.layout.panes[index]!;
      const createArgs = index === 0
        ? ["new-session", "-d", "-P", "-F", "#{pane_id}", "-s", spec.layout.sessionName, "-n", pane.label]
        : ["new-window", "-d", "-P", "-F", "#{pane_id}", "-t", spec.layout.sessionName, "-n", pane.label];
      const created = await run("tmux", createArgs);
      const providerPaneId = created.stdout.trim();
      if (!providerPaneId) throw new Error(`tmux did not return a pane id for ${pane.paneId}`);
      await run("tmux", ["send-keys", "-t", providerPaneId, paneCommand(spec.eventLogDir, pane.paneId), "Enter"]);
      panes.push({
        provider: "tmux",
        providerPaneId,
        conductorPaneId: pane.paneId,
        agentId: pane.filter.agentId
      });
    }
    return { provider: "tmux", providerSessionId: spec.layout.sessionName, panes };
  }
}
