import fs from "node:fs";
import path from "node:path";
import {
  Board,
  FileBoardStateStore,
  builderCycle,
  makeAgent,
  makeTask,
  reviewerCycle,
} from "@miadi/hermes-conductor";

const root = path.resolve(".kherix/episode-040-consensus");
const snapshotPath = path.join(root, "board-state.json");
const eventsPath = path.join(root, "board-events.jsonl");
const command = process.argv[2];

const plan = {
  planId: "ep040-relationship-consensus",
  goal: "Choose a minimal, equally reviewed Chronicle relationship set for the Episode 040 conductor chapter",
  endingCondition: "Kherix and Claude recommendations are reviewed, their explicit intersection is approved, and only that consensus is eligible for Chronicle registration",
  createdAt: "2026-07-23T00:00:00.000Z",
};

const store = new FileBoardStateStore(snapshotPath);

function attachEventLog(board) {
  board.on("terminal", (event) => {
    fs.appendFileSync(eventsPath, `${JSON.stringify(event)}\n`, { encoding: "utf8", mode: 0o600 });
  });
}

function summary(board) {
  const state = board.getState();
  return {
    runId: state.runId,
    status: state.status,
    tasks: state.tasks.map((task) => ({
      taskId: task.taskId,
      status: task.status,
      ownerAgentId: task.ownerAgentId,
      artifacts: task.completionArtifacts.map((artifact) => artifact.path),
    })),
    agents: state.agents.map((agent) => ({
      agentId: agent.agentId,
      role: agent.role,
      status: agent.status,
    })),
    events: state.terminalEvents.length,
  };
}

async function reviewWaiting(board) {
  return reviewerCycle(board, {
    agentId: "consensus-reviewer",
    review: async (_task, artifacts) => artifacts.length > 0 && artifacts.every((artifact) => fs.existsSync(artifact.path)),
  });
}

if (command === "init") {
  if (fs.existsSync(snapshotPath)) {
    throw new Error(`Refusing to overwrite existing Board state: ${snapshotPath}`);
  }
  fs.mkdirSync(root, { recursive: true });
  const board = new Board(
    plan,
    {
      sessionName: "ep040-consensus-opus-541",
      panes: [
        { paneId: "kherix", label: "Kherix proposal", filter: { agentId: "kherix" }, priority: 1 },
        { paneId: "claude", label: "Claude review", filter: { agentId: "claude-opus" }, priority: 1 },
        { paneId: "consensus", label: "Consensus review", filter: { agentId: "consensus-reviewer" }, priority: 1 },
      ],
    },
    { runId: "ep040-consensus-20260723", store },
  );
  attachEventLog(board);
  board.registerAgent(makeAgent("builder", ["chronicle-lineage", "medicine-wheel"], "kherix"));
  board.registerAgent(makeAgent("builder", ["chronicle-lineage", "independent-review"], "claude-opus"));
  board.registerAgent(makeAgent("reviewer", ["evidence", "equal-consensus"], "consensus-reviewer"));
  board.start();
  board.addTasks([
    makeTask({
      taskId: "kherix-relationship-proposal",
      correlationId: "ep040-consensus-kherix",
      title: "Propose a minimal Episode 040 relationship set",
      description: "Kherix proposes candidate Chronicle nodes with direct source obligations.",
      priority: "high",
      relatedFiles: [path.join(root, "kherix-proposal.json")],
      externalRefs: { upstream: "jgwill/Miadi#541" },
    }),
    makeTask({
      taskId: "claude-relationship-review",
      correlationId: "ep040-consensus-claude",
      title: "Independently review the Episode 040 relationship set",
      description: "Claude may accept, revise, reject, or add candidates and must cite direct Chronicle sources.",
      priority: "high",
      dependsOn: ["kherix-relationship-proposal"],
      relatedFiles: [path.join(root, "claude-recommendation.json")],
      externalRefs: { upstream: "jgwill/Miadi#541" },
    }),
    makeTask({
      taskId: "equal-consensus-intersection",
      correlationId: "ep040-consensus-intersection",
      title: "Materialize only the Kherix–Claude consensus",
      description: "Compute the explicit node intersection, retain differences outside the Chronicle, and prepare only consensus nodes for registration.",
      priority: "critical",
      dependsOn: ["kherix-relationship-proposal", "claude-relationship-review"],
      relatedFiles: [path.join(root, "consensus.json")],
      externalRefs: { upstream: "jgwill/Miadi#541", downstream: "miadisabelle/mightyeagle#1" },
    }),
  ]);
  board.assign("kherix", "kherix-relationship-proposal");
  await builderCycle(board, {
    agentId: "kherix",
    execute: async () => [{ kind: "doc", path: path.join(root, "kherix-proposal.json"), summary: "Kherix candidate relationship set" }],
  });
  await reviewWaiting(board);
  board.assign("claude-opus", "claude-relationship-review");
  console.log(JSON.stringify(summary(board), null, 2));
} else if (command === "complete-claude") {
  const board = Board.open(plan, store);
  attachEventLog(board);
  const recommendation = path.join(root, "claude-recommendation.json");
  if (!fs.existsSync(recommendation)) throw new Error(`Missing Claude recommendation: ${recommendation}`);
  await builderCycle(board, {
    agentId: "claude-opus",
    execute: async () => [{ kind: "doc", path: recommendation, summary: "Claude independent relationship review" }],
  });
  await reviewWaiting(board);
  board.assign("kherix", "equal-consensus-intersection");
  console.log(JSON.stringify(summary(board), null, 2));
} else if (command === "complete-consensus") {
  const board = Board.open(plan, store);
  attachEventLog(board);
  const consensus = path.join(root, "consensus.json");
  if (!fs.existsSync(consensus)) throw new Error(`Missing consensus: ${consensus}`);
  await builderCycle(board, {
    agentId: "kherix",
    execute: async () => [{ kind: "doc", path: consensus, summary: "Equal Kherix–Claude consensus intersection" }],
  });
  await reviewWaiting(board);
  board.stop(false);
  console.log(JSON.stringify(summary(board), null, 2));
} else if (command === "status") {
  const board = Board.open(plan, store);
  console.log(JSON.stringify(summary(board), null, 2));
} else {
  throw new Error("Usage: node .kherix/episode-040-consensus/conductor-run.mjs <init|complete-claude|complete-consensus|status>");
}
