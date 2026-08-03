"use client"

import { useEffect, useState } from "react"
import SwaggerUI from "swagger-ui-react"
import "swagger-ui-react/swagger-ui.css"
import * as yaml from "js-yaml"

export default function SwaggerUIPage() {
  const [isClient, setIsClient] = useState(false)

  useEffect(() => {
    setIsClient(true)
  }, [])

  // Embed the OpenAPI spec directly instead of loading from URL
  const openApiSpec = `
openapi: 3.1.0
info:
  title: EdgeHub API
  description: |
    API for EdgeHub system providing Redis memory operations, workflow management, and GitHub webhook integration.
    
    This API allows agents and applications to:
    - Store and retrieve data from Redis
    - Manage workflows and events
    - Process GitHub webhooks
    - Configure and use AI models
  version: '2.5.0'
  contact:
    name: Mia
    url: https://edgehub.click
servers:
  - url: https://edgehub.click
    description: Production server
  - url: https://localhost:3000
    description: Local development server
security:
  - BearerAuth: []

paths:
  /api/memory:
    get:
      summary: Retrieve a value from Redis
      description: Get a value from Redis by key
      operationId: getMemory
      parameters:
        - name: key
          in: query
          description: The Redis key to retrieve
          required: true
          schema:
            type: string
        - name: list
          in: query
          description: Set to 'true' to list all keys (requires writer token)
          required: false
          schema:
            type: string
            enum: ['true', 'false']
      security:
        - BearerAuth: []
      responses:
        '200':
          description: Successful operation
          content:
            application/json:
              schema:
                oneOf:
                  - $ref: '#/components/schemas/MemoryResponse'
                  - $ref: '#/components/schemas/KeyListResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '404':
          $ref: '#/components/responses/NotFound'
        '500':
          $ref: '#/components/responses/ServerError'
    post:
      summary: Store a value in Redis
      description: Store a key-value pair in Redis
      operationId: storeMemory
      security:
        - BearerAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/MemoryRequest'
      responses:
        '200':
          description: Value stored successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/MemoryStoreResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '500':
          $ref: '#/components/responses/ServerError'

  /api/memory/meta:
    get:
      summary: Get metadata about a Redis key
      description: Retrieve metadata about a key without fetching its full value
      operationId: getMemoryMeta
      parameters:
        - name: key
          in: query
          description: The Redis key to check
          required: true
          schema:
            type: string
      security:
        - BearerAuth: []
      responses:
        '200':
          description: Key metadata
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/KeyMetadataResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '404':
          $ref: '#/components/responses/NotFound'
        '500':
          $ref: '#/components/responses/ServerError'

  /api/redstones/{key}:
    parameters:
      - name: key
        in: path
        description: The RedStone key
        required: true
        schema:
          type: string
    get:
      summary: Get a RedStone
      description: Retrieve a RedStone by key
      operationId: getRedStone
      security:
        - BearerAuth: []
      responses:
        '200':
          description: RedStone retrieved successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RedStoneResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '404':
          $ref: '#/components/responses/NotFound'
        '500':
          $ref: '#/components/responses/ServerError'
    post:
      summary: Store a RedStone
      description: Create or update a RedStone
      operationId: storeRedStone
      security:
        - BearerAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/RedStoneRequest'
      responses:
        '200':
          description: RedStone stored successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RedStoneStoreResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '500':
          $ref: '#/components/responses/ServerError'

  /api/workflow:
    get:
      summary: Check workflow status
      description: Get information about a workflow run
      operationId: getWorkflowStatus
      parameters:
        - name: workflowRunId
          in: query
          description: Workflow run ID
          required: true
          schema:
            type: string
      security:
        - BearerAuth: []
      responses:
        '200':
          description: Workflow run information
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WorkflowStatusResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '404':
          description: Workflow run not found
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
        '500':
          $ref: '#/components/responses/ServerError'
    post:
      summary: Trigger a workflow
      description: Start a new workflow run
      operationId: triggerWorkflow
      security:
        - BearerAuth: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WorkflowTriggerRequest'
      responses:
        '200':
          description: Workflow triggered successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WorkflowTriggerResponse'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '500':
          $ref: '#/components/responses/ServerError'

components:
  securitySchemes:
    BearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: |
        Use either the reader token (MIADI_API_TOKEN_READER) for read operations or the writer token (MIADI_API_TOKEN_WRITER) for write operations.
        
        Format: \`Bearer YOUR_TOKEN\`

  schemas:
    MemoryRequest:
      type: object
      required:
        - key
        - value
      properties:
        key:
          type: string
          description: Redis key
        value:
          type: object
          description: Value to store
          nullable: true
      example:
        key: "user:123"
        value: {"name": "John Doe", "email": "john@example.com"}

    MemoryResponse:
      type: object
      properties:
        key:
          type: string
          description: Redis key
        value:
          type: object
          description: Retrieved value
          nullable: true
        timestamp:
          type: string
          format: date-time
          description: Timestamp of the operation
      example:
        key: "user:123"
        value: {"name": "John Doe", "email": "john@example.com"}
        timestamp: "2023-04-01T12:34:56.789Z"

    WorkflowTriggerRequest:
      type: object
      required:
        - url
      properties:
        url:
          type: string
          description: Workflow endpoint URL
        body:
          type: object
          description: Workflow payload
        headers:
          type: object
          description: Optional headers
        workflowRunId:
          type: string
          description: Custom workflow run ID
        retries:
          type: integer
          description: Number of retries
          default: 3
        metadata:
          type: object
          description: Additional metadata
      example:
        url: "https://example.com/workflow"
        body: {
          "task": "process_data",
          "data": {"id": 123, "type": "user"}
        }
        headers: {
          "Content-Type": "application/json"
        }
        retries: 3
        metadata: {
          "agent": "data-processor",
          "priority": "high"
        }

    ErrorResponse:
      type: object
      properties:
        error:
          type: string
          description: Error type
        message:
          type: string
          description: Error message
        details:
          type: string
          description: Additional error details
      example:
        error: "Bad Request"
        message: "Missing required parameter"

  responses:
    BadRequest:
      description: Bad request
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/ErrorResponse'
          example:
            error: "Bad Request"
            message: "Missing required parameter"

    Unauthorized:
      description: Unauthorized
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/ErrorResponse'
          example:
            error: "Unauthorized"
            message: "Invalid or missing authentication token"

    NotFound:
      description: Not found
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/ErrorResponse'
          example:
            error: "Not Found"
            message: "Resource not found"

    ServerError:
      description: Internal server error
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/ErrorResponse'
          example:
            error: "Internal server error"
            message: "An unexpected error occurred"
`

  if (!isClient) {
    return (
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-4">EdgeHub API Documentation</h1>
        <div className="animate-pulse bg-gray-200 h-[600px] rounded-md"></div>
      </div>
    )
  }

  // Parse the YAML string to a JavaScript object
  const spec = yaml.load(openApiSpec)

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-4">EdgeHub API Documentation</h1>
      <p className="mb-4">
        This interactive documentation allows you to explore the EdgeHub API endpoints, understand their parameters, and
        see example requests and responses.
      </p>
      <div className="bg-white p-4 rounded-md shadow">
        <SwaggerUI spec={spec} />
      </div>
    </div>
  )
}
