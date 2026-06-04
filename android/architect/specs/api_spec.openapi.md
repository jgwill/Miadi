# Miadi Architect API Specification

```json
{
  "openapi": "3.0.0",
  "info": {
    "title": "Miadi Architect API Spec",
    "version": "2.0.0",
    "description": "Endpoints required for the Architect role (Mia) to monitor system health, forge state, and STC workspaces."
  },
  "servers": [
    {
      "url": "https://your-miadi-instance.com",
      "description": "Dynamic base server URL set in Android preferences"
    }
  ],
  "paths": {
    "/api/health": {
      "get": {
        "summary": "Retrieve system health and enabled features",
        "operationId": "getHealth",
        "responses": {
          "200": {
            "description": "Health status response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "status": { "type": "string", "example": "healthy" },
                    "timestamp": { "type": "string", "format": "date-time" },
                    "version": { "type": "string", "example": "2.0" },
                    "features": {
                      "type": "object",
                      "additionalProperties": { "type": "boolean" }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/forge-state": {
      "get": {
        "summary": "Retrieve the current state of the forge",
        "operationId": "getForgeState",
        "security": [{ "bearerAuth": [] }],
        "responses": {
          "200": {
            "description": "Forge state retrieval success",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "isOpen": { "type": "boolean" },
                    "timestamp": { "type": "string", "format": "date-time" }
                  }
                }
              }
            }
          },
          "401": { "description": "Unauthorized token" }
        }
      },
      "post": {
        "summary": "Update/Toggle the forge state",
        "operationId": "postForgeState",
        "security": [{ "bearerAuth": [] }],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["state"],
                "properties": {
                  "state": { "type": "boolean", "description": "True to open, false to close the forge." }
                }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Forge state updated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "isOpen": { "type": "boolean" },
                    "timestamp": { "type": "string", "format": "date-time" },
                    "message": { "type": "string" }
                  }
                }
              }
            }
          },
          "401": { "description": "Unauthorized token" }
        }
      }
    },
    "/api/stc/workspaces": {
      "get": {
        "summary": "List all active STC workspaces or resolve a specific one",
        "operationId": "listWorkspaces",
        "parameters": [
          {
            "name": "repository",
            "in": "query",
            "required": false,
            "description": "Resolve a specific repository path",
            "schema": { "type": "string" }
          }
        ],
        "responses": {
          "200": {
            "description": "Workspaces listed or resolved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": { "type": "boolean" },
                    "count": { "type": "integer" },
                    "workspaces": {
                      "type": "array",
                      "items": {
                        "type": "object",
                        "properties": {
                          "id": { "type": "string" },
                          "repository": { "type": "string" },
                          "localPath": { "type": "string" },
                          "description": { "type": "string" },
                          "createdAt": { "type": "string", "format": "date-time" },
                          "updatedAt": { "type": "string", "format": "date-time" }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      "post": {
        "summary": "Create or update an STC workspace mapping",
        "operationId": "createWorkspace",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["repository", "localPath"],
                "properties": {
                  "id": { "type": "string" },
                  "repository": { "type": "string", "example": "jgwill/Miadi" },
                  "localPath": { "type": "string", "example": "/src/Miadi" },
                  "description": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Workspace saved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": { "type": "boolean" },
                    "message": { "type": "string" },
                    "workspace": { "type": "object" }
                  }
                }
              }
            }
          }
        }
      },
      "delete": {
        "summary": "Delete a registered workspace mapping",
        "operationId": "deleteWorkspace",
        "parameters": [
          {
            "name": "id",
            "in": "query",
            "required": true,
            "description": "The workspace ID or repository name to delete",
            "schema": { "type": "string" }
          }
        ],
        "responses": {
          "200": {
            "description": "Workspace deleted successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "success": { "type": "boolean" },
                    "message": { "type": "string" },
                    "id": { "type": "string" }
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/glyph-map": {
      "get": {
        "summary": "Retrieve the glyph representation mappings",
        "operationId": "getGlyphMap",
        "responses": {
          "200": {
            "description": "Glyph mappings JSON data"
          }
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
