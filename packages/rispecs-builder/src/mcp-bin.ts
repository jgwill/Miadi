#!/usr/bin/env node

import { runMcpServer } from "./mcp.js";

runMcpServer().catch((error) => {
  process.stderr.write(
    `miadi-rispecs-builder-mcp: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
});
