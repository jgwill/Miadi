import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { initMappingDir, writeMappingDir } from "@medicine-wheel/developer-repository-mapping/node";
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
} from "../src/index";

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
  scanRepository,
  skillFiles,
  workspaceGlobs,
  SHIPPED_CAPABILITIES,
} from "../src/index";

test("a package.json names its package, description and CLIs; a SKILL.md its name and description", () => {
  assert.deepEqual(parsePackageJson(JSON.stringify({ name: "@miadi/x", description: "Does x.", bin: "dist/cli.js" })), { name: "@miadi/x", description: "Does x.", bins: ["x"] });
  assert.deepEqual(parsePackageJson(JSON.stringify({ name: "coaiajs", bin: { coaia: "a.js", "coaiajs-mcp": "b.js" } })).bins, ["coaia", "coaiajs-mcp"]);
  assert.deepEqual(parsePackageJson("{not json"), { bins: [] });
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

test("a capability two repositories provide is one row with two providers and two provides edges", () => {
  const ctx = (repository: string) => ({ repository, commit: "abc", observedBy: "test", observedAt: "2026-10-27T00:00:00Z" });
  const merged = mergeCapabilityRows([
    ...capabilityRows([{ kind: "skill", name: "chronicle-episode", path: "skills/a/SKILL.md" }], ctx("repository:jgwill/Miadi")),
    ...capabilityRows([{ kind: "skill", name: "chronicle-episode", path: "skills/b/SKILL.md" }], ctx("repository:jgwill/miadi-orchestration-kit")),
  ]);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].providedBy, ["repository:jgwill/Miadi", "repository:jgwill/miadi-orchestration-kit"]);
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
