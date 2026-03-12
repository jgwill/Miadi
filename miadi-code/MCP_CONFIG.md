# MCP Configuration for Miadi-Code PDE

Miadi-Code includes its own Model Context Protocol (MCP) compliant Prompt Decomposition Engine (PDE) server, `mcp-miadi-code-pde`. This document outlines how to integrate it into your MCP configuration.

## Overview

The `mcp-miadi-code-pde` server enables Miadi-Code to decompose complex prompts into structured, ceremonially-aligned execution plans, leveraging the capabilities of the standalone `mcp-pde` project. When running Miadi-Code, you can configure it to use this integrated PDE server.

## Configuration Example

To enable the `mcp-miadi-code-pde` server, you will need to add its configuration to your MCP settings (e.g., in `~/.mcp-config.json` or a project-specific `.mcp-config.json`).

The `command` should point to the `dist/mcp-pde-server.js` executable within your `miadi-code` installation.

\`\`\`json
{
  "mcpServers": {
    "pde": {
      "command": "node",
      "args": ["/path/to/your/miadi-code/dist/mcp-pde-server.js"]
    }
  },
  "tools": {
    "pde_decompose": {
      "server": "pde",
      "command": "decompose",
      "description": "Decompose a complex prompt into an execution plan."
    },
    "pde_get_plan": {
      "server": "pde",
      "command": "getPlan",
      "description": "Retrieve a stored execution plan."
    },
    "pde_validate_plan": {
      "server": "pde",
      "command": "validatePlan",
      "description": "Validate plan coherence and completeness."
    },
    "pde_get_checkpoint": {
      "server": "pde",
      "command": "getCheckpoint",
      "description": "Get checkpoint for workflow recovery."
    },
    "pde_list_workflows": {
      "server": "pde",
      "command": "listWorkflows",
      "description": "List all workflows."
    }
  }
}
\`\`\`

**Note**: Replace `/path/to/your/miadi-code/` with the actual absolute path to your Miadi-Code installation.

## Local Development Configuration

During local development, if you are running `miadi-code` from its source directory, the path might look something like this:

\`\`\`json
{
  "mcpServers": {
    "pde": {
      "command": "node",
      "args": ["/a/src/Miadi-18/miadi-code/dist/mcp-pde-server.js"]
    }
  }
}
\`\`\`

## Available Tools

Once configured, the following PDE tools will be available via MCP:

-   `pde_decompose`: Decompose a complex prompt into an execution plan.
-   `pde_get_plan`: Retrieve a stored execution plan.
-   `pde_validate_plan`: Validate plan coherence and completeness.
-   `pde_get_checkpoint`: Get checkpoint for workflow recovery.
-   `pde_list_workflows`: List all workflows.

This integration allows Miadi-Code to seamlessly leverage the advanced prompt decomposition capabilities provided by its internal PDE server.
