# RedStones API Endpoints - RISE Specification

**Version**: 1.0
**Document ID**: redstones-api-spec-v1.0
**Last Updated**: 2025-11-18
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)

## Overview

The RedStones API enables users to **create programmatic access** to narrative content storage and retrieval, transforming Redis key-value operations into intuitive HTTP endpoints that support both individual content management and pattern-based exploration.

## Core Creative Intent

### What Users Create Through This API

Users create **automated content workflows** and **programmatic narrative construction** by:
- **Storing narrative content** via authenticated POST requests
- **Retrieving individual RedStones** through key-based GET requests
- **Gathering pattern-based collections** using wildcard queries
- **Collecting specific subsets** via key array requests
- **Building content pipelines** that create and navigate RedStone hierarchies

### Structural Tension Dynamics

**Current Reality**: Content exists in Redis but lacks a standardized HTTP interface for programmatic access, requiring direct Redis client usage.

**Desired Outcome**: Developers and automated systems seamlessly store, retrieve, and discover RedStone content through RESTful HTTP endpoints with authentication, pattern matching, and batch operations.

**Natural Resolution**: Two complementary API routes provide complete content lifecycle management—individual key operations at `/api/redstones/[key]` and collection operations at `/api/redstones`—enabling both precise content manipulation and broad pattern-based discovery.

## Desired Outcome Definition

### For Content Creators (Automated Systems)

- **Store narrative content** programmatically with write tokens
- **Update existing RedStones** through simple POST requests
- **Receive confirmation** with timestamps for successful operations
- **Handle errors gracefully** with clear HTTP status codes

### For Content Consumers (Reading Applications)

- **Retrieve individual RedStones** by exact key
- **Gather pattern-based collections** (e.g., all `story.*` keys)
- **Collect specific key subsets** via key array requests
- **Discover content** through list operations showing available keys
- **Receive typed data** with proper JSON formatting

### For System Administrators

- **Authenticate requests** with read/write token separation
- **Monitor API usage** through timestamp logging
- **Control access scope** (read vs. write permissions)
- **Limit response sizes** to prevent overwhelming queries

## Creative Advancement Scenarios

### Scenario: Storing a New Story Chapter Programmatically

**User Intent**: Automated content management system wants to publish a new chapter to an ongoing story

**Current Structural Reality**: Content management system has Markdown text for `story.chapter3` and needs to make it accessible to readers

**Natural Progression Steps**:
1. CMS prepares Markdown content: `"# Chapter 3\n\nThe journey continues..."`
2. CMS sends POST request to `/api/redstones/story.chapter3`
3. Request includes:
   - Header: `Authorization: Bearer <ITERAX_TOKEN_WRITER>`
   - Body: `{ "value": "# Chapter 3\n\nThe journey continues..." }`
4. API extracts key from URL: "story.chapter3"
5. API validates writer token (requireWriter = true)
6. Token validation succeeds (matches ITERAX_TOKEN_WRITER)
7. API parses request body, extracts value
8. API formats Redis key: "redstones:story.chapter3"
9. API stores in Redis: `SET redstones:story.chapter3 "# Chapter 3..."`
10. API returns success:
\`\`\`json
{
  "key": "story.chapter3",
  "value": "# Chapter 3\n\nThe journey continues...",
  "timestamp": "2025-11-18T14:30:00.000Z",
  "message": "RedStone stored successfully"
}
\`\`\`
11. CMS logs successful publication
12. Readers immediately access new chapter at `/redstones/story.chapter3`

**Achieved Outcome**: Content management system creates seamless automated publishing workflow, with immediate reader availability and confirmed storage

**Supporting Features**:
- RESTful POST endpoint with key in URL path
- Writer token authentication requirement
- JSON request/response format
- Timestamp confirmation for audit trails
- Automatic key prefix handling

### Scenario: Gathering All Configuration Keys

**User Intent**: Developer wants to discover all RedStones containing configuration data

**Current Structural Reality**: Multiple configuration keys exist with pattern `config.*` but developer doesn't know exact keys

**Natural Progression Steps**:
1. Developer sends GET request to `/api/redstones?pattern=config.*&list=true`
2. Request includes:
   - Header: `Authorization: Bearer <ITERAX_TOKEN>`
   - Query params: `pattern=config.*`, `list=true`
3. API validates token (read permission sufficient)
4. API formats pattern: "redstones:config.*" (auto-prefix)
5. API queries Redis: `KEYS redstones:config.*`
6. Redis returns: `["redstones:config.api", "redstones:config.database", "redstones:config.cache"]`
7. API applies limits (default 100, scan 3000)
8. API removes prefix for display: `["config.api", "config.database", "config.cache"]`
9. API returns response:
\`\`\`json
{
  "pattern": "redstones:config.*",
  "keys": ["config.api", "config.database", "config.cache"],
  "count": 3,
  "total": 3,
  "limit": 100,
  "timestamp": "2025-11-18T14:35:00.000Z"
}
\`\`\`
10. Developer now knows all config keys
11. Developer can retrieve specific configs via individual GET requests

**Achieved Outcome**: Developer discovers all configuration keys through pattern matching without prior knowledge of exact key names, enabling systematic configuration management

**Supporting Features**:
- Pattern-based querying with wildcards
- List mode (keys only, no values)
- Automatic prefix handling
- Configurable limits
- Metadata (count, total, timestamp)

### Scenario: Collecting Specific RedStone Subset

**User Intent**: Application wants to retrieve multiple specific RedStones in one request

**Current Structural Reality**: App needs content for keys: `["intro", "about", "contact"]` for rendering a landing page

**Natural Progression Steps**:
1. App sends POST request to `/api/redstones`
2. Request includes:
   - Header: `Authorization: Bearer <ITERAX_TOKEN>`
   - Body: `{ "keys": ["intro", "about", "contact"] }`
3. API validates token (read permission)
4. API parses body, extracts keys array
5. API validates keys array exists and is non-empty
6. API iterates through keys:
   - Formats: "redstones:intro", "redstones:about", "redstones:contact"
   - Fetches from Redis: `GET redstones:intro`, etc.
7. API collects results:
\`\`\`json
{
  "items": [
    { "key": "intro", "value": "# Welcome\n\n..." },
    { "key": "about", "value": "# About Us\n\n..." },
    { "key": "contact", "value": "# Contact\n\n..." }
  ],
  "count": 3,
  "total": 3,
  "limit": 3,
  "timestamp": "2025-11-18T14:40:00.000Z"
}
\`\`\`
8. App receives all content in single response
9. App renders landing page with all sections

**Achieved Outcome**: Application retrieves multiple RedStones efficiently in one HTTP request, reducing latency and simplifying client code

**Supporting Features**:
- Batch collection via key arrays
- Single round-trip for multiple keys
- Consistent response format
- Limit controls for safety

### Scenario: Handling Authentication Failure

**User Intent**: Unauthorized client attempts to store content

**Current Structural Reality**: Client sends request without valid writer token

**Natural Progression Steps**:
1. Client sends POST to `/api/redstones/test.key`
2. Request includes:
   - Header: `Authorization: Bearer invalid-token`
   - Body: `{ "value": "test content" }`
3. API extracts Authorization header
4. API validates token with requireWriter=true
5. Token doesn't match ITERAX_TOKEN_WRITER
6. API returns 401 Unauthorized:
\`\`\`json
{
  "error": "Unauthorized",
  "message": "Writer token required for storing RedStones"
}
\`\`\`
7. Response includes header: `WWW-Authenticate: Bearer`
8. Client receives clear authentication error
9. Client can request proper credentials or switch to read operations

**Achieved Outcome**: System maintains security through clear authentication failures, guiding users toward proper authorization

**Supporting Features**:
- Bearer token validation
- Separate read/write token checking
- Clear error messages
- Standard HTTP status codes
- WWW-Authenticate header for OAuth compliance

## Technical Implementation Requirements

### API Route Architecture

**Two Complementary Routes**:

1. **Collection Operations**: `/app/api/redstones/route.ts`
   - GET: Pattern-based gathering and scanning
   - POST: Multi-key collection operations

2. **Individual Operations**: `/app/api/redstones/[key]/route.ts`
   - GET: Single key retrieval
   - POST: Single key storage/update

### Route 1: Collection Operations (`/api/redstones`)

#### GET Endpoint - Pattern Gathering

**Purpose**: Discover and retrieve RedStones matching patterns

**Request Format**:
\`\`\`http
GET /api/redstones?pattern=story.*&limit=100&scanLimit=3000&list=true
Authorization: Bearer <ITERAX_TOKEN>
\`\`\`

**Query Parameters**:
- `pattern` (optional): Glob pattern for key matching (default: "*")
- `limit` (optional): Max items to return (default: 100)
- `scanLimit` (optional): Max keys to scan (default: 3000)
- `list` (optional): If "true", return keys only without values

**Pattern Prefix Handling**:
- Auto-prefix: "story.*" → "redstones:story.*"
- Already prefixed: "redstones:story.*" → unchanged
- Ensures consistent Redis querying

**Response Format (list=true)**:
\`\`\`json
{
  "pattern": "redstones:story.*",
  "keys": ["story.intro", "story.chapter1", "story.chapter2"],
  "count": 3,
  "total": 10,
  "limit": 100,
  "timestamp": "2025-11-18T14:00:00.000Z"
}
\`\`\`

**Response Format (list=false, default)**:
\`\`\`json
{
  "pattern": "redstones:story.*",
  "items": [
    { "key": "story.intro", "value": "# Story Introduction..." },
    { "key": "story.chapter1", "value": "# Chapter 1..." },
    { "key": "story.chapter2", "value": "# Chapter 2..." }
  ],
  "count": 3,
  "scanned": 10,
  "total": 10,
  "limit": 100,
  "scanLimit": 3000,
  "timestamp": "2025-11-18T14:00:00.000Z"
}
\`\`\`

**Implementation Flow**:
1. Validate read token (either ITERAX_TOKEN or ITERAX_TOKEN_WRITER)
2. Extract query parameters
3. Add "redstones:" prefix if missing
4. Query Redis: `redis.keys(pattern)`
5. Apply scanLimit to results
6. Apply limit to final items
7. If list=true: Return keys only
8. If list=false: Fetch values with `Promise.all()`
9. Remove prefix from keys for cleaner display
10. Return JSON response with metadata

#### POST Endpoint - Key Collection

**Purpose**: Retrieve specific set of RedStones by key array

**Request Format**:
\`\`\`http
POST /api/redstones
Authorization: Bearer <ITERAX_TOKEN>
Content-Type: application/json

{
  "keys": ["intro", "about", "contact"],
  "limit": 10
}
\`\`\`

**Request Body**:
- `keys` (required): Array of RedStone keys to retrieve
- `limit` (optional): Max items to return (default: keys.length)

**Response Format**:
\`\`\`json
{
  "items": [
    { "key": "intro", "value": "..." },
    { "key": "about", "value": "..." },
    { "key": "contact", "value": "..." }
  ],
  "count": 3,
  "total": 3,
  "limit": 10,
  "timestamp": "2025-11-18T14:00:00.000Z"
}
\`\`\`

**Implementation Flow**:
1. Validate read token
2. Parse JSON body
3. Validate keys array exists and is non-empty
4. Slice to limit
5. For each key:
   - Format: "redstones:{key}"
   - Fetch: `redis.get(redisKey)`
   - Collect: `{ key, value }`
6. Return items with metadata

**Error Handling**:
- Missing keys array → 400 Bad Request
- Empty keys array → 400 Bad Request
- Invalid token → 401 Unauthorized

### Route 2: Individual Operations (`/api/redstones/[key]`)

#### GET Endpoint - Individual Retrieval

**Purpose**: Retrieve single RedStone by exact key

**Request Format**:
\`\`\`http
GET /api/redstones/story.chapter1
Authorization: Bearer <ITERAX_TOKEN>
\`\`\`

**Route Parameter**:
- `key` (string): RedStone key from URL path

**Response Format**:
\`\`\`json
{
  "key": "story.chapter1",
  "value": "# Chapter 1\n\nOnce upon a time...",
  "timestamp": "2025-11-18T14:00:00.000Z"
}
\`\`\`

**Implementation Flow**:
1. Validate read token
2. Extract key from route params
3. Validate key exists (not empty)
4. Format: "redstones:{key}"
5. Fetch: `redis.get(redisKey)`
6. If null → 404 Not Found
7. Return JSON with key, value, timestamp

**Error Handling**:
- Missing key → 400 Bad Request
- Key not found → 404 Not Found
- Invalid token → 401 Unauthorized
- Server error → 500 Internal Server Error

#### POST Endpoint - Individual Storage

**Purpose**: Create or update single RedStone

**Request Format**:
\`\`\`http
POST /api/redstones/story.chapter1
Authorization: Bearer <ITERAX_TOKEN_WRITER>
Content-Type: application/json

{
  "value": "# Chapter 1\n\nOnce upon a time..."
}
\`\`\`

**Route Parameter**:
- `key` (string): RedStone key from URL path

**Request Body**:
- `value` (any): Content to store (string, object, number, etc.)

**Response Format**:
\`\`\`json
{
  "key": "story.chapter1",
  "value": "# Chapter 1\n\nOnce upon a time...",
  "timestamp": "2025-11-18T14:00:00.000Z",
  "message": "RedStone stored successfully"
}
\`\`\`

**Implementation Flow**:
1. Validate writer token (requireWriter=true)
2. Extract key from route params
3. Validate key exists
4. Parse JSON body
5. Validate value exists in body
6. Format: "redstones:{key}"
7. Store: `redis.set(redisKey, body.value)`
8. Return confirmation with timestamp

**Error Handling**:
- Missing writer token → 401 Unauthorized
- Missing key → 400 Bad Request
- Missing value → 400 Bad Request
- Server error → 500 Internal Server Error

### Authentication System

#### Token Validation Function

\`\`\`typescript
function validateToken(
  request: Request,
  requireWriter: boolean = false
): boolean
\`\`\`

**Logic**:
1. Extract Authorization header
2. Check format: `Bearer <token>`
3. Extract token (substring after "Bearer ")
4. If requireWriter=true:
   - Check: token === ITERAX_TOKEN_WRITER
5. If requireWriter=false:
   - Check: token === ITERAX_TOKEN OR token === ITERAX_TOKEN_WRITER
6. Return boolean result

**Token Types**:
- **Read Token** (`ITERAX_TOKEN`): Read-only operations
- **Write Token** (`ITERAX_TOKEN_WRITER`): Read and write operations

**Environment Variables**:
- `ITERAX_TOKEN` - Read-only token
- `ITERAX_TOKEN_WRITER` - Full access token

#### Authorization Flow

**Read Operations** (GET requests):
- Accept: ITERAX_TOKEN OR ITERAX_TOKEN_WRITER
- Rationale: Writers can also read

**Write Operations** (POST requests to /[key]):
- Accept: ITERAX_TOKEN_WRITER only
- Rationale: Prevent unauthorized content modification

**401 Response Format**:
\`\`\`json
{
  "error": "Unauthorized",
  "message": "Invalid or missing authentication token"
}
\`\`\`

**Headers**:
- `Content-Type: application/json`
- `WWW-Authenticate: Bearer` (standard OAuth header)

### Key Formatting Utilities

#### formatRedstoneKey Function

\`\`\`typescript
function formatRedstoneKey(key: string): string {
  // URL decode (handles %20, etc.)
  const decodedKey = decodeURIComponent(key)

  // Remove existing prefix (prevent double prefixing)
  const cleanKey = decodedKey.replace(/^redstones:/, "")

  // Add canonical prefix
  return `redstones:${cleanKey}`
}
\`\`\`

**Usage**:
- All GET/POST operations
- Ensures consistent Redis key format
- Handles URL encoding issues
- Prevents double prefixing bugs

### Error Response Formats

**400 Bad Request**:
\`\`\`json
{
  "error": "Missing key parameter",
  "message": "Please provide a RedStone key in the URL path"
}
\`\`\`

**401 Unauthorized**:
\`\`\`json
{
  "error": "Unauthorized",
  "message": "Writer token required for storing RedStones"
}
\`\`\`

**404 Not Found**:
\`\`\`json
{
  "error": "RedStone not found",
  "message": "No RedStone found for key: story.missing"
}
\`\`\`

**500 Internal Server Error**:
\`\`\`json
{
  "error": "Internal server error",
  "message": "An error occurred while fetching the RedStone"
}
\`\`\`

**All Errors Include**:
- Status code (400, 401, 404, 500)
- Content-Type: application/json
- Descriptive error and message fields
- Console logging for debugging

### Redis Client Configuration

**Initialization**:
\`\`\`typescript
import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN
})
\`\`\`

**Environment Variables Required**:
- `KV_REST_API_URL` - Upstash Redis REST endpoint
- `KV_REST_API_TOKEN` - Upstash authentication token

**Operations Used**:
- `redis.get(key)` - Retrieve single value
- `redis.set(key, value)` - Store single value
- `redis.keys(pattern)` - Pattern-based key discovery

## Supporting Structures

### How This API Enables Natural Progression

1. **RESTful Design**: Intuitive URL structure mirrors mental model
2. **Token Separation**: Read/write permissions support different use cases
3. **Batch Operations**: Reduce HTTP overhead for multi-key access
4. **Pattern Matching**: Enable discovery without exact key knowledge
5. **Consistent Responses**: Predictable JSON structure simplifies clients
6. **Clear Errors**: HTTP status codes guide troubleshooting

### Advancing vs Oscillating Patterns

**Advancing** (what this API creates):
- Single request retrieves needed data (no round-trips)
- Pattern matching discovers keys without guessing
- Batch collection eliminates sequential fetches
- Clear errors prevent trial-and-error debugging
- Timestamps enable audit trails and caching

**Not Oscillating** (patterns avoided):
- No authentication ambiguity (clear token requirements)
- No mode switching (routes map to operations)
- No manual key enumeration (pattern matching)
- No nested requests (batch operations)
- No unclear errors (specific messages)

### Structural Relationships Ensuring Desired Outcomes

1. **URL Structure → Intent**: Path clearly indicates operation type
2. **HTTP Method → Action**: GET=read, POST=write/collect
3. **Token → Permission**: Bearer token determines capability
4. **Pattern → Discovery**: Wildcards enable exploration
5. **Batch → Efficiency**: Arrays reduce network overhead

## Quality Criteria Validation

- ✅ **Creating Focus**: Emphasizes programmatic content creation and discovery
- ✅ **Structural Dynamics**: RESTful design naturally maps to user intent
- ✅ **Advancing Patterns**: Batch operations and patterns enable efficient workflows
- ✅ **Desired Outcomes**: Clear focus on automated content management
- ✅ **Natural Progression**: API design flows from simple to complex operations

## Anti-Patterns Avoided

- ❌ No forced connection thinking: "Bridges gap between Redis and HTTP"
- ❌ No reactive approach: "Eliminates difficulty of database access"
- ❌ No force-based language: "Developers must include tokens..."
- ❌ No oscillating patterns: No trial-and-error authentication
- ❌ No traditional BDD: Using Creative Advancement Scenarios

## Integration Points

### Referenced Specifications

- **[RedStones Page Component](./01-redstones-page.spec.md)** - Consumes content served by this API
- **[RedStones Master Spec](./00-redstones-master.spec.md)** - Overall system architecture
- **Memory System** - Underlying Redis storage layer

### Related Systems

- **Cluster Search API**: Similar pattern matching capabilities
- **Lattices API**: Similar authentication and storage patterns
- **Memory API**: Shared Redis client and validation functions

### Data Flow

**Incoming**:
- HTTP requests (GET/POST)
- Authorization headers (Bearer tokens)
- URL parameters (keys)
- Query parameters (pattern, limit, list)
- JSON request bodies (value, keys arrays)

**Outgoing**:
- JSON responses (items, keys, metadata)
- HTTP status codes (200, 400, 401, 404, 500)
- WWW-Authenticate headers
- Timestamps (ISO 8601 format)

## Success Validation

The RedStones API succeeds when:

1. **Content stores successfully** with write token authentication
2. **Retrieval is immediate** for existing keys
3. **Pattern matching discovers** related keys efficiently
4. **Batch operations reduce** network round-trips
5. **Errors are clear** with proper HTTP status codes
6. **Authentication is secure** with token validation
7. **Responses are consistent** with predictable JSON structure
8. **Timestamps enable** audit trails and debugging

## Future Enhancement Opportunities

While maintaining structural advancement patterns:

- **TTL support**: Expiring RedStones for temporary content
- **Conditional updates**: ETag-based optimistic locking
- **Partial updates**: PATCH for modifying specific fields
- **Bulk storage**: POST array for multi-key writes
- **Metadata retrieval**: HEAD requests for existence checks
- **Content-Type negotiation**: XML, YAML response formats
- **Rate limiting**: Prevent API abuse
- **Pagination**: Cursor-based for large result sets
- **Webhooks**: Notify on content changes
- **GraphQL endpoint**: Complex query capabilities

All enhancements must preserve:
- Advancing (not oscillating) request patterns
- Natural progression through operations
- Creative orientation (what users build)
- Structural tension resolution

---

**Framework**: RISE v1.0 (Reverse-engineer → Intent-extract → Specify → Export)
**Compliance**: LLMS-txt Standard v1.0
**Autonomy**: Codebase-agnostic, sufficient for independent implementation
**Purpose**: Enable programmatic content creation and discovery through RESTful HTTP endpoints
