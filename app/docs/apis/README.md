# Narrative Group Database API Specifications

This directory contains the OpenAPI specifications for the Narrative Group Database API.

## Main Specifications

- **miadi-250509-narrativegroup-complete.yml**: Complete API specification with all endpoints and operations
- **miadi-250509-narrativegroup-agent.yml**: Simplified API specification focused on agent interactions

## Usage

These specifications can be used with:

1. The Swagger UI at `/docs/apis/swagger-ui`
2. OpenAPI client generators to create API clients
3. API testing tools like Postman or Insomnia

## Authentication

All API endpoints require authentication using Bearer tokens:
- `MIADI_API_TOKEN_READER` for read operations
- `MIADI_API_TOKEN_WRITER` for write operations

## Archived Specifications

Previous versions of the API specifications are stored in the `archived_specs` directory.
