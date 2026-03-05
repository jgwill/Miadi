# Cluster Search API Specification

**Version**: 1.0
**Component**: Cluster Search Backend Services
**Routes**: `/api/cluster/search`, `/api/cluster/view-key`
**Framework**: RISE Phase 2 (Intent Refinement)

## Desired Outcome Definition

### What This API Enables Users to Create

The Cluster Search API enables users to **create discovery pathways** and **access key content** by:
- **Retrieving keys matching patterns** for visual clustering
- **Fetching key values** for detailed inspection
- **Searching by glyphs and text** seamlessly
- **Accessing type-aware data** (strings, JSON, lists, sets)

### How Systems Know They've Achieved This Outcome

- Search requests return complete, relevant key lists
- Key content requests return properly typed data
- Glyph-based searches match semantic patterns
- Authentication protects sensitive data access
- Errors provide clear, actionable guidance
- Response times support fluid user experience

### What Makes This Outcome Valuable

- **Secure access** to Redis data through authenticated endpoints
- **Type-aware retrieval** preserves data structure integrity
- **Glyph pattern matching** enables semantic search
- **Clear error handling** guides troubleshooting
- **Predictable responses** enable reliable client implementations

## Structural Tension Analysis

### Current Structural Reality

- Redis contains thousands of keys as flat strings
- Key values have different types (string, hash, list, set, zset)
- Direct Redis access from client is security risk
- Users need authenticated, type-aware access
- Glyph searches require special pattern handling

### Desired Structural State

- API provides secure, authenticated access layer
- Type detection returns values in appropriate format
- Search handles both text and glyph patterns
- Responses include metadata for client decisions
- Errors communicate issues clearly
- Performance supports real-time exploration

### How Tension Naturally Progresses Toward Desired State

The API creates progression through:
1. **Authentication barrier**: Token validation protects data access
2. **Pattern matching**: Wildcard search finds relevant keys
3. **Type detection**: Smart retrieval preserves data structure
4. **Error clarity**: Specific error messages guide resolution
5. **Structured responses**: Consistent JSON format enables client logic

## Creative Advancement Scenarios

### Scenario: User Discovers Configuration Keys

**User Intent**: Find all cache-related configuration keys

**Current Structural Reality**: User types "cache" in cluster search interface

**Natural Progression Steps**:
1. Client sends GET `/api/cluster/search?term=cache`
2. API validates authentication token
3. Searches Redis for pattern `*cache*`
4. Returns array of matching keys: `["db:cache:ttl", "api:cache:enabled", ...]`
5. Client renders cluster visualization
6. User sees all cache configuration keys grouped visually

**Achieved Outcome**: User discovers complete cache configuration landscape through secure, type-aware API access

**Supporting Features**:
- Token-based authentication
- Wildcard pattern matching
- Sorted key lists for consistency
- Error handling for auth failures

### Scenario: User Inspects Key Content with Type Preservation

**User Intent**: View the contents of a JSON-structured configuration key

**Current Structural Reality**: User clicks "view" icon on `config:database` key in cluster view

**Natural Progression Steps**:
1. Client sends GET `/api/cluster/view-key?key=config:database` with auth token
2. API validates authentication
3. Calls smartGet(redis, "config:database")
4. smartGet detects key type (hash/JSON)
5. Retrieves and parses value appropriately
6. Returns: `{ key, type: "hash", value: {...}, timestamp }`
7. Client displays formatted JSON in modal overlay

**Achieved Outcome**: User sees properly structured configuration data, preserving original format and enabling comprehension

**Supporting Features**:
- Type-aware smartGet function
- JSON parsing for structured data
- Timestamp metadata for cache/freshness
- Error handling for missing keys

### Scenario: User Searches by Glyph Patterns

**User Intent**: Find all keys tagged with creative persona glyph 🎨

**Current Structural Reality**: User selects 🎨 glyph and searches

**Natural Progression Steps**:
1. Client sends GET `/api/cluster/search?term=🎨` with auth token
2. API validates authentication
3. Detects glyph characters in search term
4. Calls getGlyphPatterns([🎨]) to get associated patterns
5. Scans keys using scanKeys function with glyph term
6. Returns keys containing 🎨: `["persona:🎨", "mode:🎨:creative", ...]`
7. Client visualizes glyph-tagged keys

**Achieved Outcome**: User discovers semantically related keys through symbolic search, creating intuitive navigation pathway

**Supporting Features**:
- Glyph detection via regex
- Pattern mapping from glyph library
- scanKeys function for efficient retrieval
- Unicode handling in URLs and responses

## Supporting Structures

### API Endpoints

#### 1. Search Endpoint

**Route**: `GET /api/cluster/search`

**Purpose**: Retrieve keys matching text or glyph patterns

**Query Parameters**:
- `term` (required): Search pattern (text or glyphs)

**Authentication**: Bearer token (ITERAX_TOKEN or ITERAX_TOKEN_WRITER)

**Response Format**:
\`\`\`json
{
  "keys": ["key1", "key2", "key3", ...]
}
\`\`\`

**Error Responses**:
\`\`\`json
// Missing authentication
{
  "error": "Unauthorized",
  "message": "Invalid or missing authentication token"
}
Status: 401

// Missing term parameter
{
  "error": "Search term is required"
}
Status: 400

// Server error
{
  "error": "Failed to search keys"
}
Status: 500
\`\`\`

#### 2. View Key Endpoint

**Route**: `GET /api/cluster/view-key`

**Purpose**: Retrieve type-aware content of a specific key

**Query Parameters**:
- `key` (required): Full key name to retrieve

**Authentication**: Bearer token (ITERAX_TOKEN or ITERAX_TOKEN_WRITER)

**Response Format**:
\`\`\`json
{
  "key": "config:database",
  "type": "hash",
  "value": { "host": "localhost", "port": 5432 },
  "timestamp": "2025-11-15T10:30:00.000Z"
}
\`\`\`

**Error Responses**:
\`\`\`json
// Missing authentication
{
  "error": "Unauthorized",
  "message": "Invalid or missing authentication token"
}
Status: 401
Headers: { "WWW-Authenticate": "Bearer" }

// Missing key parameter
{
  "error": "Missing key parameter",
  "message": "Please provide a key parameter in the URL"
}
Status: 400

// Key not found
{
  "error": "Key not found",
  "message": "No value found for key: config:database"
}
Status: 404

// Server error
{
  "error": "Internal server error",
  "message": "An error occurred while accessing Redis"
}
Status: 500
\`\`\`

### Authentication System

**Token Validation Function**:
\`\`\`typescript
function validateToken(request: Request): boolean {
  const authHeader = request.headers.get("Authorization")

  // Check header format
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false
  }

  // Extract token
  const token = authHeader.substring(7) // Remove "Bearer "

  // Validate against environment variables
  return token === process.env.ITERAX_TOKEN ||
         token === process.env.ITERAX_TOKEN_WRITER
}
\`\`\`

**Usage Pattern**:
\`\`\`typescript
export async function GET(request: Request) {
  // Validate first
  if (!validateToken(request)) {
    return NextResponse.json(
      {
        error: "Unauthorized",
        message: "Invalid or missing authentication token"
      },
      { status: 401 }
    )
  }

  // Proceed with request handling
  // ...
}
\`\`\`

**Client-Side Integration**:
\`\`\`typescript
import { authenticatedFetch } from '@/lib/client-auth'

// Client uses helper that includes token
const response = await authenticatedFetch(
  `/api/cluster/view-key?key=${encodeURIComponent(key)}`
)
\`\`\`

### Type-Aware Data Retrieval

**smartGet Function** (`lib/redis-smart.ts`):
\`\`\`typescript
async function smartGet(redis: Redis, key: string) {
  // Determine key type
  const type = await redis.type(key)

  let value
  switch(type) {
    case 'string':
      value = await redis.get(key)
      // Try to parse as JSON
      try {
        value = JSON.parse(value)
      } catch {
        // Keep as string if not JSON
      }
      break

    case 'hash':
      value = await redis.hgetall(key)
      break

    case 'list':
      value = await redis.lrange(key, 0, -1)
      break

    case 'set':
      value = await redis.smembers(key)
      break

    case 'zset':
      value = await redis.zrange(key, 0, -1, { withScores: true })
      break

    default:
      value = null
  }

  return { type, value }
}
\`\`\`

### Glyph Search Processing

**Glyph Detection**:
\`\`\`typescript
// Regex matches emoji and unicode symbols
const glyphRegex = /[\p{Emoji_Presentation}\p{Emoji}\u{FE0F}\u{1F3FB}-\u{1F3FF}]/gu
const glyphs = term.match(glyphRegex) || []
\`\`\`

**Pattern Matching**:
\`\`\`typescript
if (glyphs.length > 0) {
  // Get patterns associated with glyphs
  const patterns = getGlyphPatterns(glyphs)

  // Scan for keys matching patterns or original term
  const scannedKeys = await scanKeys(term)

  // Deduplicate results
  keys = [...new Set(scannedKeys)]
} else {
  // Regular text search
  keys = await scanKeys(term)
}
\`\`\`

**scanKeys Function** (lib/scan-subkeys.ts):
\`\`\`typescript
async function scanKeys(pattern: string): Promise<string[]> {
  // Uses Redis SCAN for efficient key retrieval
  // Handles pagination automatically
  // Returns array of matching keys
}
\`\`\`

### Redis Client Initialization

**Connection Setup**:
\`\`\`typescript
import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
})
\`\`\`

**Environment Variables Required**:
- `KV_REST_API_URL`: Upstash Redis REST URL
- `KV_REST_API_TOKEN`: Upstash Redis REST token
- `ITERAX_TOKEN`: Read token for API authentication
- `ITERAX_TOKEN_WRITER`: Write token for API authentication

## How Features Support Advancing Rather Than Oscillating Patterns

**Advancing**:
- Single authenticated request retrieves complete key list
- Type-aware retrieval returns usable data structure immediately
- Glyph searches return semantic matches without iteration
- Clear errors guide resolution without guessing
- Sorted results provide consistent ordering

**Not Oscillating**:
- No pagination requiring multiple requests
- No type detection needed client-side (server handles)
- No trial-and-error authentication (clear token validation)
- No format conversion needed (smartGet handles)
- No search refinement loops (pattern matching is comprehensive)

### Structural Relationships Ensuring Inevitable Movement Toward Desired Outcomes

1. **Request → Authentication**: Token validation ensures authorized access
2. **Pattern → Matches**: Comprehensive search returns all relevant keys
3. **Key → Value**: Type-aware retrieval preserves data structure
4. **Error → Guidance**: Specific errors communicate resolution path
5. **Response → Rendering**: Structured format enables client visualization

## Technical Implementation Requirements

### Endpoint Implementations

**Search Route** (`/api/cluster/search/route.ts`):
\`\`\`typescript
export async function GET(request: NextRequest) {
  // 1. Validate authentication
  if (!validateToken(request)) {
    return NextResponse.json(
      { error: "Unauthorized", message: "..." },
      { status: 401 }
    )
  }

  // 2. Extract search term
  const term = request.nextUrl.searchParams.get("term")
  if (!term) {
    return NextResponse.json(
      { error: "Search term is required" },
      { status: 400 }
    )
  }

  // 3. Detect glyphs
  const glyphRegex = /[\p{Emoji_Presentation}\p{Emoji}\u{FE0F}\u{1F3FB}-\u{1F3FF}]/gu
  const glyphs = term.match(glyphRegex) || []

  // 4. Search keys
  let keys: string[] = []
  if (glyphs.length > 0) {
    const patterns = getGlyphPatterns(glyphs)
    const scannedKeys = await scanKeys(term)
    keys = [...new Set(scannedKeys)]
  } else {
    keys = await scanKeys(term)
  }

  // 5. Return results
  return NextResponse.json({ keys })
}
\`\`\`

**View Key Route** (`/api/cluster/view-key/route.ts`):
\`\`\`typescript
export async function GET(request: Request) {
  // 1. Validate authentication
  if (!validateToken(request)) {
    return new Response(
      JSON.stringify({
        error: "Unauthorized",
        message: "Invalid or missing authentication token"
      }),
      {
        status: 401,
        headers: {
          "Content-Type": "application/json",
          "WWW-Authenticate": "Bearer"
        }
      }
    )
  }

  // 2. Extract key parameter
  const { searchParams } = new URL(request.url)
  const key = searchParams.get("key")

  if (!key) {
    return new Response(
      JSON.stringify({
        error: "Missing key parameter",
        message: "Please provide a key parameter in the URL"
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    )
  }

  // 3. Fetch value with type awareness
  const { type, value } = await smartGet(redis, key)

  // 4. Handle not found
  if (value === null) {
    return new Response(
      JSON.stringify({
        error: "Key not found",
        message: `No value found for key: ${key}`
      }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    )
  }

  // 5. Return typed value
  return new Response(
    JSON.stringify({
      key,
      type,
      value,
      timestamp: new Date().toISOString()
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  )
}
\`\`\`

### Error Handling Patterns

**Try-Catch for Redis Errors**:
\`\`\`typescript
try {
  const keys = await scanKeys(term)
  return NextResponse.json({ keys })
} catch (error) {
  console.error("Error searching keys:", error)
  return NextResponse.json(
    { error: "Failed to search keys" },
    { status: 500 }
  )
}
\`\`\`

**Specific Error Messages**:
- 401: Authentication failure (missing/invalid token)
- 400: Client error (missing required parameters)
- 404: Resource not found (key doesn't exist)
- 500: Server error (Redis connection, unexpected errors)

### Performance Considerations

**Efficient Key Scanning**:
- Use Redis SCAN instead of KEYS (non-blocking)
- Implement cursor-based pagination in scanKeys
- Limit scan count per iteration (e.g., 100)
- Aggregate results across scan iterations

**Response Optimization**:
- Return sorted arrays for consistent caching
- Keep response payloads minimal (keys only for search)
- Use compression for large key lists (automatic via Next.js)

**Caching Strategy** (Future Enhancement):
- Cache search results client-side (short TTL)
- Implement Redis response caching for common patterns
- Add ETag headers for conditional requests

## Data Flow

### Search Request Flow

\`\`\`
Client: GET /api/cluster/search?term=config
  ↓
[API validates token]
  ↓
[Extract term: "config"]
  ↓
[Detect glyphs: none]
  ↓
[scanKeys("config")]
  ↓
[Redis SCAN *config*]
  ↓
[Returns: ["db:config", "api:config:v1", ...]]
  ↓
[Deduplicate and sort]
  ↓
[Return JSON: { keys: [...] }]
  ↓
Client receives key list
  ↓
Client renders cluster visualization
\`\`\`

### View Key Request Flow

\`\`\`
Client: GET /api/cluster/view-key?key=config:database
  ↓
[API validates token]
  ↓
[Extract key: "config:database"]
  ↓
[smartGet(redis, "config:database")]
  ↓
[redis.type("config:database") → "hash"]
  ↓
[redis.hgetall("config:database")]
  ↓
[Returns: { host: "localhost", port: 5432 }]
  ↓
[Return JSON: { key, type: "hash", value: {...}, timestamp }]
  ↓
Client receives typed value
  ↓
Client displays formatted content
\`\`\`

## Quality Criteria Validation

- ✅ **Creating Focus**: Emphasizes what clients can discover through API access
- ✅ **Structural Dynamics**: Type-aware retrieval enables natural data comprehension
- ✅ **Advancing Patterns**: Single requests provide complete results
- ✅ **Desired Outcomes**: Clear focus on secure, type-aware data access
- ✅ **Natural Progression**: Predictable responses enable reliable client implementations

## Anti-Patterns Avoided

- ❌ No forced connection thinking: "API bridges gap between client and database"
- ❌ No reactive approach: "Eliminates direct Redis access problems"
- ❌ No force-based language: "Clients must authenticate..."
- ❌ No oscillating patterns: No pagination requiring repeated requests (for reasonable result sets)
- ❌ No opaque errors: Clear, specific error messages guide resolution

## Integration Points

### Client Components

- **AdvancedClusterView**: Fetches key content via view-key endpoint
- **KeyContentViewer**: Uses authenticatedFetch for secure access
- **Server Components**: Use Redis client directly (no API call needed)

### Supporting Libraries

- **client-auth.ts**: Provides authenticatedFetch helper
- **redis-smart.ts**: Type-aware data retrieval
- **scan-subkeys.ts**: Efficient key scanning
- **glyph-map.ts**: Glyph pattern mapping

### Environment Configuration

Required environment variables:
- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`
- `ITERAX_TOKEN` (read access)
- `ITERAX_TOKEN_WRITER` (write access)

## Success Validation

API successfully serves cluster search when:

1. **Authentication works reliably**: Valid tokens grant access, invalid tokens reject
2. **Search returns complete results**: All matching keys retrieved in single request
3. **Type preservation works**: JSON, lists, hashes returned in proper format
4. **Glyph searches work**: Unicode patterns match correctly
5. **Errors are clear**: Users understand what went wrong and how to fix
6. **Performance is fluid**: Searches complete in <500ms for typical datasets

## Future Enhancement Opportunities

While maintaining structural advancement patterns:

- **Pagination for large result sets**: Cursor-based paging for 1000+ key results
- **Search filters**: Limit by key type, prefix, namespace
- **Batch key retrieval**: Fetch multiple keys in single request
- **Key statistics**: Return counts, types distribution
- **Search history**: Track recent searches for caching
- **WebSocket updates**: Real-time key updates for live monitoring

All enhancements must preserve the advancing pattern of single-request completeness and clear, type-aware responses.

---

**Implementation Reference**: `/app/api/cluster/search/route.ts`, `/app/api/cluster/view-key/route.ts`
**Related Libraries**: `lib/redis-smart.ts`, `lib/scan-subkeys.ts`, `lib/glyph-map.ts`, `lib/client-auth.ts`
**Framework Compliance**: RISE Phase 2 - Intent Refinement
**Specification Autonomy**: Codebase-agnostic, sufficient for independent implementation
