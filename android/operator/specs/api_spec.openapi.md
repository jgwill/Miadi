# Miadi Operator API Specification

```json
{
  "openapi": "3.0.0",
  "info": {
    "title": "Miadi Operator API Spec",
    "version": "2.0.0",
    "description": "Endpoints required for the Operator role to manage agent session lifecycles and trigger Upstash workflows."
  },
  "servers": [
    {
      "url": "https://your-miadi-instance.com",
      "description": "Dynamic base server URL set in Android preferences"
    }
  ],
  "paths": {
    "/api/session/list": {
      "get": {
        "summary": "List active agent sessions",
        "operationId": "listSessions",
        "parameters": [
          { "name": "userId", "in": "query", "schema": { "type": "string" } },
          { "name": "limit", "in": "query", "schema": { "type": "integer", "default": 10 } },
          { "name": "offset", "in": "query", "schema": { "type": "integer", "default": 0 } }
        ],
        "responses": {
          "200": { "description": "List of sessions" }
        }
      }
    },
    "/api/session/start": {
      "post": {
        "summary": "Start or restore a session",
        "operationId": "startSession",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["persona", "mode"],
                "properties": {
                  "persona": { "type": "string", "example": "miette" },
                  "mode": { "type": "string", "example": "storyteller" },
                  "sessionId": { "type": "string" },
                  "userId": { "type": "string" },
                  "contextOverrides": { "type": "array", "items": { "type": "object" } }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Session started successfully" }
        }
      }
    },
    "/api/session/end": {
      "post": {
        "summary": "End an agent session",
        "operationId": "endSession",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["sessionId"],
                "properties": {
                  "sessionId": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Session ended successfully" }
        }
      }
    },
    "/api/session/switch-mode": {
      "post": {
        "summary": "Switch operational mode in session",
        "operationId": "switchMode",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["sessionId", "mode"],
                "properties": {
                  "sessionId": { "type": "string" },
                  "mode": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Mode updated successfully" }
        }
      }
    },
    "/api/session/switch-persona": {
      "post": {
        "summary": "Switch persona in session",
        "operationId": "switchPersona",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["sessionId", "persona"],
                "properties": {
                  "sessionId": { "type": "string" },
                  "persona": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Persona updated successfully" }
        }
      }
    },
    "/api/session/content": {
      "post": {
        "summary": "Save session content notes",
        "operationId": "saveSessionContent",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["sessionId", "contentKey", "content"],
                "properties": {
                  "sessionId": { "type": "string" },
                  "contentKey": { "type": "string" },
                  "content": { "type": "string" },
                  "ttl": { "type": "integer" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Content saved successfully" }
        }
      }
    },
    "/api/workflow": {
      "post": {
        "summary": "Trigger a workflow run via QStash client",
        "operationId": "triggerWorkflow",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["url"],
                "properties": {
                  "url": { "type": "string", "example": "https://your-miadi-instance.com/api/workflow/engine" },
                  "body": { "type": "object" },
                  "headers": { "type": "object" },
                  "retries": { "type": "integer", "default": 3 }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Workflow run started successfully" }
        }
      }
    },
    "/api/workflow/webhook": {
      "post": {
        "summary": "Simulate/trigger GitHub Webhook ingestion",
        "operationId": "simulateGithubWebhook",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object"
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Webhook simulated successfully" }
        }
      }
    },
    "/api/workflow/smswebhook": {
      "post": {
        "summary": "Simulate/trigger SMS Webhook ingestion",
        "operationId": "simulateSmsWebhook",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object"
              }
            }
          }
        },
        "responses": {
          "200": { "description": "SMS webhook simulated successfully" }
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
