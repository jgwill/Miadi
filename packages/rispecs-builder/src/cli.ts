#!/usr/bin/env node

import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

import { buildRispecs, inspectRispecs, type BuildMode, type RispecsOptions } from "./compiler.js";
import { PACKAGE_NAME, PACKAGE_VERSION } from "./version.js";

const HELP = `miadi-rispecs-builder — compile RISE specifications for humans and agents

Usage:
  miadi-rispecs-builder [build] [options]
  miadi-rispecs-builder inspect [options]
  miadi-rispecs-builder mcp [--cwd <path>]

Options:
  --cwd <path>       Repository working directory (default: process cwd)
  --source <path>    Source directory (default: <cwd>/rispecs)
  --output <path>    Output root (default: <cwd>/.miadi/rispecs)
  --mode <mode>      full, per-subfolder, or all (default: all)
  --json             Print the complete result as JSON
  -h, --help         Show help
  -v, --version      Show package version
`;

interface ParsedArguments extends RispecsOptions {
  command: "build" | "inspect" | "mcp";
  mode: BuildMode;
  json: boolean;
  help: boolean;
  version: boolean;
}

function parseArguments(argv: string[]): ParsedArguments {
  const args = [...argv];
  let command: ParsedArguments["command"] = "build";
  if (args[0] && !args[0].startsWith("-")) {
    const candidate = args.shift();
    if (candidate !== "build" && candidate !== "inspect" && candidate !== "mcp") {
      throw new Error(`Unknown command: ${candidate}`);
    }
    command = candidate;
  }

  const parsed: ParsedArguments = {
    command,
    mode: "all",
    json: false,
    help: false,
    version: false,
  };

  const takeValue = (flag: string): string => {
    const value = args.shift();
    if (!value || value.startsWith("-")) throw new Error(`${flag} requires a value`);
    return value;
  };

  while (args.length > 0) {
    const flag = args.shift();
    switch (flag) {
      case "--cwd":
        parsed.cwd = takeValue(flag);
        break;
      case "--source":
        parsed.source = takeValue(flag);
        break;
      case "--output":
        parsed.output = takeValue(flag);
        break;
      case "--mode": {
        const mode = takeValue(flag);
        if (mode !== "full" && mode !== "per-subfolder" && mode !== "all") {
          throw new Error(`Unknown mode: ${mode}`);
        }
        parsed.mode = mode;
        break;
      }
      case "--json":
        parsed.json = true;
        break;
      case "-h":
      case "--help":
        parsed.help = true;
        break;
      case "-v":
      case "--version":
        parsed.version = true;
        break;
      default:
        throw new Error(`Unknown option: ${flag}`);
    }
  }

  return parsed;
}

function printBuildSummary(result: Awaited<ReturnType<typeof buildRispecs>>): void {
  process.stdout.write(
    [
      `${PACKAGE_NAME}@${PACKAGE_VERSION}`,
      `Compiled ${result.sourceCount} Markdown sources in ${result.mode} mode.`,
      ...result.outputs.map(
        (output) => `- ${output.projection}${output.group ? ` (${output.group})` : ""}: ${output.path}`,
      ),
      `Manifest: ${result.manifestPath}`,
      "",
    ].join("\n"),
  );
}

function printInspectSummary(result: Awaited<ReturnType<typeof inspectRispecs>>): void {
  process.stdout.write(
    [
      `${PACKAGE_NAME}@${PACKAGE_VERSION}`,
      `Source: ${result.sourceRoot}`,
      `Output: ${result.outputRoot}`,
      `Markdown sources: ${result.sourceCount} (${result.rootFileCount} at source root)`,
      ...result.groups.map(
        (group) => `- ${group.name}: ${group.fileCount} -> per-subfolder/${group.outputName}`,
      ),
      "",
    ].join("\n"),
  );
}

export async function runCli(argv: string[]): Promise<number> {
  try {
    const parsed = parseArguments(argv);
    if (parsed.help) {
      process.stdout.write(HELP);
      return 0;
    }
    if (parsed.version) {
      process.stdout.write(`${PACKAGE_VERSION}\n`);
      return 0;
    }

    if (parsed.command === "mcp") {
      const { runMcpServer } = await import("./mcp.js");
      await runMcpServer({ cwd: parsed.cwd, source: parsed.source, output: parsed.output });
      return 0;
    }

    if (parsed.command === "inspect") {
      const result = await inspectRispecs(parsed);
      if (parsed.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      else printInspectSummary(result);
      return 0;
    }

    const result = await buildRispecs(parsed);
    if (parsed.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    else printBuildSummary(result);
    return 0;
  } catch (error) {
    process.stderr.write(`miadi-rispecs-builder: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exitCode = await runCli(process.argv.slice(2));
