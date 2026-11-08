import fs from "node:fs";
import path from "node:path";

const root = path.resolve(".kherix/episode-040-consensus");
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const claude = readJson("claude-recommendation.json");
const response = readJson("kherix-response.json");
const selected = response.final_supported_nodes;
const claudeByEpisode = new Map(claude.recommended_nodes.map((node) => [node.episode, node]));

for (const episode of selected) {
  if (!claudeByEpisode.has(episode)) {
    throw new Error(`Final episode ${episode} lacks Claude support`);
  }
}
if (selected.includes(5)) throw new Error("Episode 005 must remain excluded");
if (!selected.includes(16)) throw new Error("Episode 016 consensus addition is missing");
if (new Set(selected).size !== selected.length) throw new Error("Duplicate consensus episode");

const nodes = selected.map((episode) => claudeByEpisode.get(episode));
const directionByEpisode = Object.fromEntries(nodes.map((node) => [node.episode, node.direction]));
if (directionByEpisode[40] !== "center") throw new Error("Episode 040 must be the center");
if (Object.entries(directionByEpisode).some(([episode, direction]) => Number(episode) !== 40 && direction === "center")) {
  throw new Error("No episode other than 040 may occupy the center");
}

const edges = nodes
  .filter((node) => node.episode !== 40)
  .map((node) => ({
    from_episode: 40,
    to_episode: node.episode,
    from_path: claudeByEpisode.get(40).path,
    to_path: node.path,
    relationship_type: "informed_by",
    strength: node.confidence,
    obligation: node.relation_to_040,
  }));

const consensus = {
  title: "Episode 040 relationship consensus — the conductor learns to hear",
  method: "Kherix proposed; Claude Opus independently accepted, revised, rejected, and added candidates; Kherix accepted only source-grounded changes; the Conductor Board required both reviewed artifacts before this synthesis task.",
  board_run_id: "ep040-consensus-20260723",
  claude_session_id: "8b3e3fad-b021-43de-9dc4-d0e2e59c1a51",
  claude_tmux: "ep040-consensus-opus-541",
  medicine_wheel_endpoint: "http://127.0.0.1:8040",
  medicine_wheel_host_relation: "SSH tunnel to the Chronicle Medicine Wheel service on Guillaume's Android device Iles",
  chapter_hinge: claude.chapter_hinge,
  core_spine: response.core_spine,
  supporting_boundary_nodes: response.supporting_boundary_nodes,
  nodes,
  edges,
  excluded: [
    { episode: 5, reason: "Delegation doorway, not multi-lane conduction." },
    { episode: 39, reason: "True Episode 040 parent, but Twinery door-craft is not this chapter's movement." },
    { episode: 152, reason: "Episode 296 classifies it as an adjacent horizon, not a direct edge." }
  ],
  open_truths: claude.open_truths,
  source_issues: [
    "https://github.com/jgwill/Miadi/issues/540",
    "https://github.com/miadisabelle/kherix-hermeneia/issues/60",
    "https://github.com/jgwill/Miadi/issues/541",
    "https://github.com/miadisabelle/mightyeagle/issues/1"
  ]
};

fs.writeFileSync(path.join(root, "consensus.json"), `${JSON.stringify(consensus, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
console.log(JSON.stringify({
  consensus_nodes: nodes.map((node) => node.episode),
  core_spine: consensus.core_spine,
  supporting_boundary_nodes: consensus.supporting_boundary_nodes,
  edge_count: edges.length,
  center: 40,
}, null, 2));
