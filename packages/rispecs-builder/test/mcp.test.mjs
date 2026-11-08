import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { createRispecsMcpServer } from "../dist/mcp.js";

test("MCP exposes inspect/build tools, resources, and the parity prompt", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "miadi-rispecs-mcp-"));
  await mkdir(join(cwd, "rispecs", "feature"), { recursive: true });
  await writeFile(join(cwd, "rispecs", "feature", "SPEC.md"), "# Desired feature\n", "utf8");

  const server = createRispecsMcpServer({ cwd });
  const client = new Client({ name: "rispecs-test", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);

    const tools = await client.listTools();
    assert.deepEqual(
      tools.tools.map((tool) => tool.name).sort(),
      ["rispecs_build", "rispecs_inspect"],
    );

    const inspected = await client.callTool({ name: "rispecs_inspect", arguments: {} });
    assert.equal(inspected.isError, undefined);
    assert.match(inspected.content[0].text, /"sourceCount": 1/);

    const built = await client.callTool({
      name: "rispecs_build",
      arguments: { mode: "all" },
    });
    assert.equal(built.isError, undefined);
    assert.match(built.content[0].text, /"mode": "all"/);

    const resources = await client.listResources();
    assert.ok(resources.resources.some((resource) => resource.uri === "rispecs://manifest"));
    assert.ok(resources.resources.some((resource) => resource.uri === "rispecs://compiled/full"));
    assert.ok(
      resources.resources.some(
        (resource) => resource.uri === "rispecs://compiled/per-subfolder/feature",
      ),
    );

    const full = await client.readResource({ uri: "rispecs://compiled/full" });
    assert.match(full.contents[0].text, /# Desired feature/);

    const grouped = await client.readResource({
      uri: "rispecs://compiled/per-subfolder/feature",
    });
    assert.match(grouped.contents[0].text, /## Source: `feature\/SPEC.md`/);

    const prompt = await client.getPrompt({
      name: "implementation_from_rispecs",
      arguments: { focus: "feature" },
    });
    assert.match(prompt.messages[0].content.text, /Desired Outcome and Current Reality/);
    assert.match(prompt.messages[0].content.text, /Focus: feature/);
  } finally {
    await client.close();
    await server.close();
    await rm(cwd, { recursive: true, force: true });
  }
});
