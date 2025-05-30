# Model Context Protocol (MCP) API

This API provides a standardized interface for agents (e.g., from Cursor AI, VSCode) to interact with the EdgeHub backend, enabling them to access memory, manage data, and utilize AI models through a single, structured endpoint.

## Endpoint

`POST /api/mcp`

## Authentication

All requests to this endpoint require **Writer Token** authentication.

**Header:**
`Authorization: Bearer ITERAX_TOKEN_WRITER`

## Request Format

All requests must be `POST` requests with a JSON body containing an `operation` and a `payload`.

\`\`\`json
{
  "operation": "string", // The specific action to perform
  "payload": {
    // Parameters for the specified operation
  }
}
\`\`\`

## Response Format

All responses will be in JSON format, indicating the `status` of the operation, echoing the `operation` performed, and providing either `data` on success or `error` details on failure.

\`\`\`json
{
  "status": "success" | "error",
  "operation": "string", // Echoes the requested operation
  "data": {
    // Present if status is "success". Structure varies by operation.
  },
  "error": {
    // Present if status is "error".
    "code": "string",    // e.g., "UNAUTHORIZED", "INVALID_PAYLOAD", "MEMORY_ERROR", "AI_ERROR", "UNKNOWN_OPERATION"
    "message": "string"  // A descriptive error message
  }
}
\`\`\`

---

## Supported Operations

### 1. `get_memory`

Retrieves a value from Redis memory.

**Payload:**

\`\`\`json
{
  "key": "string" // The Redis key to retrieve
}
\`\`\`

**Success Data:**

\`\`\`json
{
  "key": "string",
  "type": "string", // Inferred type (e.g., "string", "json", "markdown")
  "value": "any"    // The retrieved value
}
\`\`\`

**Example Request:**

\`\`\`bash
curl -X POST \
  http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ITERAX_TOKEN_WRITER" \
  -d '{
    "operation": "get_memory",
    "payload": {
      "key": "agent:current_task"
    }
  }'
\`\`\`

### 2. `set_memory`

Stores a key-value pair in Redis memory.

**Payload:**

\`\`\`json
{
  "key": "string", // The Redis key to store
  "value": "any"   // The value to store (can be string, number, object, etc.)
}
\`\`\`

**Success Data:**

\`\`\`json
{
  "key": "string",
  "value": "any",
  "timestamp": "string" // ISO 8601 timestamp of the operation
}
\`\`\`

**Example Request:**

\`\`\`bash
curl -X POST \
  http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ITERAX_TOKEN_WRITER" \
  -d '{
    "operation": "set_memory",
    "payload": {
      "key": "agent:last_action",
      "value": { "action": "updated_docs", "timestamp": "2025-05-30T10:00:00Z" }
    }
  }'
\`\`\`

### 3. `list_memory_keys`

Lists keys matching a given pattern in Redis memory. This operation requires the Writer Token.

**Payload:**

\`\`\`json
{
  "pattern": "string", // Optional. A glob-style pattern (e.g., "agent:*", "redstones:*"). If omitted, lists all keys (use with caution).
  "limit": "number"    // Optional. Maximum number of keys to return. Default is 100.
}
\`\`\`

**Success Data:**

\`\`\`json
{
  "keys": ["string"], // Array of matching keys
  "count": "number"   // Total number of matching keys returned
}
\`\`\`

**Example Request:**

\`\`\`bash
curl -X POST \
  http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ITERAX_TOKEN_WRITER" \
  -d '{
    "operation": "list_memory_keys",
    "payload": {
      "pattern": "agent:*"
    }
  }'
\`\`\`

### 4. `generate_text`

Generates text using an AI model.

**Payload:**

\`\`\`json
{
  "prompt": "string",    // The text prompt for the AI model
  "modelId": "string",   // The ID of the AI model to use (e.g., "gpt-4o", "claude-3-opus")
  "maxTokens": "number", // Optional. Maximum number of tokens to generate.
  "temperature": "number" // Optional. Sampling temperature (0.0 to 1.0).
}
\`\`\`

**Success Data:**

\`\`\`json
{
  "text": "string",    // The generated text
  "model": "string",   // The model ID used
  "usage": {           // Token usage statistics
    "prompt_tokens": "number",
    "completion_tokens": "number",
    "total_tokens": "number"
  }
}
\`\`\`

**Example Request:**

\`\`\`bash
curl -X POST \
  http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ITERAX_TOKEN_WRITER" \
  -d '{
    "operation": "generate_text",
    "payload": {
      "prompt": "Write a short, encouraging message for a developer.",
      "modelId": "gpt-4o",
      "maxTokens": 50,
      "temperature": 0.7
    }
  }'
