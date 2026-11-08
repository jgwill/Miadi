# Miadi Storyteller API Specification

```json
{
  "openapi": "3.0.0",
  "info": {
    "title": "Miadi Storyteller API Spec",
    "version": "2.0.0",
    "description": "Endpoints required for the Storyteller role (Miette) to generate stories, outline sessions, perform voice rendering, retrieve live monitor states, and write ceremonial diaries."
  },
  "servers": [
    {
      "url": "https://your-miadi-instance.com",
      "description": "Dynamic base server URL set in Android preferences"
    }
  ],
  "paths": {
    "/api/storytelling": {
      "get": {
        "summary": "Retrieve story context",
        "operationId": "getStoryContext",
        "parameters": [
          {
            "name": "context",
            "in": "query",
            "required": true,
            "description": "The topic or keyword to search for context",
            "schema": { "type": "string" }
          }
        ],
        "responses": {
          "200": { "description": "Context retrieved successfully" }
        }
      },
      "post": {
        "summary": "Perform a storytelling action (begin, close, outline, generate)",
        "operationId": "postStorytelling",
        "parameters": [
          {
            "name": "action",
            "in": "query",
            "required": false,
            "description": "Action type: outline, begin, close. Omit for full story generation.",
            "schema": { "type": "string", "enum": ["outline", "begin", "close"] }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "topic": { "type": "string" },
                  "intention": { "type": "string" },
                  "context": { "type": "string" },
                  "style": { "type": "string", "enum": ["narrative", "technical", "reflective", "ceremonial"] },
                  "length": { "type": "string", "enum": ["short", "medium", "long"] },
                  "participant": { "type": "string" },
                  "agent": { "type": "string" },
                  "sessionId": { "type": "string" },
                  "reflection": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Storytelling action successful" }
        }
      }
    },
    "/api/narrative-performance": {
      "get": {
        "summary": "Retrieve a performance session",
        "operationId": "getPerformanceSession",
        "parameters": [
          {
            "name": "sessionId",
            "in": "query",
            "required": true,
            "description": "The performance session ID",
            "schema": { "type": "string" }
          }
        ],
        "responses": {
          "200": { "description": "Performance session details" }
        }
      },
      "post": {
        "summary": "Create a performance session",
        "operationId": "createPerformanceSession",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "narrativeKey": { "type": "string" },
                  "narrativeContent": { "type": "string" },
                  "agentSessionId": { "type": "string" },
                  "mode": { "type": "string", "example": "emotional_storytelling" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Performance session created successfully" }
        }
      }
    },
    "/api/narrative-performance/generate-audio": {
      "post": {
        "summary": "Render narrative text to audio using TTS",
        "operationId": "generateAudio",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": ["sessionId", "narrativeText"],
                "properties": {
                  "sessionId": { "type": "string" },
                  "narrativeText": { "type": "string" },
                  "voiceProfile": { "type": "string", "enum": ["mia", "miette", "resonova", "seraphine", "default"] },
                  "customSettings": {
                    "type": "object",
                    "properties": {
                      "speakingRate": { "type": "number" },
                      "pitch": { "type": "number" },
                      "volumeGain": { "type": "number" }
                    }
                  }
                }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Audio generation completed/in-progress status",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "audioId": { "type": "string" },
                    "status": { "type": "string", "example": "completed" },
                    "audioUrl": { "type": "string", "example": "/audio/generated/abc.mp3" },
                    "duration": { "type": "number" },
                    "fileSize": { "type": "number" }
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/live-story-monitor/scene": {
      "post": {
        "summary": "Generate an immersive scene read from one perspective",
        "operationId": "generateMonitorScene",
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "perspective": { "type": "string", "enum": ["ENGINEER", "CEREMONY", "STORY_ENGINE"] },
                  "universe": { "type": "string", "enum": ["ENGINEER", "CEREMONY", "STORY_ENGINE"], "deprecated": true, "description": "Accepted alias of perspective" },
                  "context": { "type": "array", "items": { "type": "object" } },
                  "previousSceneId": { "type": "string" }
                }
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Monitor scene generated successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "title": { "type": "string" },
                    "narrativeText": { "type": "string" },
                    "tensionLevel": { "type": "integer" }
                  }
                }
              }
            }
          }
        }
      }
    },
    "/api/ceremonial-diary": {
      "get": {
        "summary": "Query diary entries or statistics",
        "operationId": "queryDiary",
        "parameters": [
          { "name": "stats", "in": "query", "schema": { "type": "boolean" } },
          { "name": "export", "in": "query", "schema": { "type": "string" } },
          { "name": "participant", "in": "query", "schema": { "type": "string" } }
        ],
        "responses": {
          "200": { "description": "Diary queries returned successfully" }
        }
      },
      "post": {
        "summary": "Create a new ceremonial diary entry",
        "operationId": "createDiaryEntry",
        "parameters": [
          { "name": "action", "in": "query", "required": false, "schema": { "type": "string", "enum": ["intention", "reflection", "walking"] } }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "content": { "type": "string" },
                  "intention": { "type": "string" },
                  "reflection": { "type": "string" },
                  "participant": { "type": "string" },
                  "phase": { "type": "string", "enum": ["Miigwechiwendam", "Nindokendaan", "Ningwaab", "Nindoodam", "Migwech"] },
                  "entryType": { "type": "string" },
                  "agent": { "type": "string" },
                  "location": {
                    "type": "object",
                    "properties": {
                      "lat": { "type": "number" },
                      "lon": { "type": "number" },
                      "name": { "type": "string" }
                    }
                  },
                  "metadata": { "type": "object" }
                }
              }
            }
          }
        },
        "responses": {
          "200": { "description": "Diary entry created successfully" }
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
