import { paneTailCommand } from "../../mux";
import type {
  MuxBackend,
  MuxCommandRunner,
  MuxLaunchSpec,
  MuxPane,
  MuxSession
} from "./types";

interface CreatedTmuxSession {
  sessionId: string;
  sessionName: string;
  paneId: string;
}

function parseCreatedSession(stdout: string): CreatedTmuxSession {
  const [sessionId, sessionName, paneId] = stdout.trim().split("\t");
  if (!sessionId || !sessionName || !paneId) {
    throw new Error("tmux did not return session id, session name, and pane id");
  }
  return { sessionId, sessionName, paneId };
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
      structuredInventory: false,
      agentStatus: false,
      eventSubscription: false
    }
  } as const;

  async launch(spec: MuxLaunchSpec, run: MuxCommandRunner): Promise<MuxSession> {
    const first = spec.layout.panes[0];
    if (!first) throw new Error("Cannot launch an empty multiplexer layout");

    let createdSession: CreatedTmuxSession | undefined;
    let cleanupTarget: string | undefined;
    try {
      const firstArgs = [
        "new-session", "-d", "-P", "-F", "#{session_id}\t#{session_name}\t#{pane_id}",
        "-s", spec.layout.sessionName, "-n", first.label
      ];
      if (spec.cwd) firstArgs.push("-c", spec.cwd);
      const createdOutput = (await run("tmux", firstArgs)).stdout;
      cleanupTarget = createdOutput.trim().split("\t")[0] || spec.layout.sessionName;
      createdSession = parseCreatedSession(createdOutput);
      const panes: MuxPane[] = [];

      await run("tmux", ["send-keys", "-t", createdSession.paneId, paneTailCommand(spec.eventLogDir, first), "Enter"]);
      panes.push({
        provider: "tmux",
        providerPaneId: createdSession.paneId,
        conductorPaneId: first.paneId,
        agentId: first.filter.agentId
      });

      for (const pane of spec.layout.panes.slice(1)) {
        const createArgs = [
          "new-window", "-d", "-P", "-F", "#{pane_id}",
          "-t", createdSession.sessionId, "-n", pane.label
        ];
        if (spec.cwd) createArgs.push("-c", spec.cwd);
        const created = await run("tmux", createArgs);
        const providerPaneId = created.stdout.trim();
        if (!providerPaneId) throw new Error(`tmux did not return a pane id for ${pane.paneId}`);
        await run("tmux", ["send-keys", "-t", providerPaneId, paneTailCommand(spec.eventLogDir, pane), "Enter"]);
        panes.push({
          provider: "tmux",
          providerPaneId,
          conductorPaneId: pane.paneId,
          agentId: pane.filter.agentId
        });
      }

      return { provider: "tmux", providerSessionId: createdSession.sessionId, panes };
    } catch (error) {
      if (cleanupTarget) {
        try {
          await run("tmux", ["kill-session", "-t", cleanupTarget]);
        } catch {
          // Preserve the launch failure; cleanup is best effort.
        }
      }
      throw error;
    }
  }
}
