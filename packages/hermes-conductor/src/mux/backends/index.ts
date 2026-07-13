import { HerdrBackend } from "./herdr";
import { TmuxBackend } from "./tmux";
import type { MuxBackend, MuxBackendName } from "./types";

export function createMuxBackend(name: MuxBackendName): MuxBackend {
  return name === "herdr" ? new HerdrBackend() : new TmuxBackend();
}

export { HerdrBackend } from "./herdr";
export { TmuxBackend } from "./tmux";
export type {
  MuxBackend,
  MuxBackendDescriptor,
  MuxBackendName,
  MuxCapabilityMatrix,
  MuxCommandResult,
  MuxCommandRunner,
  MuxLaunchSpec,
  MuxPane,
  MuxSession
} from "./types";
