#!/usr/bin/env node

import { installPlugin } from "./installer";
import { orientPluginWork } from "./orientation";

function value(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function help(): string {
  return [
    "Usage:",
    "  miadi-hermes-hook-plugin orient --outcome <text> [--restores <baseline>] [--evidence <text>]",
    "  miadi-hermes-hook-plugin install [--target <dir>] [--dry-run] [--force]",
    "",
  ].join("\n");
}

export function runCli(args = process.argv.slice(2)): number {
  const command = args[0];
  if (!command || command === "help" || command === "--help") {
    process.stdout.write(help());
    return 0;
  }

  if (command === "orient") {
    const outcome = value(args, "--outcome");
    if (!outcome) throw new Error("--outcome is required");
    const receipt = orientPluginWork(outcome, {
      restores: value(args, "--restores") ?? null,
      evidence: value(args, "--evidence"),
    });
    process.stdout.write(`${JSON.stringify(receipt, null, 2)}\n`);
    return 0;
  }

  if (command === "install") {
    const orientation = orientPluginWork(
      "Hermes lifecycle events arrive as consentful, canonical Miadi hook records"
    );
    const install = installPlugin({
      target: value(args, "--target"),
      dryRun: args.includes("--dry-run"),
      force: args.includes("--force"),
    });
    process.stdout.write(`${JSON.stringify({ orientation, install }, null, 2)}\n`);
    return 0;
  }

  throw new Error(`unknown command: ${command}`);
}

if (require.main === module) {
  try {
    process.exitCode = runCli();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
