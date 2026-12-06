import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { initMappingDir, stateCapability, writeCapabilityFile, writeMappingDir } from "@medicine-wheel/developer-repository-mapping/node";
import type { RepositoryFacet } from "@medicine-wheel/developer-repository-mapping";
import { readInventoryRecords } from "@miadi/hooks-interpreter";
import {
  SHIPPED_LINEAGE_JSONL,
  SHIPPED_LINEAGE_SOURCE,
  dayOf,
  lineageGraph,
  lineageOf,
  listRepositories,
  parseLineage,
  readLineage,
  repositoryDetail,
  repositoryKey,
  repositoryLineage,
  repositoryListing,
  sessionsByRepository,
  parseTraceRef,
  repositoryView,
  capabilitiesOfCommit,
  capabilitySessions,
  changedCapabilities,
  changesOnlyVersions,
  remoteRepository,
  CommitReadError,
  OWN_FILE_NOT_A_MAP,
  cloneRoots,
  findRepositoryClone,
  isRepositoryCapabilityFile,
  repositoryCapabilitiesLive,
  findFeature,
  featureAddress,
} from "../src/index";
import type { CapabilityFacet } from "@medicine-wheel/capabilities";

const attribution = { statedBy: "claude-opus-5-5", statedAt: "2026-10-18T22:00:00Z", grounding: ["README.md"], revision: "pending" as const };
const manifest = (owner: string, kind: "owner" | "meta" = "owner") => ({
  schema: "medicine-wheel/repository-mapping" as const,
  version: 1 as const,
  owner,
  hub: `${owner}/${owner}`,
  kind,
});
const repo = (nodeId: string, over: Partial<RepositoryFacet> = {}): RepositoryFacet => ({
  nodeId,
  origin: "own",
  lifecycle: "maintained",
  purpose: "Holds the platform.",
  status: "clear",
  fields: [],
  prototypes: [],
  ...attribution,
  ...over,
});

function record(dir: string, id: string, body: Record<string, unknown>): void {
  writeFileSync(join(dir, `${id}.json`), JSON.stringify({ session_id: id, ...body }));
}

/** A meta hub (jgwill) registering one owner hub (miadisabelle), and an inventory of five records. */
async function fixture(): Promise<{ root: string; hub: string; inventory: string }> {
  const root = mkdtempSync(join(tmpdir(), "miadi-repomap-"));
  const meta = join(root, "jgwill", ".miadi", "repository-mapping");
  const owner = join(root, "miadisabelle", ".miadi", "repository-mapping");
  await initMappingDir(meta, manifest("jgwill", "meta"));
  await initMappingDir(owner, manifest("miadisabelle"));
  await writeMappingDir(meta, {
    manifest: manifest("jgwill", "meta"),
    repositories: [repo("repository:jgwill/Miadi")],
    features: [
      {
        nodeId: "feature:jgwill/Miadi#authors-desk",
        repository: "repository:jgwill/Miadi",
        name: "Author's desk",
        statement: "A desk where an author writes beside agents.",
        status: "clear",
        ...attribution,
      },
    ],
    capabilities: [],
    relations: [],
    owners: [{ owner: "miadisabelle", hub: "miadisabelle/miadisabelle", source: "../../../miadisabelle", registeredBy: "test", registeredAt: "2026-10-18T00:00:00Z" }],
  });
  await writeMappingDir(owner, {
    manifest: manifest("miadisabelle"),
    repositories: [repo("repository:miadisabelle/gmtermux", { lifecycle: "prototype" })],
    features: [],
    capabilities: [],
    relations: [],
    owners: [],
  });
  const inventory = join(root, "inventory");
  mkdirSync(inventory);
  record(inventory, "a1", {
    tmux_session_name: "review-261019",
    repo: "jgwill/miadi",
    date: "2026-10-19",
    status: "in_progress",
    team: "unassigned",
    team_fit: { team: { id: "T6" } },
    mission: "Routes a review to a factory workflow.",
    work_completed: [{ title: "Route signed", description: "kept in the record" }],
    disposition: { proposed: "c", decided: null },
    links: { evidence: [{ ref: "miadi-review://5ceaaf3e" }] },
  });
  record(inventory, "a2", { tmux_session_name: "older", repo: "JGWILL/Miadi", date: "2026-10-01", status: "complete", team: "T3", disposition: { proposed: "a", decided: "b" } });
  record(inventory, "b1", { tmux_session_name: "episodes", repo: "jgwill/episodes", date: "2026-09-19T01:40:19-04:00", status: "in_progress" });
  record(inventory, "c1", { tmux_session_name: "no-repo", date: "2026-10-18" });
  record(inventory, "c2", { tmux_session_name: "bad-repo", repo: "not a repository" });
  return { root, hub: join(root, "jgwill"), inventory };
}

test("a record's date reads as YYYY-MM-DD, a full timestamp included", () => {
  assert.equal(dayOf("2026-09-19T01:40:19-04:00"), "2026-09-19");
  assert.equal(dayOf("2026-09-27T05:33:17Z"), "2026-09-27");
  assert.equal(dayOf("2026-10-19"), "2026-10-19");
  assert.equal(dayOf("yesterday"), undefined);
});

test("a record's repo is matched case-folded to owner/name", () => {
  assert.equal(repositoryKey("JGWill/Miadi"), "jgwill/miadi");
  assert.equal(repositoryKey("jgwill/medicine-wheel.git"), "jgwill/medicine-wheel");
  assert.equal(repositoryKey("not a repository"), undefined);
  assert.equal(repositoryKey(undefined), undefined);
});

test("a session appears under its repo and under every repository its links.trace committed to", () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-repomap-trace-"));
  try {
    record(root, "7209701b", {
      tmux_session_name: "t8-bug-resource-addresser-in-konsole-2611101144",
      repo: "jgwill/Miadi",
      date: "2026-11-10",
      links: {
        trace: [
          { ref: "jgwill/Miadi@b746c9a4" },
          { ref: "jgwill/miadi-orchestration-kit@e43b9b0" },
          { ref: "JGWILL/miadi-orchestration-kit@E43B9B0" },
          { ref: "miadi-review://not-a-commit" },
        ],
      },
    });
    record(root, "trace-only", { date: "2026-11-09", links: { trace: [{ ref: "jgwill/medicine-wheel.git@1cc76a22" }] } });
    record(root, "nothing", { date: "2026-11-09", links: { trace: [] } });
    const by = sessionsByRepository(readInventoryRecords(root));
    assert.equal(by.records, 3);
    assert.equal(by.withoutRepo, 1, "only the record that names no repository at all is set apart");
    assert.deepEqual(by.sessions.get("jgwill/miadi")!.map((s) => [s.session_id, s.commits]), [["7209701b", ["b746c9a4"]]]);
    assert.deepEqual(by.sessions.get("jgwill/miadi-orchestration-kit")!.map((s) => [s.session_id, s.commits]), [["7209701b", ["e43b9b0"]]]);
    assert.deepEqual(by.sessions.get("jgwill/medicine-wheel")!.map((s) => s.session_id), ["trace-only"]);
    assert.equal(by.spelled.get("jgwill/miadi-orchestration-kit"), "jgwill/miadi-orchestration-kit");
    const kit = repositoryView("jgwill/miadi-orchestration-kit", undefined, by)!;
    assert.equal(kit.nodeId, "repository:jgwill/miadi-orchestration-kit");
    assert.deepEqual(kit.sessions.map((s) => s.tmux_session_name), ["t8-bug-resource-addresser-in-konsole-2611101144"]);
    assert.equal(parseTraceRef("jgwill/Miadi"), undefined);
    assert.deepEqual(parseTraceRef("jgwill/Miadi@B746C9A4"), { repository: "jgwill/Miadi", key: "jgwill/miadi", sha: "b746c9a4" });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("sessions group by repository, newest first, with team, ending and evidence", async () => {
  const { root, inventory } = await fixture();
  try {
    const by = sessionsByRepository(readInventoryRecords(inventory));
    assert.equal(by.records, 5);
    assert.equal(by.withoutRepo, 2);
    const miadi = by.sessions.get("jgwill/miadi")!;
    assert.deepEqual(miadi.map((s) => s.session_id), ["a1", "a2"]);
    assert.equal(miadi[0].team, "T6", "team_fit.team.id comes before team");
    assert.equal(miadi[1].team, "T3");
    assert.deepEqual(miadi[0].disposition, { proposed: "c" });
    assert.deepEqual(miadi[1].disposition, { proposed: "a", decided: "b" });
    assert.deepEqual(miadi[0].evidence, ["miadi-review://5ceaaf3e"]);
    assert.deepEqual(miadi[0].work_completed, ["Route signed"]);
    assert.equal(JSON.stringify(miadi).includes("kept in the record"), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a mapped repository shows its rows beside its sessions; an unmapped one says no mapping yet", async () => {
  const { root, hub, inventory } = await fixture();
  try {
    const miadi = (await repositoryDetail("jgwill/miadi", { hub, inventory })).repository!;
    assert.equal(miadi.nodeId, "repository:jgwill/Miadi", "the mapping's case wins");
    assert.equal(miadi.mapped, true);
    assert.equal(miadi.source, "jgwill/jgwill");
    assert.equal(miadi.reading?.drift, "unobserved");
    assert.deepEqual(miadi.features.map((f) => f.nodeId), ["feature:jgwill/Miadi#authors-desk"]);
    assert.equal(miadi.sessions.length, 2);

    const episodes = (await repositoryDetail("jgwill/episodes", { hub, inventory })).repository!;
    assert.equal(episodes.mapped, false);
    assert.equal(episodes.sessions[0].date, "2026-09-19");
    assert.equal(episodes.repository, undefined);
    assert.equal(episodes.sessions.length, 1);

    const gmtermux = (await repositoryDetail("miadisabelle/gmtermux", { hub, inventory })).repository!;
    assert.equal(gmtermux.mapped, true, "read from the owner hub the meta hub registers");
    assert.equal(gmtermux.source, "miadisabelle/miadisabelle");
    assert.equal(gmtermux.sessions.length, 0);

    assert.equal((await repositoryDetail("jgwill/nowhere", { hub, inventory })).repository, undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the listing holds every repository a hub or a record names, most sessions first", async () => {
  const { root, hub, inventory } = await fixture();
  try {
    const listing = await repositoryListing({ hub, inventory });
    assert.equal(listing.hub.state, "read");
    assert.equal(listing.hub.hubs.length, 2);
    assert.deepEqual(listing.inventory, { from: inventory, records: 5, without_repo: 2 });
    assert.deepEqual(
      listing.repositories.map((r) => [`${r.owner}/${r.name}`, r.sessions, r.mapped, r.lifecycle ?? null, r.teams]),
      [
        ["jgwill/Miadi", 2, true, "maintained", ["T3", "T6"]],
        ["jgwill/episodes", 1, false, null, []],
        // named only by the lineage this package ships
        ["avadisabelle/coaia-narrative", 0, false, null, []],
        ["jgwill/coaiajs", 0, false, null, []],
        ["jgwill/medicine-wheel", 0, false, null, []],
        ["miadisabelle/gmtermux", 0, true, "prototype", []],
      ],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("with no hub configured, or a clone with no mapping folder, every repository says no mapping yet", async () => {
  const { root, inventory } = await fixture();
  try {
    const none = await repositoryListing({ inventory });
    assert.equal(none.hub.state, "no-hub");
    assert.equal(none.repositories.every((r) => !r.mapped), true);
    const clone = join(root, "empty-clone");
    mkdirSync(clone);
    const empty = await repositoryListing({ hub: clone, inventory });
    assert.equal(empty.hub.state, "no-mapping-yet");
    assert.deepEqual(listRepositories(undefined, sessionsByRepository(readInventoryRecords(inventory))).map((r) => r.sessions), [2, 1]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const lineageRow = (from: string, to: string, over: Record<string, unknown> = {}) =>
  JSON.stringify({ from: `repository:${from}`, to: `repository:${to}`, type: "learned-from", ...attribution, ...over });

test("the shipped lineage reads clean and answers what the medicine wheel learned from", () => {
  const { edges, issues } = parseLineage([{ text: SHIPPED_LINEAGE_JSONL, source: SHIPPED_LINEAGE_SOURCE }]);
  assert.deepEqual(issues, []);
  assert.equal(edges.length, 3);
  const wheel = lineageOf("JGWill/Medicine-Wheel", edges);
  assert.deepEqual(wheel.learned_from.map((l) => l.repository), ["repository:avadisabelle/coaia-narrative", "repository:jgwill/coaiajs"]);
  assert.deepEqual(wheel.taught, []);
  assert.deepEqual(lineageOf("avadisabelle/coaia-narrative", edges).taught.map((l) => l.repository), ["repository:jgwill/coaiajs", "repository:jgwill/medicine-wheel"]);
  assert.equal(edges.every((e) => e.revision === "pending"), true, "William has not read the rows yet");
  assert.deepEqual(lineageGraph(edges).nodes, ["repository:avadisabelle/coaia-narrative", "repository:jgwill/coaiajs", "repository:jgwill/medicine-wheel"]);
});

test("a lineage row is refused when it learns from itself, names another type, or describes in more than 55 words", () => {
  const long = Array.from({ length: 56 }, () => "word").join(" ");
  const { edges, issues } = parseLineage([
    {
      text: [
        lineageRow("jgwill/a", "jgwill/A"),
        lineageRow("jgwill/a", "jgwill/b", { type: "consumes" }),
        lineageRow("jgwill/a", "jgwill/c", { description: long }),
        lineageRow("jgwill/a", "jgwill/d"),
      ].join("\n"),
      source: "host.jsonl",
    },
  ]);
  assert.deepEqual(edges.map((e) => e.to), ["repository:jgwill/d"]);
  assert.deepEqual(issues.map((i) => i.line), [1, 2, 3]);
});

test("a host's lineage file speaks first; the shipped row on the same pair is skipped and reported", () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-lineage-"));
  try {
    const file = join(dir, "lineage.jsonl");
    writeFileSync(file, lineageRow("jgwill/medicine-wheel", "jgwill/coaiajs", { description: "The host's own reading." }) + "\n" + lineageRow("jgwill/medicine-wheel", "jgwill/Miadi") + "\n");
    const read = readLineage(file);
    assert.deepEqual(read.from, [file, SHIPPED_LINEAGE_SOURCE]);
    const wheel = lineageOf("jgwill/medicine-wheel", read.edges);
    assert.deepEqual(wheel.learned_from.map((l) => [l.repository, l.source]), [
      ["repository:avadisabelle/coaia-narrative", SHIPPED_LINEAGE_SOURCE],
      ["repository:jgwill/coaiajs", file],
      ["repository:jgwill/Miadi", file],
    ]);
    assert.equal(wheel.learned_from[1].description, "The host's own reading.");
    assert.equal(read.issues.length, 1);
    assert.match(read.issues[0].message, /already read from/);
    assert.equal(readLineage(join(dir, "missing.jsonl")).issues[0].severity, "error");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a repository named only by a lineage has a view: no mapping, no session, its lineage", async () => {
  const { root, hub, inventory } = await fixture();
  try {
    const narrative = (await repositoryDetail("avadisabelle/coaia-narrative", { hub, inventory })).repository!;
    assert.equal(narrative.mapped, false);
    assert.equal(narrative.sessions.length, 0);
    assert.deepEqual(narrative.lineage.taught.map((l) => l.repository), ["repository:jgwill/coaiajs", "repository:jgwill/medicine-wheel"]);
    const answer = repositoryLineage("jgwill/medicine-wheel");
    assert.equal(answer.repository, "repository:jgwill/medicine-wheel");
    assert.equal(answer.lineage!.learned_from.length, 2);
    assert.equal(repositoryLineage().graph!.edges.length, 3);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ── K7c: capabilities ───────────────────────────────────────────────────────

import { execFileSync } from "node:child_process";
import {
  capabilityId,
  capabilityRows,
  kindOf,
  mergeCapabilityRows,
  packageManifests,
  parsePackageJson,
  parseSkillFrontMatter,
  providesEdges,
  repositoryCapabilities,
  repositoryImpact,
  scanRepository,
  skillFiles,
  workspaceGlobs,
  SHIPPED_CAPABILITIES,
} from "../src/index";

test("a package.json names its package, description and CLIs; a SKILL.md its name and description", () => {
  assert.deepEqual(
    parsePackageJson(JSON.stringify({ name: "@miadi/x", version: "0.2.0", description: "Does x.", bin: "dist/cli.js", dependencies: { zod: "^3.23.0" }, peerDependencies: { react: "^19" }, devDependencies: { typescript: "^5" } })),
    { name: "@miadi/x", version: "0.2.0", description: "Does x.", bins: ["x"], dependsOn: { react: "^19", zod: "^3.23.0" } },
  );
  assert.deepEqual(parsePackageJson(JSON.stringify({ name: "coaiajs", bin: { coaia: "a.js", "coaiajs-mcp": "b.js" } })).bins, ["coaia", "coaiajs-mcp"]);
  assert.deepEqual(parsePackageJson("{not json"), { bins: [], dependsOn: {} });
  assert.deepEqual(parseSkillFrontMatter("---\nname: git-recovery\ndescription: >\n  Non-destructive recovery\n  of lost work.\n---\n# body"), { name: "git-recovery", description: "Non-destructive recovery of lost work." });
  assert.deepEqual(parseSkillFrontMatter('---\nname: "q"\ndescription: \'Quoted.\'\n---'), { name: "q", description: "Quoted." });
  assert.deepEqual(parseSkillFrontMatter("# no front matter"), {});
});

test("declared packages come from workspaces or pnpm-workspace.yaml; archived and vendored skills are left out", () => {
  assert.deepEqual(workspaceGlobs(JSON.stringify({ workspaces: ["src/a", "mcp"] })), [".", "src/a", "mcp"]);
  assert.deepEqual(workspaceGlobs(JSON.stringify({ name: "root" }), "packages:\n  - '.'\n  - 'packages/*'\n  - mcp_server # the server\n\nallowBuilds:\n"), [".", "packages/*", "mcp_server"]);
  const files = ["package.json", "packages/a/package.json", "packages/a/test/fixture/package.json", "mcp_server/package.json", "other/package.json"];
  assert.deepEqual(packageManifests([".", "packages/*", "mcp_server"], files), ["mcp_server/package.json", "package.json", "packages/a/package.json"]);
  assert.deepEqual(
    skillFiles(["skills/a/SKILL.md", "archives/rispecs/skills/b/SKILL.md", ".agents/archived-skills/c/SKILL.md", "node_modules/x/skills/d/SKILL.md", "packages/p/skills/e/SKILL.md"]),
    ["packages/p/skills/e/SKILL.md", "skills/a/SKILL.md"],
  );
});

test("a capability row keeps its statement only within 55 words, and two files naming one skill are one row", () => {
  const long = Array.from({ length: 56 }, () => "word").join(" ");
  const rows = capabilityRows(
    [
      { kind: "package", name: "@miadi/x", description: "Does x.", path: "packages/x/package.json" },
      { kind: "package", name: "@miadi/long", description: long, path: "packages/long/package.json" },
      { kind: "skill", name: "same", description: "One skill.", path: "skills/same/SKILL.md" },
      { kind: "skill", name: "same", description: "One skill.", path: ".agents/skills/same/SKILL.md" },
    ],
    { repository: "repository:jgwill/Miadi", commit: "0123456789abcdef", observedBy: "test", observedAt: "2026-10-27T00:00:00Z" },
  );
  assert.deepEqual(rows.map((r) => [r.nodeId, r.status, r.statement ?? null]), [
    ["capability:package-miadi-x", "clear", "Does x."],
    ["capability:package-miadi-long", "needs-resolution", null],
    ["capability:skill-same", "clear", "One skill."],
  ]);
  assert.deepEqual(rows[2].grounding, ["jgwill/Miadi@0123456789ab:skills/same/SKILL.md", "jgwill/Miadi@0123456789ab:.agents/skills/same/SKILL.md"]);
  assert.equal(rows.every((r) => r.revision === "pending"), true);
  assert.equal(capabilityId("cli", "mw-repomap"), "capability:cli-mw-repomap");
  assert.equal(kindOf("capability:skill-same"), "skill");
  assert.equal(kindOf("capability:draw-a-specification"), undefined);
});

test("a capability two repositories provide is a row for each, each speaking for its own, and two provides edges", () => {
  const ctx = (repository: string) => ({ repository, commit: "abc", observedBy: "test", observedAt: "2026-10-27T00:00:00Z" });
  const merged = mergeCapabilityRows([
    ...capabilityRows([{ kind: "skill", name: "chronicle-episode", path: "skills/a/SKILL.md" }], ctx("repository:jgwill/Miadi")),
    ...capabilityRows([{ kind: "skill", name: "chronicle-episode", path: "skills/b/SKILL.md" }], ctx("repository:jgwill/miadi-orchestration-kit")),
  ]);
  // @medicine-wheel/developer-repository-mapping 0.27.12 (N1): one repository's words are never shown as another's
  assert.deepEqual(merged.map((r) => [r.nodeId, r.providedBy]), [
    ["capability:skill-chronicle-episode", ["repository:jgwill/Miadi"]],
    ["capability:skill-chronicle-episode", ["repository:jgwill/miadi-orchestration-kit"]],
  ]);
  assert.deepEqual(providesEdges(merged).map((e) => [e.from, e.type, e.to]), [
    ["repository:jgwill/Miadi", "provides", "capability:skill-chronicle-episode"],
    ["repository:jgwill/miadi-orchestration-kit", "provides", "capability:skill-chronicle-episode"],
  ]);
});

test("a scan reads the commit, not the working tree", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-scan-"));
  const git = (...args: string[]) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args]);
  try {
    git("init", "-q", "-b", "main");
    mkdirSync(join(dir, "packages", "tool"), { recursive: true });
    mkdirSync(join(dir, "skills", "helper"), { recursive: true });
    mkdirSync(join(dir, "archives", "skills", "old"), { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "root-app", workspaces: ["packages/*"] }));
    writeFileSync(join(dir, "packages", "tool", "package.json"), JSON.stringify({ name: "@x/tool", description: "A tool.", bin: { tool: "cli.js" } }));
    writeFileSync(join(dir, "skills", "helper", "SKILL.md"), "---\nname: helper\ndescription: Helps.\n---\n");
    writeFileSync(join(dir, "archives", "skills", "old", "SKILL.md"), "---\nname: old\n---\n");
    git("add", "package.json", "packages", "skills", "archives");
    git("commit", "-q", "-m", "init");
    // an edit nobody committed is not what the repository provides
    writeFileSync(join(dir, "packages", "tool", "package.json"), JSON.stringify({ name: "@x/renamed" }));
    const result = await scanRepository(dir, { repository: "jgwill/scan-test", observedBy: "test", now: new Date("2026-10-27T00:00:00Z") });
    assert.equal(result.ref, "HEAD");
    assert.match(result.commit, /^[0-9a-f]{40}$/);
    assert.deepEqual(result.capabilities.map((c) => c.nodeId).sort(), [
      "capability:cli-tool",
      "capability:package-root-app",
      "capability:package-x-tool",
      "capability:skill-helper",
    ]);
    assert.equal(result.capabilities.find((c) => c.nodeId === "capability:package-root-app")!.status, "needs-resolution");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the shipped capabilities read clean and answer what the medicine wheel provides", () => {
  assert.ok(SHIPPED_CAPABILITIES.length > 100);
  const answer = repositoryCapabilities("JGWill/Medicine-Wheel");
  assert.deepEqual(answer.issues, []);
  const ids = answer.capabilities.map((c) => c.nodeId);
  for (const id of ["capability:package-medicine-wheel-app", "capability:package-medicine-wheel-developer-repository-mapping", "capability:cli-mw-repomap"]) {
    assert.ok(ids.includes(id), id);
  }
  assert.equal(answer.provides.length, answer.capabilities.length);
  assert.equal(answer.provides.every((e) => e.from === "repository:jgwill/medicine-wheel" && e.type === "provides"), true);
  assert.equal(answer.capabilities.every((c) => c.revision === "pending"), true);
  const lineage = ["avadisabelle/coaia-narrative", "jgwill/coaiajs", "jgwill/Miadi"].map((r) => repositoryCapabilities(r).capabilities.length);
  assert.equal(lineage.every((n) => n > 0), true);
});

// ── Where a repository lives, what a bump touches, the episodes (0.5.0) ─────

import {
  bumpVersion,
  checkWhere,
  impactOf,
  parseWhere,
  satisfies,
  webUrlOf,
  whereOf,
  type PackageReading,
} from "../src/index";

test("a reading says where a repository lives; only GitHub gets a web link; an unnamed one is unchecked", () => {
  const at = "2026-11-01T00:00:00Z";
  const { readings, issues } = parseWhere([
    { text: JSON.stringify({ repository: "repository:jgwill/episodes", host: "host-git", url: "gaia:/srv/git/jgwill/episodes.git", checkedBy: "host", checkedAt: at }), source: "host.jsonl" },
    {
      text: [
        JSON.stringify({ repository: "repository:jgwill/episodes", host: "missing", checkedBy: "shipped", checkedAt: at }),
        JSON.stringify({ repository: "repository:jgwill/Miadi", host: "github", url: "https://github.com/jgwill/Miadi", checkedBy: "shipped", checkedAt: at }),
        JSON.stringify({ repository: "repository:jgwill/x", host: "somewhere", checkedBy: "shipped", checkedAt: at }),
      ].join("\n"),
      source: "shipped",
    },
  ]);
  assert.equal(issues.length, 1, "a host value outside the four is refused");
  assert.equal(whereOf("JGWILL/episodes", readings).host, "host-git", "the first source speaks for a repository");
  assert.equal(webUrlOf(whereOf("jgwill/episodes", readings)), undefined);
  assert.equal(webUrlOf(whereOf("jgwill/Miadi", readings)), "https://github.com/jgwill/Miadi");
  assert.equal(whereOf("jgwill/nobody", readings).host, "unchecked");
});

test("checking where: GitHub first, then a host's bare repository; a 404 is missing only when a token could have seen it", async () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-hostgit-"));
  try {
    mkdirSync(join(root, "jgwill", "episodes.git"), { recursive: true });
    writeFileSync(join(root, "jgwill", "episodes.git", "HEAD"), "ref: refs/heads/main\n");
    const fake = (async (url: string) => {
      const name = String(url).split("/repos/")[1];
      if (name === "jgwill/Miadi") return new Response(JSON.stringify({ html_url: "https://github.com/jgwill/Miadi", private: false }), { status: 200 });
      if (name === "jgwill/secret") return new Response(JSON.stringify({ html_url: "https://github.com/jgwill/secret", private: true }), { status: 200 });
      return new Response("{}", { status: 404 });
    }) as typeof fetch;
    const ids = ["jgwill/Miadi", "jgwill/secret", "jgwill/episodes", "jgwill/trading-platform"];
    const withToken = await checkWhere(ids, { checkedBy: "test", hostGitRoots: [root], githubToken: "t", fetch: fake });
    assert.deepEqual(withToken.map((r) => [r.repository, r.host, r.private ?? false]), [
      ["repository:jgwill/Miadi", "github", false],
      ["repository:jgwill/secret", "github", true],
      ["repository:jgwill/episodes", "host-git", false],
      ["repository:jgwill/trading-platform", "missing", false],
    ]);
    assert.match(withToken[2].url!, /:.*jgwill\/episodes\.git$/);
    const without = await checkWhere(["jgwill/trading-platform"], { checkedBy: "test", hostGitRoots: [root], githubToken: null, fetch: fake });
    assert.equal(without[0].host, "unchecked", "without a token a 404 may be a private repository");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a range reaches a version the way npm and pnpm read it, 0.x included", () => {
  assert.equal(bumpVersion("0.9.0", "minor"), "0.10.0");
  assert.equal(bumpVersion("1.4.2", "major"), "2.0.0");
  assert.equal(bumpVersion("0.9.0", "patch"), "0.9.1");
  const cases: [string, string, string | undefined, boolean | undefined][] = [
    ["0.9.1", "^0.9.0", undefined, true],
    ["0.10.0", "^0.9.0", undefined, false],
    ["1.5.0", "^1.2.0", undefined, true],
    ["0.0.4", "^0.0.3", undefined, false],
    ["0.9.4", "~0.9.0", undefined, true],
    ["0.10.0", ">=0.9.0", undefined, true],
    ["0.9.0", "0.9.0", undefined, true],
    ["9.9.9", "*", undefined, true],
    ["0.10.0", "workspace:*", "0.9.0", false],
    ["0.9.1", "workspace:^", "0.9.0", true],
    ["0.10.0", "workspace:^", "0.9.0", false],
    ["1.0.0", "^0.9.0 || ^1.0.0", undefined, undefined],
    ["1.0.0", "file:../x", undefined, undefined],
  ];
  for (const [version, range, published, expected] of cases) assert.equal(satisfies(version, range, published), expected, `${version} in ${range}`);
});

test("impact: what a package consumes, who consumes it to any depth, and what a bump asks of each direct consumer", () => {
  const pkg = (name: string, version: string, dependsOn: Record<string, string>, repository = "repository:jgwill/Miadi"): PackageReading => ({
    capability: `capability:package-${name.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
    name,
    version,
    repository,
    path: "package.json",
    commit: "abc",
    dependsOn,
  });
  const packages = [
    pkg("@x/core", "0.5.2", {}),
    pkg("@x/interp", "0.9.0", { "@x/core": "^0.5.2", zod: "^3" }),
    pkg("@x/tui", "0.12.1", { "@x/interp": "workspace:*" }),
    pkg("@x/mapper", "0.4.0", { "@x/interp": "workspace:^" }),
    pkg("@x/meta", "3.1.24", { "@x/interp": "^0.9.0", "@x/tui": "^0.12.0" }),
    pkg("@x/app", "1.0.0", { "@x/mapper": "workspace:*" }, "repository:jgwill/other"),
  ];
  const patch = impactOf("@x/interp", packages, "patch")!;
  assert.deepEqual(patch.consumes.map((c) => [c.name, c.range]), [["@x/core", "^0.5.2"]]);
  assert.deepEqual(
    patch.consumers.filter((c) => c.depth === 1).map((c) => [c.name, c.accepts]),
    [["@x/mapper", true], ["@x/meta", true], ["@x/tui", false]],
  );
  const minor = impactOf("@x/interp", packages, "minor")!;
  assert.deepEqual(minor.bump, { level: "minor", from: "0.9.0", to: "0.10.0" });
  const byName = Object.fromEntries(minor.consumers.map((c) => [c.name, c]));
  assert.match(byName["@x/tui"].action!, /release @x\/tui again: workspace:\* is published as 0\.9\.0/);
  assert.match(byName["@x/mapper"].action!, /published as \^0\.9\.0/);
  assert.match(byName["@x/meta"].action!, /widen \^0\.9\.0 to reach 0\.10\.0/);
  assert.equal(byName["@x/app"].depth, 2);
  assert.equal(byName["@x/app"].via, "@x/mapper");
  assert.equal(impactOf("@x/nobody", packages), undefined);
  assert.equal(impactOf("capability:package-x-core", packages)!.consumers[0].name, "@x/interp");
});

test("the shipped scan answers impact and where: hooks-interpreter's consumers, episodes on gaia, trading-platform found nowhere", async () => {
  const hi = repositoryImpact("@miadi/hooks-interpreter", "minor").impact!;
  assert.ok(hi.consumers.some((c) => c.name === "@miadi/relational-git-repository-mapper"));
  const { root, hub, inventory } = await fixture();
  try {
    record(inventory, "t1", { tmux_session_name: "stpb", repo: "jgwill/trading-platform", date: "2026-10-20" });
    record(inventory, "e1", {
      tmux_session_name: "ep297",
      repo: "jgwill/episodes",
      date: "2026-10-22",
      episode: { number: 297, title: "Mino bimaadizi daa", dated_path: "2026-07-24-episode-297-mino-bimaadizi-daa-stc-bot-ceremony" },
    });
    const listing = await repositoryListing({ hub, inventory });
    assert.deepEqual(listing.missing.map((r) => `${r.owner}/${r.name}`), ["jgwill/trading-platform"]);
    assert.equal(listing.repositories.find((r) => r.name === "episodes")!.host, "host-git");
    assert.equal(listing.repositories.find((r) => r.name === "Miadi")!.url, "https://github.com/jgwill/Miadi");
    const episodes = (await repositoryDetail("jgwill/episodes", { hub, inventory })).repository!;
    assert.equal(episodes.url, undefined, "no GitHub link for a repository GitHub does not have");
    assert.equal(episodes.where.host, "host-git");
    assert.deepEqual(episodes.episodes, [{ number: 297, title: "Mino bimaadizi daa", folder: "2026-07-24-episode-297-mino-bimaadizi-daa-stc-bot-ceremony", sessions: 1 }]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ── The capability address and capabilities defined in code (0.5.1, Episode 568: P13, P15) ──
import { capabilityAddress, findCapability, medicineWheelSkills } from "../src/index";

test("the medicine wheel's skills are read from cli/skills.ts, the file that defines them, and each one has an address", () => {
  const source = [
    "const SKILLS: SkillDefinition[] = [",
    "  {",
    "    name: 'direction-inquiry',",
    "    title: 'Direction Inquiry',",
    "    description: 'Read a task through the Four Directions',",
    "    target: 'cli',",
    "    body: `# Skill`,",
    "  },",
    "  {",
    "    name: 'precondition-guard',",
    "    title: 'Precondition Guard',",
    "    description:",
    "      'Evaluate preconditions, the consumer\\'s too',",
    "    target: 'srv',",
    "    complement: 'service-provisioning',",
    "    body: `x`,",
    "  },",
    "];",
  ].join("\n");
  assert.deepEqual(medicineWheelSkills(source), [
    { kind: "skill", name: "direction-inquiry", description: "Read a task through the Four Directions", path: "cli/skills.ts" },
    { kind: "skill", name: "precondition-guard", description: "Evaluate preconditions, the consumer's too", path: "cli/skills.ts" },
  ]);
  assert.deepEqual(medicineWheelSkills("export const nothing = 1"), []);
  assert.equal(capabilityAddress("repository:jgwill/medicine-wheel", "skill", "fire-keeper-check"), "miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check");
});

test("the shipped scan holds the medicine wheel's 13 skills, and an address finds its record", () => {
  const mw = repositoryCapabilities("jgwill/medicine-wheel");
  assert.equal(mw.counts.skill, 13);
  const fk = mw.capabilities.find((c) => c.name === "fire-keeper-check");
  assert.equal(fk?.address, "miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check");
  assert.match(fk?.grounding[0] ?? "", /^jgwill\/medicine-wheel@[0-9a-f]{12}:cli\/skills\.ts$/);

  const record = findCapability({ owner: "jgwill", repo: "medicine-wheel", kind: "skill", name: "fire-keeper-check" });
  assert.equal(record?.capability.address, fk?.address);
  assert.equal(record?.impact, undefined, "a skill has no package impact");

  const pkg = findCapability({ owner: "JGWILL", repo: "miadi", kind: "package", name: "@miadi/inquiry-weave" });
  assert.equal(pkg?.repository, "repository:jgwill/Miadi");
  assert.equal(pkg?.capability.address, "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave");
  assert.ok((pkg?.impact?.consumers.length ?? 0) > 0, "a package answers who consumes it");

  assert.equal(findCapability({ owner: "jgwill", repo: "medicine-wheel", kind: "skill", name: "no-such-skill" }), undefined);
  assert.equal(findCapability({ owner: "jgwill", repo: "coaiajs", kind: "skill", name: "fire-keeper-check" }), undefined, "another repository does not provide it");
});


// ── Related capabilities, and the package readings a host keeps (0.5.2, Episode 568: P20) ──
import { readPackages } from "../src/index";

test("an address finds what is beside it: what a package consumes, what consumes it, the commands it ships, the package a command comes from", () => {
  const pkg = findCapability({ owner: "jgwill", repo: "Miadi", kind: "package", name: "@miadi/inquiry-weave" });
  assert.ok(pkg?.related.some((r) => r.relation === "consumed-by" && r.name === "@miadi/reference-ui" && r.address === "miadi-capability://jgwill/Miadi/package/@miadi/reference-ui"));
  assert.ok(pkg?.related.some((r) => r.relation === "consumes" && r.name === "@miadi/episodic-memory-schema"));
  assert.ok(pkg?.related.some((r) => r.relation === "ships" && r.kind === "cli" && r.name === "inquiry-weave"));
  const cli = findCapability({ owner: "jgwill", repo: "medicine-wheel", kind: "cli", name: "mw" });
  assert.deepEqual(cli?.related.map((r) => [r.relation, r.name, r.address]), [["shipped-by", "@medicine-wheel/app", "miadi-capability://jgwill/medicine-wheel/package/@medicine-wheel/app"]]);
  assert.deepEqual(findCapability({ owner: "jgwill", repo: "medicine-wheel", kind: "skill", name: "fire-keeper-check" })?.related, []);
});

test("a host's package readings come before the shipped ones, the first to name a package speaks", () => {
  const dir = mkdtempSync(join(tmpdir(), "mapper-packages-"));
  try {
    const file = join(dir, "packages.jsonl");
    writeFileSync(file, JSON.stringify({ capability: "capability:package-miadi-inquiry-weave", name: "@miadi/inquiry-weave", version: "9.9.9", repository: "repository:jgwill/Miadi", path: "packages/inquiry-weave/package.json", commit: "abc", dependsOn: {} }) + "\n");
    const read = readPackages(file);
    assert.equal(read.packages.filter((p) => p.name === "@miadi/inquiry-weave").map((p) => p.version).join(), "9.9.9");
    assert.ok(read.packages.length > 100, "the shipped readings are still there");
    assert.match(readPackages(join(dir, "missing.jsonl")).issues[0]?.message ?? "", /could not read/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const row = (nodeId: string, name: string, path: string, repository = "repository:jgwill/Miadi"): CapabilityFacet => ({
  nodeId,
  name,
  status: "clear",
  statement: `${name}.`,
  providedBy: [repository],
  statedBy: "mw-repomap scan",
  statedAt: "2026-11-08T18:00:48.116Z",
  grounding: [`${repository.slice("repository:".length)}@543cd877a822:${path}`],
  revision: "pending",
});
const ROWS: CapabilityFacet[] = [
  row("capability:package-miadi-project", "miadi-project", "package.json"),
  row("capability:package-miadi-weave", "@miadi/weave", "packages/weave/package.json"),
  row("capability:package-miadi-weave-ui", "@miadi/weave-ui", "packages/weave/ui/package.json"),
  row("capability:cli-weave", "weave", "packages/weave/package.json"),
  row("capability:skill-weaving", "weaving", "skills/weaving/SKILL.md"),
  row("capability:package-elsewhere", "elsewhere", "packages/weave/package.json", "repository:jgwill/other"),
];
const MANIFEST = { name: "@miadi/weave", version: "1.0.0", bin: { weave: "dist/cli.js" }, dependencies: { zod: "^3.0.0" } };

test("a commit changes the capabilities whose defining files it changed: a package folder, a CLI entry point, a SKILL.md", () => {
  const after = (o: object) => JSON.stringify({ ...MANIFEST, ...o });
  const texts: Record<string, [string | undefined, string | undefined]> = {
    "packages/weave/package.json": [JSON.stringify(MANIFEST), after({ version: "1.1.0", dependencies: { zod: "^3.23.0" } })],
  };
  const read = (path: string, at: "before" | "after") => texts[path]?.[at === "before" ? 0 : 1] ?? (path === "packages/weave/package.json" ? JSON.stringify(MANIFEST) : undefined);
  const answer = changedCapabilities({
    repository: "repository:JGWILL/Miadi",
    commit: "jgwill/Miadi@abc1234",
    files: ["packages/weave/src/cli.ts", "packages/weave/ui/src/a.tsx", "skills/weaving/SKILL.md", "skills/weaving/notes.md", "packages/weave/package.json", "pnpm-lock.yaml"],
    read,
    rows: ROWS,
    at: "2026-11-10T22:00:00Z",
  });
  assert.equal(answer.skipped, undefined);
  assert.deepEqual(
    answer.capabilities.map((c) => [c.address, c.files]),
    [
      ["miadi-capability://jgwill/Miadi/cli/weave", ["packages/weave/src/cli.ts"]],
      ["miadi-capability://jgwill/Miadi/package/@miadi/weave", ["packages/weave/src/cli.ts"]],
      ["miadi-capability://jgwill/Miadi/package/@miadi/weave-ui", ["packages/weave/ui/src/a.tsx"]],
      ["miadi-capability://jgwill/Miadi/package/miadi-project", ["skills/weaving/SKILL.md", "skills/weaving/notes.md"]],
      ["miadi-capability://jgwill/Miadi/skill/weaving", ["skills/weaving/SKILL.md"]],
    ],
    "a file counts for the deepest package folder; a version-and-ranges package.json and a lockfile define nothing; another repository's row is not read",
  );
  const weave = answer.capabilities.find((c) => c.name === "@miadi/weave")!;
  assert.deepEqual(
    answer.capabilities.map((c) => [c.name, c.versionChanged]),
    [["weave", true], ["@miadi/weave", true], ["@miadi/weave-ui", undefined], ["miadi-project", undefined], ["weaving", undefined]],
    "the commit that moved a manifest's version says so: it is the release the change shipped in",
  );
  assert.deepEqual(
    answer.capabilities.map((c) => [c.name, c.version]),
    [["weave", "1.1.0"], ["@miadi/weave", "1.1.0"], ["@miadi/weave-ui", undefined], ["miadi-project", undefined], ["weaving", undefined]],
    "a package and a CLI carry the version their manifest names at the commit; a skill, and a manifest the commit does not hold, carry none",
  );
  assert.deepEqual(weave.attribution, {
    statedBy: "@miadi/relational-git-repository-mapper",
    statedAt: "2026-11-10T22:00:00Z",
    grounding: ["jgwill/Miadi@abc1234", "jgwill/Miadi@abc1234:packages/weave/src/cli.ts"],
    revision: "pending",
  });

  const bumpOnly = changedCapabilities({ repository: "repository:jgwill/Miadi", commit: "jgwill/Miadi@abc1234", files: ["packages/weave/package.json", "pnpm-lock.yaml"], read, rows: ROWS });
  assert.deepEqual(bumpOnly, { skipped: "versions-only", capabilities: [] });

  assert.equal(changesOnlyVersions(JSON.stringify(MANIFEST), after({ version: "2.0.0" })), true);
  assert.equal(changesOnlyVersions(JSON.stringify(MANIFEST), after({ dependencies: { zod: "^3.0.0", yaml: "^2.0.0" } })), false, "a new dependency is more than a range");
  assert.equal(changesOnlyVersions(JSON.stringify(MANIFEST), after({ bin: { weave: "dist/main.js" } })), false);
  assert.equal(changesOnlyVersions(undefined, JSON.stringify(MANIFEST)), false, "a new manifest defines a package");
});

test("a commit that changed nothing in a CLI's package folder reads no manifest for it", () => {
  const reads: string[] = [];
  const read = (path: string) => {
    reads.push(path);
    return JSON.stringify(MANIFEST);
  };
  const none = changedCapabilities({ repository: "repository:jgwill/Miadi", commit: "jgwill/Miadi@abc1234", files: ["docs/notes.md"], read, rows: ROWS });
  assert.deepEqual(none.capabilities.map((c) => c.name), ["miadi-project"], "only the root package holds a docs file");
  assert.deepEqual(reads.filter((p) => p !== "package.json"), [], "no CLI row had a manifest read for a commit that never touched its folder");
  reads.length = 0;
  const touched = changedCapabilities({ repository: "repository:jgwill/Miadi", commit: "jgwill/Miadi@abc1234", files: ["packages/weave/src/cli.ts"], read, rows: ROWS });
  assert.ok(touched.capabilities.some((c) => c.name === "weave"));
  assert.ok(reads.includes("packages/weave/package.json"));
});

test("capabilitiesOfCommit reads the commit from a clone whose origin is its repository, and refuses any other", () => {
  const clone = mkdtempSync(join(tmpdir(), "miadi-repomap-commit-"));
  const run = (...args: string[]) => execFileSync("git", ["-C", clone, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    run("init", "-q");
    run("config", "user.email", "test@example.invalid");
    run("config", "user.name", "test");
    run("remote", "add", "origin", "git@github.com:jgwill/Miadi.git");
    mkdirSync(join(clone, "packages", "weave", "src"), { recursive: true });
    writeFileSync(join(clone, "packages", "weave", "package.json"), JSON.stringify(MANIFEST));
    writeFileSync(join(clone, "packages", "weave", "src", "cli.ts"), "export {};\n");
    run("add", "-A");
    run("commit", "-q", "-m", "first");
    writeFileSync(join(clone, "packages", "weave", "src", "cli.ts"), "export const x = 1;\n");
    run("commit", "-q", "-am", "the cli");
    const sha = run("rev-parse", "--short=8", "HEAD");
    const answer = capabilitiesOfCommit(`jgwill/miadi@${sha}`, clone, { rows: ROWS, at: "2026-11-10T22:00:00Z" });
    assert.equal(answer.repository, "repository:jgwill/Miadi", "the registry's spelling");
    assert.deepEqual(answer.files, ["packages/weave/src/cli.ts"]);
    assert.deepEqual(answer.capabilities.map((c) => c.address), ["miadi-capability://jgwill/Miadi/cli/weave", "miadi-capability://jgwill/Miadi/package/@miadi/weave"]);
    assert.deepEqual(answer.capabilities.map((c) => c.version), ["1.0.0", "1.0.0"], "as read at the commit, from the clone");
    const root = capabilitiesOfCommit(`jgwill/Miadi@${run("rev-parse", "HEAD~1")}`, clone, { rows: ROWS });
    assert.deepEqual(root.files, ["packages/weave/package.json", "packages/weave/src/cli.ts"], "a root commit is read against nothing");
    assert.throws(() => capabilitiesOfCommit(`jgwill/Miadi@${sha}`, clone, { rows: ROWS, onOrigin: true }), (e: unknown) => e instanceof CommitReadError && e.code === "not-on-origin", "a commit no origin branch holds is not what was pushed");
    run("update-ref", "refs/remotes/origin/main", "HEAD");
    assert.equal(capabilitiesOfCommit(`jgwill/Miadi@${sha}`, clone, { rows: ROWS, onOrigin: true }).files.length, 1, "once an origin branch holds it, it is read");
    // A merge counts everything it brought in against its first parent, so it is not read as the agent's change.
    const trunk = run("branch", "--show-current");
    run("checkout", "-q", "-b", "side", "HEAD~1");
    writeFileSync(join(clone, "packages", "weave", "src", "other.ts"), "export {};\n");
    run("add", "-A");
    run("commit", "-q", "-m", "side work");
    run("merge", "-q", "--no-ff", "-m", "merge the trunk", trunk);
    const merge = run("rev-parse", "--short=8", "HEAD");
    assert.throws(() => capabilitiesOfCommit(`jgwill/Miadi@${merge}`, clone, { rows: ROWS }), (e: unknown) => e instanceof CommitReadError && e.code === "merge-commit");
    assert.throws(() => capabilitiesOfCommit(`jgwill/other@${sha}`, clone, { rows: ROWS }), (e: unknown) => e instanceof CommitReadError && e.code === "clone-not-of-repository");
    assert.throws(() => capabilitiesOfCommit("jgwill/Miadi@0000000", clone, { rows: ROWS }), (e: unknown) => e instanceof CommitReadError && e.code === "commit-not-in-clone");
    assert.throws(() => capabilitiesOfCommit("jgwill/Miadi", clone, { rows: ROWS }), (e: unknown) => e instanceof CommitReadError && e.code === "not-a-commit-ref");
  } finally {
    rmSync(clone, { recursive: true, force: true });
  }
  assert.equal(remoteRepository("https://github.com/jgwill/Miadi.git"), "jgwill/Miadi");
  assert.equal(remoteRepository("ssh://mia@gaia:/srv/git/jgwill/episodes.git"), "jgwill/episodes");
});

test("jgwill/Miadi@b746c9a4 changed miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", (t) => {
  // This package's own checkout is a clone of jgwill/Miadi; a shallow one may not hold the commit.
  const top = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
  try {
    execFileSync("git", ["-C", top, "cat-file", "-e", "b746c9a4^{commit}"], { stdio: "ignore" });
  } catch {
    t.skip("this clone does not hold b746c9a4");
    return;
  }
  const answer = capabilitiesOfCommit("jgwill/Miadi@b746c9a4", top);
  const weave = answer.capabilities.find((c) => c.address === "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave");
  assert.ok(weave, JSON.stringify(answer.capabilities.map((c) => c.address)));
  assert.ok(weave.files.includes("packages/inquiry-weave/src/chronicle-dsl.ts"));
  assert.equal(weave.attribution.revision, "pending");
  assert.equal(answer.capabilities.some((c) => c.files.includes("packages/inquiry-weave/package.json")), false, "its version bump defines nothing");
});

test("a capability lists the sessions whose record names it", () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-repomap-capsessions-"));
  try {
    record(root, "7209701b", {
      tmux_session_name: "t8-konsole",
      repo: "jgwill/Miadi",
      date: "2026-11-10",
      capabilities: [{ capability: "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", relation: "revises", version: "0.18.13", evidence: ["jgwill/Miadi@b746c9a4"] }],
    });
    record(root, "older", {
      date: "2026-11-01",
      capabilities: [
        { capability: "miadi-capability:JGWILL/miadi/package/@miadi/inquiry-weave", relation: "revises", version: "0.18.6", evidence: ["jgwill/Miadi#902"] },
        { capability: "miadi-capability://jgwill/Miadi/package/@miadi/other", relation: "uses" },
        { capability: "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", relation: "revises", version: "0.18.7" },
      ],
    });
    record(root, "other", { date: "2026-11-02", capabilities: [{ capability: "miadi-capability://jgwill/Miadi/package/@miadi/other", relation: "uses" }] });
    const sessions = capabilitySessions("miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", readInventoryRecords(root));
    assert.deepEqual(
      sessions.map((s) => [s.session_id, s.entries]),
      [
        ["7209701b", [{ relation: "revises", version: "0.18.13", evidence: ["jgwill/Miadi@b746c9a4"] }]],
        ["older", [{ relation: "revises", version: "0.18.6", evidence: ["jgwill/Miadi#902"] }, { relation: "revises", version: "0.18.7" }]],
      ],
      "every entry a record holds for the capability is kept, in its order",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a capability's page reads its own repository's package, never a fork's of the same name (CR5)", () => {
  const dir = mkdtempSync(join(tmpdir(), "mapper-fork-"));
  const saved = process.env.MIADI_REPOSITORY_PACKAGES;
  try {
    const file = join(dir, "packages.jsonl");
    writeFileSync(file, JSON.stringify({ capability: "capability:package-miadi-inquiry-weave", name: "@miadi/inquiry-weave", version: "9.9.9", repository: "repository:someone/fork", path: "packages/inquiry-weave/package.json", commit: "abc", dependsOn: {}, bins: ["forkcmd"] }) + "\n");
    process.env.MIADI_REPOSITORY_PACKAGES = file;
    assert.equal(readPackages().packages.filter((p) => p.name === "@miadi/inquiry-weave").length, 2, "the fork and the upstream each keep their reading");
    const own = findCapability({ owner: "jgwill", repo: "Miadi", kind: "package", name: "@miadi/inquiry-weave" });
    assert.notEqual(own?.impact?.package.version, "9.9.9");
    assert.equal(own?.impact?.package.repository, "repository:jgwill/Miadi");
    assert.ok(!own?.related.some((r) => r.name === "forkcmd"), "the fork's command is not shipped by the upstream");
  } finally {
    if (saved === undefined) delete process.env.MIADI_REPOSITORY_PACKAGES;
    else process.env.MIADI_REPOSITORY_PACKAGES = saved;
    rmSync(dir, { recursive: true, force: true });
  }
});

import { readCapabilities } from "../src/index";

test("a host's rows for a fork do not hide the upstream's, and each page reads its own words (N1)", () => {
  const dir = mkdtempSync(join(tmpdir(), "mapper-shared-"));
  const saved = process.env.MIADI_REPOSITORY_CAPABILITIES;
  try {
    const file = join(dir, "capabilities.jsonl");
    writeFileSync(file, JSON.stringify({ nodeId: "capability:package-miadi-inquiry-weave", name: "@miadi/inquiry-weave", statement: "Fork words.", status: "clear", providedBy: ["repository:someone/fork"], statedBy: "someone", statedAt: "2026-11-12T00:00:00Z", grounding: ["someone/fork@abc:packages/inquiry-weave/package.json"], revision: "affirmed", revisedBy: "someone", revisedAt: "2026-11-12T00:00:00Z" }) + "\n");
    process.env.MIADI_REPOSITORY_CAPABILITIES = file;
    const rows = readCapabilities().capabilities.filter((c) => c.nodeId === "capability:package-miadi-inquiry-weave");
    assert.deepEqual(rows.map((r) => r.providedBy), [["repository:someone/fork"], ["repository:jgwill/Miadi"]]);
    const upstream = findCapability({ owner: "jgwill", repo: "Miadi", kind: "package", name: "@miadi/inquiry-weave" });
    assert.ok(upstream, "the upstream's page is still found");
    assert.notEqual(upstream?.capability.statement, "Fork words.");
    assert.equal(findCapability({ owner: "someone", repo: "fork", kind: "package", name: "@miadi/inquiry-weave" })?.capability.statement, "Fork words.");
  } finally {
    if (saved === undefined) delete process.env.MIADI_REPOSITORY_CAPABILITIES;
    else process.env.MIADI_REPOSITORY_CAPABILITIES = saved;
    rmSync(dir, { recursive: true, force: true });
  }
});


// ── A decision the Factory makes (jgwill/Miadi#1030, jgwill/medicine-wheel#176) ─

import { capabilityKey } from "../src/index";

const DECISION = "miadi-capability://jgwill/Miadi/decision/miadi.claude_model_routing";

test("a decision has an address the registry reads, and the shipped scan holds which model runs a mission", () => {
  assert.equal(capabilityKey(DECISION), "jgwill/miadi/decision/miadi.claude_model_routing");
  const miadi = repositoryCapabilities("jgwill/Miadi");
  assert.equal(miadi.counts.decision, 1);
  const routing = miadi.capabilities.find((c) => c.kind === "decision");
  assert.equal(routing?.address, DECISION);
  assert.equal(routing?.statement, "Which Claude Code model a new mission launches on (jgwill/Miadi#943).");
  assert.match(routing?.grounding[0] ?? "", /^jgwill\/Miadi@[0-9a-f]{12}:packages\/connector\/src\/claude-models\.ts$/);
  assert.equal(findCapability({ owner: "jgwill", repo: "Miadi", kind: "decision", name: "miadi.claude_model_routing" })?.capability.address, DECISION);
});

test("a commit that changed the file a decision is read from changed that decision", () => {
  const rows = [row("capability:decision-miadi-claude-model-routing", "miadi.claude_model_routing", "packages/connector/src/claude-models.ts")];
  const answer = changedCapabilities({
    repository: "repository:jgwill/Miadi",
    commit: "jgwill/Miadi@20d878b6",
    files: ["packages/connector/src/claude-models.ts", "packages/connector/src/approve.ts"],
    read: () => undefined,
    rows,
  });
  assert.deepEqual(
    answer.capabilities.map((c) => [c.address, c.kind, c.files, c.version]),
    [[DECISION, "decision", ["packages/connector/src/claude-models.ts"], undefined]],
  );
});

// ── What a capability achieves, where it stands, its specifications and issues (take 261116142729, Episode 568) ─

import { stageOf } from "../src/index";

test("a host's row carries what it achieves, its stage, its specifications and issues; --stage specified lists what is not built yet", () => {
  const dir = mkdtempSync(join(tmpdir(), "mapper-stage-"));
  try {
    const file = join(dir, "capabilities.jsonl");
    const base = { status: "clear", providedBy: ["repository:acme/tool"], statedBy: "Guillaume", statedAt: "2026-11-16T14:27:29-05:00", revision: "pending" };
    const specified = {
      ...base,
      nodeId: "capability:package-acme-farewell",
      name: "@acme/farewell",
      statement: "Says goodbye by name.",
      grounding: ["acme/tool@abc:rispecs/farewell.spec.md"],
      achieves: { statement: "A person leaving is named, so nobody leaves unseen.", statedBy: "Guillaume", statedAt: "2026-11-16T14:27:29-05:00" },
      stage: { stage: "specified", statedBy: "Guillaume", statedAt: "2026-11-16T14:27:29-05:00", grounding: ["rispecs/farewell.spec.md"] },
      specifications: ["rise://acme/tool/rispecs/farewell.spec.md"],
      issues: ["acme/tool#7"],
    };
    const built = { ...base, nodeId: "capability:package-acme-tool", name: "@acme/tool", statement: "A tool.", grounding: ["acme/tool@abc:package.json"] };
    writeFileSync(file, [specified, built].map((r) => JSON.stringify(r)).join("\n") + "\n");
    const all = repositoryCapabilities("acme/tool", { capabilities: file });
    assert.deepEqual(all.issues.filter((i) => i.file === file), [], "the four fields parse");
    assert.equal(all.stages.specified, 1);
    assert.equal(all.stages.unstated, 1);
    const farewell = all.capabilities.find((c) => c.name === "@acme/farewell");
    assert.equal(farewell?.achieves?.statement, "A person leaving is named, so nobody leaves unseen.");
    assert.deepEqual(farewell?.specifications, ["rise://acme/tool/rispecs/farewell.spec.md"]);
    assert.deepEqual(farewell?.issues, ["acme/tool#7"]);
    assert.equal(farewell && stageOf(farewell), "specified");
    const onlySpecified = repositoryCapabilities("acme/tool", { capabilities: file, stage: "specified" });
    assert.deepEqual(onlySpecified.capabilities.map((c) => c.name), ["@acme/farewell"]);
    assert.equal(onlySpecified.stage, "specified");
    assert.equal(onlySpecified.stages.unstated, 1, "the counts are of everything the repository provides");
    const record = findCapability({ owner: "acme", repo: "tool", kind: "package", name: "@acme/farewell" }, { capabilities: file });
    assert.equal(record?.capability.stage?.stage, "specified");
    // A row that says a stage it does not know is refused, and the others are still read.
    writeFileSync(file, [{ ...specified, stage: { ...specified.stage, stage: "envisioned" } }, built].map((r) => JSON.stringify(r)).join("\n") + "\n");
    const refused = repositoryCapabilities("acme/tool", { capabilities: file });
    assert.deepEqual(refused.capabilities.map((c) => c.name), ["@acme/tool"]);
    assert.equal(refused.issues.filter((i) => i.file === file && i.severity === "error").length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a file in an app's folder changes the app, not the package around it (jgwill/Miadi#1059)", () => {
  const rows = [
    row("capability:package-miadi-project", "miadi-project", "package.json"),
    row("capability:app-miadi-review-service", "miadi-review-service", "packages/review-service/app/package.json"),
  ];
  const manifest = JSON.stringify({ name: "miadi-review-service", version: "0.1.0", private: true });
  const read = (path: string) => (path === "packages/review-service/app/package.json" ? manifest : undefined);
  const answer = changedCapabilities({ repository: "repository:jgwill/Miadi", commit: "jgwill/Miadi@abc1234", files: ["packages/review-service/app/lib/reviews.ts", "packages/review-service/prompts/261119-x.md"], read, rows });
  assert.deepEqual(
    answer.capabilities.map((c) => [c.address, c.kind, c.version, c.files]),
    [
      ["miadi-capability://jgwill/Miadi/app/miadi-review-service", "app", "0.1.0", ["packages/review-service/app/lib/reviews.ts"]],
      ["miadi-capability://jgwill/Miadi/package/miadi-project", "package", undefined, ["packages/review-service/prompts/261119-x.md"]],
    ],
    "the app's folder holds its files; the prompts beside it belong to the repository's root package",
  );
});

test("a repository's committed capability file is read from its clone on this host, with no map made by hand (jgwill/Miadi#1148)", async () => {
  const root = mkdtempSync(join(tmpdir(), "mapper-clone-"));
  const make = (folder: string, origin: string) => {
    const dir = join(root, folder);
    mkdirSync(dir, { recursive: true });
    const git = (...args: string[]) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args]);
    git("init", "-q", "-b", "main");
    git("remote", "add", "origin", origin);
    return { dir, git };
  };
  try {
    // The folder keeps the repository's own spelling, acme/Tool: a person asks for acme/tool.
    const tool = make(join("acme", "Tool"), "git@github.com:acme/Tool.git");
    mkdirSync(join(tool.dir, "cli", "skills", "tool"), { recursive: true });
    mkdirSync(join(tool.dir, "cli", "src"), { recursive: true });
    writeFileSync(join(tool.dir, "package.json"), JSON.stringify({ name: "tool-root", private: true }));
    writeFileSync(join(tool.dir, "cli", "package.json"), JSON.stringify({ name: "@acme/tool", version: "1.2.0", description: "Runs a tool.", bin: { tool: "dist/cli.js" }, files: ["dist", "skills"] }));
    writeFileSync(join(tool.dir, "cli", "skills", "tool", "SKILL.md"), "---\nname: tool\ndescription: Run the tool.\n---\n");
    writeFileSync(join(tool.dir, "cli", "src", "run.ts"), "export const run = 1;\n");
    tool.git("add", "package.json", "cli");
    tool.git("commit", "-q", "-m", "a package in a folder no workspace joins");
    const now = new Date("2026-11-30T12:00:00Z");
    const scan = { ref: "HEAD", observedBy: "test", now };
    await writeCapabilityFile(tool.dir, await scanRepository(tool.dir, { ...scan, packageFolders: ["cli"] }), { write: true });
    await stateCapability(tool.dir, { kind: "package", name: "@acme/tool", by: "claude-fable-5-2", stage: "released", stageGrounding: ["npm:@acme/tool@1.2.0"], now });
    await stateCapability(tool.dir, { kind: "command", name: "tool/run", by: "claude-fable-5-2", statement: "Runs one task.", path: "cli/src/run.ts", now });
    await stateCapability(tool.dir, { kind: "cli", name: "tool", by: "claude-fable-5-2", consumers: ["https://site.example.org/runs"], reads: "Reads the folders a run writes.", now });
    await writeCapabilityFile(tool.dir, await scanRepository(tool.dir, { ...scan, includeWorkingPluginEnrollments: true }), { write: true });
    tool.git("add", ".miadi/capabilities.jsonl");
    tool.git("commit", "-q", "-m", "what it provides");
    // A folder of the right name that is a clone of another repository is never read as it.
    make(join("acme", "other"), "git@github.com:acme/else.git");

    assert.equal(await findRepositoryClone("acme/tool", [root]), tool.dir);
    assert.equal(await findRepositoryClone("repository:ACME/TOOL", [root]), tool.dir);
    assert.equal(await findRepositoryClone("acme/other", [root]), undefined);
    assert.deepEqual(cloneRoots({ MIADI_REPOSITORY_CLONES: "/a: /b" }), ["/a", "/b"]);
    assert.deepEqual(cloneRoots({ MIADI_REPOSITORY_MAPPING_HUB: "/repos/jgwill/jgwill" }), ["/repos/jgwill", "/repos"]);
    assert.deepEqual(cloneRoots({ MIADI_REPOSITORY_MAPPING_HUB: "/repos/jgwill/jgwill/.miadi/repository-mapping" }), ["/repos/jgwill", "/repos"]);
    assert.deepEqual(cloneRoots({}), []);

    const answer = await repositoryCapabilitiesLive("acme/tool", { clones: [root], ref: "HEAD" });
    assert.deepEqual(answer.issues.filter((i) => i.severity === "error"), []);
    assert.equal(answer.clone?.clone, tool.dir);
    assert.equal(answer.clone?.source, "file");
    assert.match(answer.from[0]!, /its own \.miadi\/capabilities\.jsonl/);
    const byAddress = new Map(answer.capabilities.map((c) => [c.address, c]));
    assert.deepEqual([...byAddress.keys()].sort(), [
      "miadi-capability://acme/Tool/cli/tool",
      "miadi-capability://acme/Tool/command/tool/run",
      "miadi-capability://acme/Tool/package/@acme/tool",
      "miadi-capability://acme/Tool/skill/tool",
    ]);
    // What format version 5 says reaches the answer: a CLI's commands, who reads it, and the stage a shipped thing takes from its package.
    const cli = byAddress.get("miadi-capability://acme/Tool/cli/tool")!;
    assert.deepEqual(cli.commands, ["miadi-capability://acme/Tool/command/tool/run"]);
    assert.equal(cli.consumers?.[0]?.consumer, "https://site.example.org/runs");
    assert.equal(byAddress.get("miadi-capability://acme/Tool/skill/tool")!.stage?.stage, "released");
    assert.equal(byAddress.get("miadi-capability://acme/Tool/command/tool/run")!.cli, "miadi-capability://acme/Tool/cli/tool");
    assert.deepEqual([answer.counts.package, answer.counts.cli, answer.counts.skill, answer.counts.command], [1, 1, 1, 1]);
    assert.equal(answer.stages.released, 4);

    // With no clone on this host the answer is the map's, as before, and says nothing of a clone.
    const none = await repositoryCapabilitiesLive("acme/tool", { clones: [join(root, "nowhere")] });
    assert.equal(none.clone, undefined);
    assert.equal(none.capabilities.length, 0);
    // A clone named that is another repository's is an error, and nothing of it is read under the name asked.
    const wrong = await repositoryCapabilitiesLive("acme/other", { clone: tool.dir, ref: "HEAD" });
    assert.equal(wrong.capabilities.length, 0);
    assert.match(wrong.issues[0]!.message, /is a clone of acme\/Tool, not of acme\/other/);
    assert.equal(wrong.issues[0]!.severity, "error");

    // --capabilities given the repository's own file: one line that names the format it takes, not an error for every row.
    const own = join(tool.dir, ".miadi", "capabilities.jsonl");
    assert.equal(isRepositoryCapabilityFile(readFileSync(own, "utf8")), true);
    const refused = repositoryCapabilities("acme/tool", { capabilities: own });
    assert.deepEqual(refused.issues.filter((i) => i.file === own), [{ severity: "error", file: own, message: OWN_FILE_NOT_A_MAP }]);
    assert.match(OWN_FILE_NOT_A_MAP, /mw-repomap capabilities map <clone>\.\.\. --out <file>/);
    assert.equal(isRepositoryCapabilityFile('{"nodeId":"capability:package-x"}\n'), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("findFeature reads the owner hub's features.jsonl: the row an address names, the capability it realizes, and why nothing was found", async () => {
  const root = mkdtempSync(join(tmpdir(), "miadi-repomap-feature-"));
  try {
    const hub = join(root, "jgwill", ".miadi", "repository-mapping");
    await initMappingDir(hub, manifest("jgwill", "meta"));
    await writeMappingDir(hub, {
      manifest: manifest("jgwill", "meta"),
      repositories: [repo("repository:jgwill/dotagents")],
      features: [
        {
          nodeId: "feature:jgwill/dotagents#musical-composition-review",
          repository: "repository:jgwill/dotagents",
          name: "Musical composition review",
          statement: "A musical composition gets a Miadi review through the Review Service.",
          status: "clear",
          realizes: "capability:review-a-work",
          stage: { stage: "specified", statedBy: "claude-opus-5-5", statedAt: "2026-12-06T16:00:00Z", grounding: ["skills/miadi-review-musical-composition/SKILL.md"] },
          issues: ["jgwill/dotagents#43"],
          episodes: ["miadi-chronicle://590"],
          ...attribution,
        },
      ],
      capabilities: [
        { nodeId: "capability:review-a-work", name: "Review a work", statement: "Make a versioned review of a work.", status: "clear", providedBy: ["repository:jgwill/dotagents"], ...attribution },
      ],
      relations: [],
      owners: [],
    });

    // The address's parts, the repository case-folded: the row, its address, and the capability it realizes.
    const found = await findFeature({ owner: "jgwill", repo: "DotAgents", slug: "musical-composition-review" }, { hub: join(root, "jgwill") });
    assert.equal(found.hub.state, "read");
    assert.equal(found.record?.feature.address, "miadi-feature:jgwill/dotagents/musical-composition-review");
    assert.equal(found.record?.repository, "repository:jgwill/dotagents");
    assert.deepEqual(found.record?.feature.episodes, ["miadi-chronicle://590"]);
    assert.equal(found.record?.feature.stage?.stage, "specified");
    assert.deepEqual(found.record?.realizes, { nodeId: "capability:review-a-work", name: "Review a work", statement: "Make a versioned review of a work.", providedBy: ["repository:jgwill/dotagents"] });

    // A slug the hub does not hold: the hub was read, and holds nothing by that name. The slug is exact.
    const other = await findFeature({ owner: "jgwill", repo: "dotagents", slug: "Musical-composition-review" }, { hub: join(root, "jgwill") });
    assert.equal(other.hub.state, "read");
    assert.equal(other.record, undefined);

    // No hub configured: said, never thrown.
    const configured = process.env.MIADI_REPOSITORY_MAPPING_HUB;
    delete process.env.MIADI_REPOSITORY_MAPPING_HUB;
    try {
      const none = await findFeature({ owner: "jgwill", repo: "dotagents", slug: "musical-composition-review" });
      assert.equal(none.hub.state, "no-hub");
      assert.equal(none.record, undefined);
    } finally {
      if (configured !== undefined) process.env.MIADI_REPOSITORY_MAPPING_HUB = configured;
    }

    assert.equal(featureAddress("feature:jgwill/Miadi#authors-desk"), "miadi-feature:jgwill/Miadi/authors-desk");
    assert.equal(featureAddress("capability:review-a-work"), undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
