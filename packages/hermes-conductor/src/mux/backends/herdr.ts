import { paneTailCommand } from "../../mux";
import type {
  MuxBackend,
  MuxCommandRunner,
  MuxLaunchSpec,
  MuxPane,
  MuxSession
} from "./types";

interface HerdrCreateResult {
  result?: {
    workspace?: { workspace_id?: string };
    tab?: { tab_id?: string };
    root_pane?: { pane_id?: string };
  };
}

function parseCreateResult(stdout: string): HerdrCreateResult {
  try {
    return JSON.parse(stdout) as HerdrCreateResult;
  } catch {
    throw new Error("herdr returned invalid JSON while creating multiplexer topology");
  }
}

/**
 * Run one herdr step, naming only the verb pair on failure. Runner errors from
 * an execFile-backed MuxCommandRunner embed the full command line ("Command
 * failed: herdr pane run w1:p3 tail -F …") — prefer the child's stderr, and
 * never echo the argv (the redaction pattern @miadi/tide live-verified in
 * EP137).
 */
async function runHerdrStep(
  run: MuxCommandRunner,
  args: string[]
): Promise<{ stdout: string; stderr: string }> {
  try {
    return await run("herdr", args);
  } catch (err) {
    const e = err as Partial<{ stderr: unknown; code: unknown }> | null;
    const stderr = typeof e?.stderr === "string" ? e.stderr.trim() : "";
    const raw = err instanceof Error ? err.message : String(err);
    const detail =
      stderr ||
      (raw.startsWith("Command failed:") ? "" : raw.trim()) ||
      (e?.code != null ? `exit code ${String(e.code)}` : "command failed");
    const verb = args.length >= 2 ? `${args[0]} ${args[1]}` : "operation";
    throw new Error(`herdr ${verb} failed: ${detail}`);
  }
}

/** Close a partially built workspace. Best effort — never masks the real error. */
async function closeWorkspaceQuietly(run: MuxCommandRunner, workspaceId: string): Promise<void> {
  try {
    await runHerdrStep(run, ["workspace", "close", workspaceId]);
  } catch {
    // Preserve the original failure; cleanup is best effort.
  }
}

export class HerdrBackend implements MuxBackend {
  readonly descriptor = {
    name: "herdr",
    transport: "cli",
    capabilities: {
      createSessions: true,
      persistentSessions: true,
      structuredInventory: true,
      agentStatus: true,
      eventSubscription: true
    }
  } as const;

  async launch(spec: MuxLaunchSpec, run: MuxCommandRunner): Promise<MuxSession> {
    const first = spec.layout.panes[0];
    if (!first) throw new Error("Cannot launch an empty multiplexer layout");
    const workspaceArgs = ["workspace", "create", "--label", spec.layout.sessionName, "--no-focus"];
    if (spec.cwd) workspaceArgs.push("--cwd", spec.cwd);
    const workspaceResult = parseCreateResult((await runHerdrStep(run, workspaceArgs)).stdout);
    const workspaceId = workspaceResult.result?.workspace?.workspace_id;
    const rootPaneId = workspaceResult.result?.root_pane?.pane_id;
    if (!workspaceId || !rootPaneId) {
      // A workspace without a root pane is still a workspace — do not leak it.
      if (workspaceId) await closeWorkspaceQuietly(run, workspaceId);
      throw new Error("herdr workspace create did not return workspace and root pane ids");
    }

    try {
      const panes: MuxPane[] = [];
      await runHerdrStep(run, ["pane", "rename", rootPaneId, first.label]);
      await runHerdrStep(run, ["pane", "run", rootPaneId, paneTailCommand(spec.eventLogDir, first)]);
      panes.push({
        provider: "herdr",
        providerPaneId: rootPaneId,
        conductorPaneId: first.paneId,
        agentId: first.filter.agentId
      });

      for (const pane of spec.layout.panes.slice(1)) {
        const tabArgs = [
          "tab", "create",
          "--workspace", workspaceId,
          "--label", pane.label,
          "--no-focus"
        ];
        if (spec.cwd) tabArgs.push("--cwd", spec.cwd);
        const tabResult = parseCreateResult((await runHerdrStep(run, tabArgs)).stdout);
        const paneId = tabResult.result?.root_pane?.pane_id;
        if (!paneId) throw new Error(`herdr tab create did not return a pane id for ${pane.paneId}`);
        // `tab create --label` names the TAB; the pane itself stays label-less on
        // live herdr 0.7.4 until an explicit `pane rename` — and without a pane
        // label, @miadi/tide's label→id re-resolution can never reach this pane.
        await runHerdrStep(run, ["pane", "rename", paneId, pane.label]);
        await runHerdrStep(run, ["pane", "run", paneId, paneTailCommand(spec.eventLogDir, pane)]);
        panes.push({
          provider: "herdr",
          providerPaneId: paneId,
          conductorPaneId: pane.paneId,
          agentId: pane.filter.agentId
        });
      }
      return { provider: "herdr", providerSessionId: workspaceId, panes };
    } catch (error) {
      await closeWorkspaceQuietly(run, workspaceId);
      throw error;
    }
  }
}
