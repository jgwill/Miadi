// Board — the ConductorState machine.
//
// Lightweight event-emitting coordinator. Agents and external callers mutate
// the board through typed actions; the board emits TerminalEventContracts that
// the CLI routes to multiplexer panes or logs.
//
// Design intent:
//   - No heavy framework dependency in v1; pure in-process state + EventEmitter.
//   - Compatible with a future LangGraph StateGraph wrapping (state is a plain
//     object; nodes would call the same Board methods).
//   - All emitted events are TerminalEventContracts so every pane sees the
//     same typed schema regardless of channel.

import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";

import type {
  AgentProfile,
  AgentRole,
  AgentStatus,
  BoardMetrics,
  ConductorState,
  FileLock,
  MultiplexerLayout,
  PlanContract,
  TaskContract,
  TaskStatus,
  TerminalEventContract,
  TerminalEventKind
} from "./types";

// ── Events emitted by Board ──────────────────────────────────────────────────

export interface BoardEventMap {
  /** Emitted for every TerminalEventContract produced. */
  terminal: [event: TerminalEventContract];
}

// ── Board class ──────────────────────────────────────────────────────────────

export class Board extends EventEmitter<BoardEventMap> {
  private state: ConductorState;

  constructor(plan: PlanContract, layout?: MultiplexerLayout) {
    super();
    this.state = {
      boardId: randomUUID(),
      plan,
      tasks: [],
      assignments: {},
      agents: [],
      fileLocks: {},
      boardMetrics: {
        queueDepth: 0,
        activeBuilders: 0,
        totalCompleted: 0,
        totalFailed: 0,
        errorRate: 0,
        avgTaskDurationMs: 0,
        updatedAt: new Date().toISOString()
      },
      terminalEvents: [],
      status: "initializing",
      multiplexerLayout: layout
    };
  }

  // ── Read-only state ──────────────────────────────────────────────────────

  getState(): Readonly<ConductorState> {
    return this.state;
  }

  getTask(taskId: string): TaskContract | undefined {
    return this.state.tasks.find((t) => t.taskId === taskId);
  }

  getAgent(agentId: string): AgentProfile | undefined {
    return this.state.agents.find((a) => a.agentId === agentId);
  }

  // ── Lifecycle ────────────────────────────────────────────────────────────

  start(): void {
    this.state.status = "running";
    this.emit_("board", "board_started", `Board ${this.state.boardId} started. Goal: ${this.state.plan.goal}`, {
      boardId: this.state.boardId,
      planId: this.state.plan.planId
    });
  }

  stop(failed = false): void {
    this.state.status = failed ? "failed" : "done";
    this.emit_("board", "board_stopped", `Board ${this.state.boardId} ${failed ? "failed" : "completed"}.`, {
      boardId: this.state.boardId,
      status: this.state.status
    });
  }

  pause(): void {
    this.state.status = "paused";
  }

  resume(): void {
    this.state.status = "running";
  }

  // ── Plan ─────────────────────────────────────────────────────────────────

  updatePlan(plan: PlanContract): void {
    this.state.plan = { ...plan, revisedAt: new Date().toISOString() };
    this.emit_("board", "plan_updated", `Plan updated: ${plan.goal}`, {
      planId: plan.planId,
      goal: plan.goal
    });
  }

  // ── Task management ──────────────────────────────────────────────────────

  addTasks(tasks: TaskContract[]): void {
    this.state.tasks.push(...tasks);
    this.updateMetrics();
    this.emit_("board", "tasks_planned", `${tasks.length} task(s) added to board.`, {
      taskIds: tasks.map((t) => t.taskId)
    });
  }

  updateTaskStatus(taskId: string, status: TaskStatus, agentId?: string): void {
    const task = this.state.tasks.find((t) => t.taskId === taskId);
    if (!task) return;
    task.status = status;
    task.updatedAt = new Date().toISOString();

    const kindMap: Partial<Record<TaskStatus, TerminalEventKind>> = {
      in_progress: "builder_started_task",
      review_requested: "reviewer_requested_review",
      review_approved: "reviewer_approved",
      review_rejected: "reviewer_rejected",
      done: "builder_completed_task",
      failed: "builder_failed_task"
    };

    const kind = kindMap[status];
    if (kind) {
      const channel = kind.startsWith("reviewer") ? "agent" : "agent";
      this.emit_(channel, kind, `Task ${taskId} → ${status}${agentId ? ` (${agentId})` : ""}`, {
        taskId,
        status,
        agentId
      }, agentId, taskId);
    }
    this.updateMetrics();
  }

  // ── Agent registration ───────────────────────────────────────────────────

  registerAgent(agent: AgentProfile): void {
    const existing = this.state.agents.findIndex((a) => a.agentId === agent.agentId);
    if (existing >= 0) {
      this.state.agents[existing] = agent;
    } else {
      this.state.agents.push(agent);
    }
    this.updateMetrics();
  }

  updateAgentStatus(agentId: string, status: AgentStatus, taskId?: string): void {
    const agent = this.state.agents.find((a) => a.agentId === agentId);
    if (!agent) return;
    agent.status = status;
    agent.currentTaskId = taskId;
    this.updateMetrics();
  }

  // ── Assignment ───────────────────────────────────────────────────────────

  assign(agentId: string, taskId: string): void {
    this.state.assignments[agentId] = taskId;
    const task = this.state.tasks.find((t) => t.taskId === taskId);
    if (task) {
      task.ownerAgentId = agentId;
      task.status = "assigned";
      task.updatedAt = new Date().toISOString();
    }
    this.updateAgentStatus(agentId, "busy", taskId);
    this.updateMetrics();
  }

  unassign(agentId: string): void {
    delete this.state.assignments[agentId];
    this.updateAgentStatus(agentId, "idle");
    this.updateMetrics();
  }

  // ── File locks ───────────────────────────────────────────────────────────

  lockFile(filepath: string, agentId: string, taskId: string, ttlMs = 300_000): FileLock | null {
    const existing = this.state.fileLocks[filepath];
    if (existing) {
      const expired = Date.now() > new Date(existing.lockExpiry).getTime();
      if (!expired) {
        this.emit_("file", "lock_conflict_detected",
          `Lock conflict on ${filepath}: held by ${existing.ownerAgentId}, requested by ${agentId}`,
          { filepath, existingOwner: existing.ownerAgentId, requester: agentId }, agentId);
        return null;
      }
    }
    const lock: FileLock = {
      filepath,
      ownerAgentId: agentId,
      taskId,
      lockedAt: new Date().toISOString(),
      lockExpiry: new Date(Date.now() + ttlMs).toISOString()
    };
    this.state.fileLocks[filepath] = lock;
    this.emit_("file", "file_locked", `${agentId} locked ${filepath}`, {
      filepath, agentId, taskId, lockExpiry: lock.lockExpiry
    }, agentId, taskId, filepath);
    return lock;
  }

  unlockFile(filepath: string, agentId: string): boolean {
    const lock = this.state.fileLocks[filepath];
    if (!lock || lock.ownerAgentId !== agentId) return false;
    delete this.state.fileLocks[filepath];
    this.emit_("file", "file_unlocked", `${agentId} released ${filepath}`, {
      filepath, agentId
    }, agentId, undefined, filepath);
    return true;
  }

  expireFileLocks(): void {
    const now = Date.now();
    for (const [filepath, lock] of Object.entries(this.state.fileLocks)) {
      if (now > new Date(lock.lockExpiry).getTime()) {
        delete this.state.fileLocks[filepath];
        this.emit_("file", "lock_expired",
          `Lock on ${filepath} expired (was held by ${lock.ownerAgentId})`,
          { filepath, agentId: lock.ownerAgentId }, lock.ownerAgentId, lock.taskId, filepath);
      }
    }
  }

  // ── Metrics ──────────────────────────────────────────────────────────────

  private updateMetrics(): void {
    const tasks = this.state.tasks;
    const pending = tasks.filter((t) => t.status === "pending" || t.status === "assigned").length;
    const done = tasks.filter((t) => t.status === "done").length;
    const failed = tasks.filter((t) => t.status === "failed").length;
    const activeBuilders = this.state.agents.filter(
      (a) => a.role === "builder" && a.status === "busy"
    ).length;

    this.state.boardMetrics = {
      queueDepth: pending,
      activeBuilders,
      totalCompleted: done,
      totalFailed: failed,
      errorRate: tasks.length > 0 ? failed / tasks.length : 0,
      avgTaskDurationMs: 0, // updated externally when tasks finish with timestamps
      updatedAt: new Date().toISOString()
    };
  }

  // ── Scaling signal (used by Scout) ───────────────────────────────────────

  emitScalingDecision(scoutId: string, action: "spawn" | "retire", count: number, reason: string): void {
    this.emit_("agent", "scout_scaled_builders",
      `Scout ${scoutId}: ${action} ${count} builder(s) — ${reason}`,
      { action, count, reason }, scoutId);
  }

  // ── Human-in-the-loop ────────────────────────────────────────────────────

  emitHumanRequired(taskId: string, prompt: string, agentId?: string): void {
    this.emit_("agent", "human_input_required",
      `Human input required for task ${taskId}: ${prompt}`,
      { taskId, prompt }, agentId, taskId);
  }

  // ── Internal emit helper ─────────────────────────────────────────────────

  private emit_(
    channel: "board" | "agent" | "file",
    kind: TerminalEventKind,
    message: string,
    detail?: Record<string, unknown>,
    agentId?: string,
    taskId?: string,
    filepath?: string
  ): void {
    const event: TerminalEventContract = {
      eventId: randomUUID(),
      channel,
      kind,
      timestamp: new Date().toISOString(),
      agentId,
      taskId,
      filepath,
      message,
      detail,
      traceId: randomUUID() // callers can override traceId via the returned event
    };
    this.state.terminalEvents.push(event);
    this.emit("terminal", event);
  }

  // ── Snapshot ─────────────────────────────────────────────────────────────

  snapshot(): string {
    return JSON.stringify(this.state, null, 2);
  }
}
