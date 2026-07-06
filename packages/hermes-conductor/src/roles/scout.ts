// Scout role — dynamic scaling supervisor.
//
// The scout observes board metrics and decides when to spawn or retire
// builders. It also expires stale file locks and flags stalled tasks.
// In a hierarchical setup this node acts as the supervisor-of-supervisors,
// coordinating multiple builder groups.

import type { Board } from "../board";
import type { AgentProfile } from "../types";
import { makeAgent } from "../types";

export interface ScoutOptions {
  agentId: string;
  /** Spawn a new builder agent and register it with the board. */
  spawnBuilder: (agent: AgentProfile) => void | Promise<void>;
  /** Retire an idle builder agent (clean up resources). */
  retireBuilder: (agentId: string) => void | Promise<void>;
  /** Maximum concurrent builders allowed. Defaults to 5. */
  maxBuilders?: number;
  /** Minimum concurrent builders. Defaults to 1. */
  minBuilders?: number;
  /** Queue depth threshold to trigger a scale-up. Defaults to 3. */
  scaleUpAt?: number;
  /** Idle builder count threshold to trigger a scale-down. Defaults to 2. */
  scaleDownAt?: number;
}

export interface ScoutResult {
  action: "spawned" | "retired" | "noop";
  count: number;
}

/**
 * Run one scout cycle: expire stale locks, then scale builders up or down
 * based on queue depth and idle counts.
 */
export async function scoutCycle(board: Board, opts: ScoutOptions): Promise<ScoutResult> {
  const {
    maxBuilders = 5,
    minBuilders = 1,
    scaleUpAt = 3,
    scaleDownAt = 2
  } = opts;

  // Expire stale file locks first
  board.expireFileLocks();

  const state = board.getState();
  const builders = state.agents.filter((a) => a.role === "builder");
  const activeBuilders = builders.filter((a) => a.status === "busy");
  const idleBuilders = builders.filter((a) => a.status === "idle");
  const queueDepth = state.boardMetrics.queueDepth;

  // Scale up: too many pending tasks, not enough builders
  if (queueDepth >= scaleUpAt && builders.length < maxBuilders) {
    const toSpawn = Math.min(maxBuilders - builders.length, queueDepth - activeBuilders.length);
    if (toSpawn > 0) {
      for (let i = 0; i < toSpawn; i++) {
        const agent = makeAgent("builder", ["general"]);
        board.registerAgent(agent);
        await opts.spawnBuilder(agent);
      }
      board.emitScalingDecision(opts.agentId, "spawn", toSpawn,
        `queueDepth=${queueDepth} builders=${builders.length}`);
      return { action: "spawned", count: toSpawn };
    }
  }

  // Scale down: too many idle builders
  if (idleBuilders.length >= scaleDownAt && builders.length > minBuilders) {
    // Keep enough builders to cover at least minBuilders total (active + idle).
    // Retire idle builders beyond that minimum headroom.
    const targetIdleCount = Math.max(0, minBuilders - activeBuilders.length);
    const excessIdle = idleBuilders.length - targetIdleCount;
    const toRetire = Math.min(excessIdle, idleBuilders.length);
    if (toRetire > 0) {
      const retiring = idleBuilders.slice(0, toRetire);
      for (const b of retiring) {
        board.updateAgentStatus(b.agentId, "done");
        await opts.retireBuilder(b.agentId);
      }
      board.emitScalingDecision(opts.agentId, "retire", retiring.length,
        `idleBuilders=${idleBuilders.length} builders=${builders.length}`);
      return { action: "retired", count: retiring.length };
    }
  }

  return { action: "noop", count: 0 };
}
