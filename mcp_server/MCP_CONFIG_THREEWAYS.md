\`\`\`json
{
  "mcpServers": {
     "miadi-threeways-mcp": {
      "command": "npx",
      "args": [
        "-y",
        "${MIADI_MCP_SERVER_CURRENT_VERSION}"
      ],
      "env": {
        "EH_TOKEN": "${THREEWAY_EH_TOKEN}",
        "EH_API_URL": "${THREEWAY_EH_API_URL}",
	"MIADI_TOOLS_ENABLED": "${THREEWAY_MIADI_TOOLS_ENABLED}"
      }
    }
  }
}
\`\`\`
