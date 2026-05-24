# Miadi Keeper API Specification

```json
{
  "openapi": "3.0.0",
  "info": {
    "title": "Miadi Keeper API Spec",
    "version": "2.0.0",
    "description": "Endpoints required for the Keeper role (Tushell) to read, store, and discover memory keys, spiral depth networks, lattices, and redstones."
  },
  "servers": [
    {
      "url": "https://your-miadi-instance.com",
      "description": "Dynamic base server URL set in Android preferences"
    }
  ],
  "paths": {
    "/api/memory": {
      "get": {
        "summary": "Retrieve a memory value or scan keys",
        "operationId": "getMemory",
        "parameters": [
          { "name": "key", "in": "query", "required": false, "schema": { "type": "string" } },
          { "name": "list", "in": "query", "required": false, "schema": { "type": "string", "enum": ["true"] } },
          { "name": "pattern", "in": "query", "required": false, "schema": { "type": "string" } },
          { "name": "type", "in": "query", "required": false, "schema": { "type": "string", "default": "auto" } }
        ],
        "responses": {
          "200": { "description": "Memory data or keys list" }
        }
      },
      "post": {
        "summary": "Store a memory value",
        "operationId": "postMemory",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["key", "value"],
                "properties": {
                  "key": { "type": "string" },
                  "value": { "type": "object" },
                  "type": { "type": "string", "default": "string" },
                  "ttl": { "type": "integer", "default": -1 }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Memory stored successfully" }
        }
      }
    },
    "/api/memory/spiral": {
      "get": {
        "summary": "Query spiral memories or run descent navigation",
        "operationId": "getSpiralMemory",
        "parameters": [
          { "name": "descend", "in": "query", "required": false, "description": "The root key for recursive descent", "schema": { "type": "string" } },
          { "name": "depth", "in": "query", "required": false, "description": "The recursion depth (1-7)", "schema": { "type": "integer", "default": 3 } },
          { "name": "pattern", "in": "query", "required": false, "schema": { "type": "string" } },
          { "name": "stats", "in": "query", "required": false, "schema": { "type": "string" } }
        ],
        "responses": {
          "200": { "description": "Spiral queries or descent structure returned successfully" }
        }
      },
      "post": {
        "summary": "Store narrative memory in a spiral pattern",
        "operationId": "postSpiralMemory",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["namespace", "topic", "value"],
                "properties": {
                  "namespace": { "type": "string", "example": "Story" },
                  "topic": { "type": "string", "example": "authentication" },
                  "value": { "type": "object" },
                  "metadata": { "type": "object" },
                  "ttl": { "type": "integer" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Spiral memory stored successfully" }
        }
      }
    },
    "/api/lattices/{key}": {
      "get": {
        "summary": "Retrieve a Lattice structure by key",
        "operationId": "getLattice",
        "parameters": [
          { "name": "key", "in": "path", "required": true, "schema": { "type": "string" } }
        ],
        "responses": {
          "200": { "description": "Lattice structure data" }
        }
      },
      "post": {
        "summary": "Save or update a Lattice structure by key",
        "operationId": "postLattice",
        "parameters": [
          { "name": "key", "in": "path", "required": true, "schema": { "type": "string" } }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["value"],
                "properties": {
                  "value": { "type": "object" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Lattice saved successfully" }
        }
      }
    },
    "/api/redstones": {
      "get": {
        "summary": "List/gather Redstone keys",
        "operationId": "listRedstones",
        "parameters": [
          { "name": "pattern", "in": "query", "schema": { "type": "string", "default": "redstones:*" } },
          { "name": "limit", "in": "query", "schema": { "type": "integer", "default": 100 } }
        ],
        "responses": {
          "200": { "description": "Redstone keys list" }
        }
      }
    },
    "/api/redstones/{key}": {
      "get": {
        "summary": "Retrieve a Redstone navigation node by key",
        "operationId": "getRedstone",
        "parameters": [
          { "name": "key", "in": "path", "required": true, "schema": { "type": "string" } }
        ],
        "responses": {
          "200": { "description": "Redstone data" }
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
