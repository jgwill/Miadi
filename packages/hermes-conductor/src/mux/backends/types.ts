import type { MultiplexerLayout } from "../../types";

export type MuxBackendName = "tmux" | "herdr";

export interface MuxCapabilityMatrix {
  createSessions: boolean;
  persistentSessions: boolean;
  structuredInventory: boolean;
  agentStatus: boolean;
  eventSubscription: boolean;
}

export interface MuxBackendDescriptor {
  name: MuxBackendName;
  transport: "cli" | "control-mode" | "socket";
  capabilities: MuxCapabilityMatrix;
}

export interface MuxLaunchSpec {
  layout: MultiplexerLayout;
  eventLogDir: string;
  cwd?: string;
}

export interface MuxPane {
  provider: MuxBackendName;
  providerPaneId: string;
  conductorPaneId: string;
  agentId?: string;
}

export interface MuxSession {
  provider: MuxBackendName;
  providerSessionId: string;
  panes: MuxPane[];
}

export interface MuxCommandResult {
  stdout: string;
  stderr: string;
}

export type MuxCommandRunner = (
  executable: string,
  args: readonly string[]
) => Promise<MuxCommandResult>;

export interface MuxBackend {
  readonly descriptor: MuxBackendDescriptor;
  launch(spec: MuxLaunchSpec, run: MuxCommandRunner): Promise<MuxSession>;
}
