# Miadi Analyst API Specification

```json
{
  "openapi": "3.0.0",
  "info": {
    "title": "Miadi Analyst API Spec",
    "version": "2.0.0",
    "description": "Endpoints required for the Analyst role to execute Two-Eyed RAG queries and pull database intelligence statistics."
  },
  "servers": [
    {
      "url": "https://your-miadi-instance.com",
      "description": "Dynamic base server URL set in Android preferences"
    }
  ],
  "paths": {
    "/api/rag/execute": {
      "post": {
        "summary": "Execute a RAG query predictions flow",
        "operationId": "executeRAGQuery",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["query"],
                "properties": {
                  "query": { "type": "string" },
                  "sessionId": { "type": "string" },
                  "rephraserPrompt": { "type": "string" },
                  "responderPrompt": { "type": "string" },
                  "westernPerspective": { "type": "string" },
                  "indigenousPerspective": { "type": "string" },
                  "ceremonialPhase": { "type": "string", "default": "nindokendaan" },
                  "flowiseUrl": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "RAG process started, returns tracking UUID",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "uuid": { "type": "string" },
                    "status": { "type": "string", "example": "running" },
                    "traceId": { "type": "string" },
                    "estimatedDuration": { "type": "integer" },
                    "startedAt": { "type": "string", "format": "date-time" }
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/rag/status/{uuid}": {
      "get": {
        "summary": "Retrieve the execution status of a RAG query",
        "operationId": "getRAGStatus",
        "parameters": [
          { "name": "uuid", "in": "path", "required": true, "schema": { "type": "string" } }
        ],
        "responses": {
          "200": { "description": "RAG status response" }
        }
      }
    },
    "/api/rag/results/{uuid}": {
      "get": {
        "summary": "Retrieve the generated answers of a RAG query",
        "operationId": "getRAGResults",
        "parameters": [
          { "name": "uuid", "in": "path", "required": true, "schema": { "type": "string" } }
        ],
        "responses": {
          "200": { "description": "RAG results response containing output text" }
        }
      }
    },
    "/api/database-intelligence/stats": {
      "get": {
        "summary": "Get database statistics",
        "operationId": "getDatabaseStats",
        "responses": {
          "200": { "description": "Stats JSON data" }
        }
      }
    },
    "/api/database-intelligence/health": {
      "get": {
        "summary": "Get database health and connection latency metrics",
        "operationId": "getDatabaseHealth",
        "responses": {
          "200": { "description": "Health status JSON data" }
        }
      }
    },
    "/api/database-intelligence/three-ways-summary": {
      "get": {
        "summary": "Get three-ways narrative database summary",
        "operationId": "getThreeWaysSummary",
        "responses": {
          "200": { "description": "Three-ways summary JSON data" }
        }
      }
    }
  },
  "components": {
    "securitySchemes": {
      "bearerAuth": {
        "type": "http",
        "scheme": "bearer",
        "bearerFormat": "JWT"
      }
    }
  }
}
```
