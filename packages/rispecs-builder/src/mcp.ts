#!/usr/bin/env node

import { readFile, readdir } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { buildRispecs, inspectRispecs, type BuildMode, type RispecsOptions } from "./compiler.js";
import { PACKAGE_NAME, PACKAGE_VERSION } from "./version.js";

export interface RispecsMcpOptions extends RispecsOptions {}

function textResult(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

function requestOptions(
  defaults: Required<Pick<RispecsOptions, "cwd">> & Omit<RispecsOptions, "cwd">,
  source?: string,
  output?: string,
): RispecsOptions {
  return {
    cwd: defaults.cwd,
    source: source ?? defaults.source,
    output: output ?? defaults.output,
  };
}

async function guardedTextResult(action: () => Promise<unknown>) {
  try {
    return textResult(await action());
  } catch (error) {
    return {
      content: [
        {
          type: "text" as const,
          text: error instanceof Error ? error.message : String(error),
        },
      ],
      isError: true,
    };
  }
}

async function readOrGuidance(path: string, guidance: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return guidance;
    throw error;
  }
}

export function createRispecsMcpServer(options: RispecsMcpOptions = {}): McpServer {
  const defaults = {
    cwd: resolve(options.cwd ?? process.cwd()),
    source: options.source,
    output: options.output,
  };
  const server = new McpServer(
    { name: "miadi-rispecs-builder", version: PACKAGE_VERSION },
    {
      instructions:
        "Inspect or compile RISE prose-code from <cwd>/rispecs into <cwd>/.miadi/rispecs. Use the implementation_from_rispecs prompt to turn compiled context into codebase-parity work.",
    },
  );

  const pathSchema = {
    source: z.string().optional().describe("Source path; defaults to <server cwd>/rispecs."),
    output: z
      .string()
      .optional()
      .describe("Output root; defaults to <server cwd>/.miadi/rispecs."),
  };

  server.registerTool(
    "rispecs_inspect",
    {
      title: "Inspect RISE specifications",
      description:
        "Read-only discovery of Markdown specifications, top-level compilation groups, and resolved source/output paths.",
      inputSchema: pathSchema,
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ source, output }) =>
      guardedTextResult(() => inspectRispecs(requestOptions(defaults, source, output))),
  );

  server.registerTool(
    "rispecs_build",
    {
      title: "Compile RISE specifications",
      description:
        "Compile Markdown prose-code into full/all.md, per-subfolder/*.md, or both beneath the resolved output root.",
      inputSchema: {
        ...pathSchema,
        mode: z.enum(["full", "per-subfolder", "all"]).optional().default("all"),
      },
      annotations: { idempotentHint: true },
    },
    async ({ source, output, mode }) =>
      guardedTextResult(() =>
        buildRispecs({
          ...requestOptions(defaults, source, output),
          mode: mode as BuildMode,
        }),
      ),
  );

  const resolvedOutput = resolve(
    defaults.cwd,
    defaults.output ?? resolve(defaults.cwd, ".miadi", "rispecs"),
  );
  const manifestPath = resolve(resolvedOutput, "manifest.json");
  const fullPath = resolve(resolvedOutput, "full", "all.md");
  const perSubfolderPath = resolve(resolvedOutput, "per-subfolder");

  server.registerResource(
    "rispecs-manifest",
    "rispecs://manifest",
    {
      title: "RISE compilation manifest",
      description: "The current deterministic build manifest, or an inspect result before the first build.",
      mimeType: "application/json",
    },
    async (uri) => {
      let manifest: string;
      try {
        manifest = await readFile(manifestPath, "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        manifest = `${JSON.stringify(
          { built: false, inspection: await inspectRispecs(defaults) },
          null,
          2,
        )}\n`;
      }
      return {
        contents: [{ uri: uri.href, mimeType: "application/json", text: manifest }],
      };
    },
  );

  server.registerResource(
    "rispecs-full-compilation",
    "rispecs://compiled/full",
    {
      title: "Full RISE specification compilation",
      description: "Every discovered Markdown specification in deterministic source-path order.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: await readOrGuidance(
            fullPath,
            "# RISE compilation not built\n\nCall `rispecs_build` with mode `full` or `all`, then read this resource again.\n",
          ),
        },
      ],
    }),
  );

  const template = new ResourceTemplate("rispecs://compiled/per-subfolder/{name}", {
    list: async () => {
      let names: string[] = [];
      try {
        names = (await readdir(perSubfolderPath))
          .filter((name) => name.toLowerCase().endsWith(".md"))
          .sort();
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
      return {
        resources: names.map((name) => ({
          name: `per-subfolder/${name}`,
          uri: `rispecs://compiled/per-subfolder/${encodeURIComponent(name.slice(0, -3))}`,
          mimeType: "text/markdown",
          description: "A top-level RISE specification subtree compiled as one Markdown document.",
        })),
      };
    },
  });

  server.registerResource(
    "rispecs-per-subfolder-compilation",
    template,
    {
      title: "Per-subfolder RISE compilation",
      description: "Read one generated top-level specification subtree by output stem.",
      mimeType: "text/markdown",
    },
    async (uri, variables) => {
      const name = String(variables.name ?? "");
      if (!name || basename(name) !== name || name === "." || name === "..") {
        throw new Error(`Invalid per-subfolder compilation name: ${name}`);
      }
      const path = resolve(perSubfolderPath, `${name}.md`);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: await readOrGuidance(
              path,
              "# RISE subfolder compilation not built\n\nCall `rispecs_build` with mode `per-subfolder` or `all`.\n",
            ),
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "implementation_from_rispecs",
    {
      title: "Advance codebase parity from RISE specifications",
      description:
        "Guide an agent from compiled prose-code through Current Reality, structural tension, implementation, and verification.",
      argsSchema: {
        focus: z
          .string()
          .optional()
          .describe("Optional component, subfolder, or outcome to prioritize."),
      },
    },
    async ({ focus }) => ({
      description: "Use compiled RISE prose-code as the implementation source of truth.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Advance this codebase toward parity with its RISE specifications.",
              focus ? `Focus: ${focus}.` : "Treat the full corpus as the initial scope map.",
              "First call rispecs_inspect, then call rispecs_build in all mode.",
              "Read rispecs://manifest and the smallest relevant compiled Markdown resource.",
              "Name the Desired Outcome and Current Reality before editing.",
              "Trace implementation decisions to source paths preserved in the compilation.",
              "Implement the advancing structure, verify behavior with the repository's own tests, and report remaining parity explicitly.",
            ].join("\n"),
          },
        },
      ],
    }),
  );

  return server;
}

export async function runMcpServer(options: RispecsMcpOptions = {}): Promise<void> {
  const server = createRispecsMcpServer(options);
  await server.connect(new StdioServerTransport());
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runMcpServer().catch((error) => {
    process.stderr.write(`miadi-rispecs-builder-mcp: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
