#!/usr/bin/env node
/**
 * MCP Miadi-Code PDE Server — Entry Point
 * 
 * Starts the Model Context Protocol server for Prompt Decomposition Engine
 * within the miadi-code ecosystem.
 * 
 * Usage:
 *   npx mcp-miadi-code-pde
 *   # or via binary after npm link:
 *   mcp-miadi-code-pde
 * 
 * Environment variables:
 *   PDE_MIADI_WEBHOOK   — URL to POST decompositions to (e.g., http://localhost:3335/api/pde/webhook)
 *   PDE_ROOT_KEY        — Redis key prefix (default: "pde:decompositions")
 *   PDE_WEBHOOK_TOKEN   — Optional Bearer token for webhook auth
 */

import { startServer } from './mcp-pde/mcp-server.js';

startServer().catch((error) => {
  console.error('Failed to start MCP Miadi-Code PDE server:', error);
  process.exit(1);
});
