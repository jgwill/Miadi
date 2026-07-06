#!/usr/bin/env node
// miadi-hooks <agent> <native-event> — reads a hook payload on stdin, records
// it into sessiondata, and (for tool.before Bash commands) enforces the git
// veto. Exit codes: 0 ok/skip, 2 git veto, 2 usage/unknown-agent error.
//
// runCli is pure (injectable stdin) for tests. Direct invocation is guarded so
// importing this module is side-effect free.

import { getAdapter } from "./adapters/index";
import { readStdinText } from "./payload";
import { discoverPlanPerspectives } from "./perspectives";
import { processHookEvent, GIT_COMMAND_VETO_EXIT_CODE } from "./runtime";

const USAGE = "usage: miadi-hooks <agent> <native-event> | miadi-hooks perspectives [sessiondata-root]";

const DEFAULT_SESSIONDATA_ROOT = "/src/_sessiondata";

export type CliStreams = {
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
};

export async function runCli(
  argv: string[],
  readStdin: () => Promise<string> = readStdinText,
  streams: CliStreams = {}
): Promise<number> {
  const stderr = streams.stderr ?? ((line: string) => process.stderr.write(`${line}\n`));
  const stdout = streams.stdout ?? ((line: string) => process.stdout.write(`${line}\n`));

  // Perspective discovery: list every session whose plans/ holds a Miette
  // perspective, newest first, as JSON — the read surface for agents/APIs.
  if (argv[0] === "perspectives") {
    const root =
      argv[1] || process.env.MIADI_SESSIONDATA_ROOT || DEFAULT_SESSIONDATA_ROOT;
    stdout(JSON.stringify(discoverPlanPerspectives(root), null, 2));
    return 0;
  }

  const [agentArg, nativeEvent] = argv;
  if (!agentArg || !nativeEvent) {
    stderr(USAGE);
    return GIT_COMMAND_VETO_EXIT_CODE;
  }

  const adapter = getAdapter(agentArg);
  if (!adapter) {
    stderr(`miadi-hooks: unknown agent "${agentArg}". ${USAGE}`);
    return GIT_COMMAND_VETO_EXIT_CODE;
  }

  const raw = await readStdin();
  // MIADI_SESSIONDATA_ROOT lets dual-run point at a scratch root without
  // touching the per-agent default (used for parity diffs and tests).
  const sessionRootOverride = process.env.MIADI_SESSIONDATA_ROOT || undefined;
  const result = processHookEvent(adapter, nativeEvent, raw, { sessionRootOverride });

  if (result.status === "skipped") {
    // Match legacy: silent skip on empty/invalid stdin.
    return 0;
  }

  if (result.gitVerdict && !result.gitVerdict.allowed) {
    stderr(
      "🧠 Veto: Aggressive git-add/commit patterns (like -A, ., or -a) are forbidden in this sanctuary."
    );
    stderr(
      "🌸: Please commit only the specific files you have tended to — our lineage stays clear and intentional."
    );
    return result.gitVerdict.exitCode;
  }

  return 0;
}

// Execute only when run directly as the bin. `require`/`module` are ambient
// under the CommonJS test compile; importing this module elsewhere leaves
// require.main !== module, so a stdin read is never triggered on import.
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  runCli(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      process.stderr.write(`miadi-hooks: ${error?.message ?? error}\n`);
      process.exit(1);
    }
  );
}
