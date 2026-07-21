import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname } from "node:path";

import type { ConductorState } from "./types";

export interface BoardStateStore {
  load(): ConductorState | undefined;
  save(state: Readonly<ConductorState>): void;
}

export function parseConductorState(value: string | unknown): ConductorState {
  const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
  if (
    typeof parsed !== "object"
    || parsed === null
    || (parsed as Partial<ConductorState>).version !== 1
    || typeof (parsed as Partial<ConductorState>).boardId !== "string"
    || typeof (parsed as Partial<ConductorState>).runId !== "string"
    || !Array.isArray((parsed as Partial<ConductorState>).tasks)
    || typeof (parsed as Partial<ConductorState>).assignments !== "object"
    || typeof (parsed as Partial<ConductorState>).fileLocks !== "object"
    || typeof (parsed as Partial<ConductorState>).humanSteering !== "object"
  ) {
    throw new Error("Invalid conductor state snapshot");
  }
  return structuredClone(parsed as ConductorState);
}

export class FileBoardStateStore implements BoardStateStore {
  constructor(readonly path: string) {}

  load(): ConductorState | undefined {
    if (!existsSync(this.path)) return undefined;
    return parseConductorState(readFileSync(this.path, "utf8"));
  }

  save(state: Readonly<ConductorState>): void {
    mkdirSync(dirname(this.path), { recursive: true });
    const temporaryPath = `${this.path}.${process.pid}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporaryPath, JSON.stringify(state, null, 2), {
        encoding: "utf8",
        mode: 0o600
      });
      renameSync(temporaryPath, this.path);
    } finally {
      rmSync(temporaryPath, { force: true });
    }
  }
}
