# Helper Libraries Specification

**Version**: 1.0
**Component**: Supporting Libraries
**Libraries**: redis-smart, scan-subkeys, glyph-map, client-auth
**Framework**: RISE Phase 2 (Intent Refinement)

## Overview

This specification documents four critical helper libraries that enable the Cluster Search system. These libraries abstract complexity and create reusable patterns for Redis interaction, authentication, and glyph management.

## Desired Outcome Definition

### What These Libraries Enable

These libraries enable developers to **create reliable data access patterns** by:
- **Retrieving type-aware data** from Redis without manual type checking
- **Scanning keys efficiently** using cursor-based iteration
- **Authenticating requests** with token management
- **Mapping glyphs to patterns** for semantic search

### Value Created

- **Abstraction**: Complex Redis operations become single function calls
- **Consistency**: Same patterns work across all components
- **Type Safety**: Data types preserved through retrieval
- **Security**: Authentication centralized and reusable
- **Semantic Search**: Glyph-based discovery abstracted from implementation

---

## Library 1: redis-smart

### Purpose

Retrieve Redis key values with automatic type detection and appropriate deserialization.

### Creative Intent

Enables developers to create data access patterns that **naturally preserve** data structure, eliminating manual type checking and conversion logic.

### Module Interface

**File**: `lib/redis-smart.ts`

**Exports**:
\`\`\`typescript
export type RedisDataType = "string" | "hash" | "list" | "set" | "zset" | "none"

export async function smartGet(
  redis: Redis,
  key: string,
  preferType: RedisDataType | "auto" = "auto"
): Promise<{ type: RedisDataType; value: any }>
\`\`\`

### Function Specification: smartGet

**Parameters**:
- `redis` (Redis): Upstash Redis client instance
- `key` (string): Redis key to retrieve
- `preferType` (RedisDataType | "auto"): Preferred type hint (default: "auto")

**Returns**:
\`\`\`typescript
{
  type: RedisDataType    // Actual type of the key
  value: any             // Deserialized value (format depends on type)
}
\`\`\`

**Behavior**:
1. Determine target type:
   - If `preferType === "auto"`: Detect type using `redis.type(key)`
   - If `preferType` specified: Use as hint, fall back to actual type if mismatch

2. Fetch value based on detected type:
   - `"string"`: `redis.get(key)` → string value
   - `"hash"`: `redis.hgetall(key)` → object with fields
   - `"list"`: `redis.lrange(key, 0, -1)` → array of values
   - `"set"`: `redis.smembers(key)` → array of unique values
   - `"zset"`: `redis.zrange(key, 0, -1, { withScores: true })` → sorted array with scores
   - `"none"`: Return `null` (key doesn't exist)

3. Return both type and value for caller context

**Error Handling**:
- If `preferType` doesn't match actual type: Retry with actual type
- If Redis operation fails: Propagate error to caller

**Example Usage**:
\`\`\`typescript
import { Redis } from "@upstash/redis"
import { smartGet } from "@/lib/redis-smart"

const redis = new Redis({ url: ..., token: ... })

// Auto-detect type
const { type, value } = await smartGet(redis, "config:database")
if (type === "hash") {
  console.log(value.host, value.port)
} else if (type === "string") {
  const parsed = JSON.parse(value)
}

// Prefer specific type (with fallback)
const { type, value } = await smartGet(redis, "users:list", "list")
// If key is actually a set, will fallback and return set members
\`\`\`

**Type Preservation**:
- Hash → JavaScript object
- List → JavaScript array (ordered)
- Set → JavaScript array (unordered, unique)
- Zset → JavaScript array with scores
- String → string (caller must parse JSON if needed)

**Implementation Algorithm**:
\`\`\`
1. actualType = await redis.type(key)
2. targetType = preferType === "auto" ? actualType : preferType
3. If preferType !== "auto" && preferType !== actualType && actualType !== "none":
     targetType = actualType  // Fallback to actual
4. value = await fetchByType(targetType)
5. Return { type: targetType, value }
\`\`\`

**Helper Function** (internal):
\`\`\`typescript
async function fetchByType(type: RedisDataType) {
  switch (type) {
    case "string": return await redis.get(key)
    case "hash": return await redis.hgetall(key)
    case "list": return await redis.lrange(key, 0, -1)
    case "set": return await redis.smembers(key)
    case "zset": return await redis.zrange(key, 0, -1, { withScores: true })
    default: return null
  }
}
\`\`\`

---

## Library 2: scan-subkeys

### Purpose

Scan Redis for keys matching patterns using efficient cursor-based iteration.

### Creative Intent

Enables developers to create discovery workflows that **naturally find related keys** without blocking Redis or loading excessive data into memory.

### Module Interface

**File**: `lib/scan-subkeys.ts`

**Exports**:
\`\`\`typescript
export interface SubkeyInfo {
  key: string           // Full key name
  displayKey: string    // Key without prefix
  isActive: boolean     // Selection state (for UI)
}

export async function scanSubkeys(
  baseKey: string,
  currentKey: string
): Promise<SubkeyInfo[]>

export function getParentKey(key: string): string | null

export async function scanKeys(pattern: string): Promise<string[]>
\`\`\`

### Function Specification: scanKeys

**Purpose**: Primary function for cluster search - finds all keys containing a pattern.

**Parameters**:
- `pattern` (string): Search term (text or glyphs)

**Returns**:
\`\`\`typescript
string[]  // Array of matching key names
\`\`\`

**Behavior**:
1. Construct wildcard pattern: `*${pattern}*`
2. Use Redis `KEYS` command or `SCAN` (depending on KV client)
3. Return complete array of matching keys

**Example Usage**:
\`\`\`typescript
import { scanKeys } from "@/lib/scan-subkeys"

// Find all config keys
const keys = await scanKeys("config")
// Returns: ["db:config", "api:config:v1", "cache:config:ttl", ...]

// Find all glyph-tagged keys
const keys = await scanKeys("🧠")
// Returns: ["persona:🧠", "mode:🧠:strategic", ...]
\`\`\`

**Performance Considerations**:
- Uses `kv.keys(pattern)` which may use SCAN internally (Upstash/Vercel KV)
- Returns all matches (no pagination in this function)
- Suitable for result sets < 10,000 keys
- For larger sets, consider adding pagination parameter

**Implementation**:
\`\`\`typescript
export async function scanKeys(pattern: string): Promise<string[]> {
  try {
    const keys = await kv.keys(`*${pattern}*`)
    return keys
  } catch (error) {
    console.error("Error scanning keys:", error)
    return []
  }
}
\`\`\`

### Function Specification: scanSubkeys

**Purpose**: Find hierarchical subkeys (e.g., all keys under `redstones:story.*`).

**Parameters**:
- `baseKey` (string): Starting key (may include prefix like `redstones:`)
- `currentKey` (string): Current position in hierarchy

**Returns**:
\`\`\`typescript
SubkeyInfo[]  // Array of subkey information objects
\`\`\`

**Behavior**:
1. Detect prefix (`redstones:`, `lattices:`, `lattice:`)
2. Construct pattern: `${prefix}${currentKey}*`
3. Scan for matching keys
4. Return as SubkeyInfo objects with prefix removed for display

**Example Usage**:
\`\`\`typescript
import { scanSubkeys } from "@/lib/scan-subkeys"

const subkeys = await scanSubkeys("redstones:story", "story")
// Returns:
// [
//   { key: "redstones:story.intro", displayKey: "story.intro", isActive: false },
//   { key: "redstones:story.chapter1", displayKey: "story.chapter1", isActive: false }
// ]
\`\`\`

### Function Specification: getParentKey

**Purpose**: Extract parent key from hierarchical dot-notation key.

**Parameters**:
- `key` (string): Full key (e.g., `redstones:story.chapter1.scene2`)

**Returns**:
\`\`\`typescript
string | null  // Parent key or null if no parent
\`\`\`

**Behavior**:
1. Extract prefix (`redstones:`, `lattices:`, `lattice:`)
2. Find last `.` in key (without prefix)
3. Return key up to last dot
4. Return null if no dots (top-level key)

**Example Usage**:
\`\`\`typescript
import { getParentKey } from "@/lib/scan-subkeys"

const parent = getParentKey("redstones:story.chapter1.scene2")
// Returns: "redstones:story.chapter1"

const parent = getParentKey("redstones:story")
// Returns: null (no parent)
\`\`\`

**Implementation**:
\`\`\`typescript
export function getParentKey(key: string): string | null {
  let prefix = ""
  let keyWithoutPrefix = key

  // Detect and remove prefix
  if (key.startsWith("redstones:")) {
    prefix = "redstones:"
    keyWithoutPrefix = key.replace("redstones:", "")
  } else if (key.startsWith("lattices:")) {
    prefix = "lattices:"
    keyWithoutPrefix = key.replace("lattices:", "")
  } else if (key.startsWith("lattice:")) {
    prefix = "lattice:"
    keyWithoutPrefix = key.replace("lattice:", "")
  }

  const lastDotIndex = keyWithoutPrefix.lastIndexOf(".")
  if (lastDotIndex === -1) return null

  const parentKey = keyWithoutPrefix.substring(0, lastDotIndex)
  return `${prefix}${parentKey}`
}
\`\`\`

---

## Library 3: glyph-map

### Purpose

Map glyphs (emoji symbols) to system entities (agents, routes, patterns) and enable glyph-based pattern discovery.

### Creative Intent

Enables developers to create semantic search capabilities that **naturally bridge symbolic representation and data patterns**, allowing users to discover data through visual language.

### Module Interface

**File**: `lib/glyph-map.ts`

**Type Definitions**:
\`\`\`typescript
export interface Agent {
  name: string           // Agent name (e.g., "Mia - Strategic Architect")
  role: string           // Role description
  domain: string         // Domain of expertise
  resonance: string      // Resonance characteristic
}

export interface GlyphMap {
  agents: Record<string, Agent>                          // Glyph → Agent
  routing: Record<string, string[]>                      // Route → Glyphs
  pulseSequence: Record<string, string[]>                // Sequence → Glyphs
  recursivePatterns: Record<string, {                    // Pattern → Structure
    nodes: string[]
    cycle: string
    resonanceType: string
  }>
  resonanceTypes: Record<string, {                       // Type → Properties
    wavelength: string
    amplitude: string
    harmonics: string[]
  }>
  glyphConnections: {
    portalPoints: string[][]                             // Glyph pairs
    resonanceHarmony: Record<string, string[]>           // Glyph → Related glyphs
  }
}
\`\`\`

**Exports**:
\`\`\`typescript
export async function loadGlyphMap(): Promise<GlyphMap>
export function getGlyphMap(): GlyphMap
export function getAllGlyphs(): string[]
export function getAgentForGlyph(glyph: string): Agent | null
export function getGlyphPatterns(glyphs: string[]): string[]
export function getSuggestedGlyphCombinations(): Record<string, string[]>
\`\`\`

### Function Specification: loadGlyphMap

**Purpose**: Load glyph mapping data from API (async initialization).

**Parameters**: None

**Returns**: `Promise<GlyphMap>`

**Behavior**:
1. Check if data already loaded (singleton pattern)
2. If not loaded: Fetch from `/api/glyph-map`
3. Parse JSON response
4. Cache in module-level variable
5. Return data

**Example Usage**:
\`\`\`typescript
import { loadGlyphMap } from "@/lib/glyph-map"

// In app initialization or first use
const glyphMap = await loadGlyphMap()
\`\`\`

### Function Specification: getGlyphMap

**Purpose**: Get currently loaded glyph map (synchronous access).

**Parameters**: None

**Returns**: `GlyphMap`

**Behavior**: Return cached glyph map data (may be empty if not loaded)

### Function Specification: getAllGlyphs

**Purpose**: Get array of all available glyphs.

**Parameters**: None

**Returns**: `string[]` (array of glyph emoji strings)

**Behavior**: Return `Object.keys(glyphMapData.agents)`

**Example Usage**:
\`\`\`typescript
import { getAllGlyphs } from "@/lib/glyph-map"

const glyphs = getAllGlyphs()
// Returns: ["🧠", "🌸", "🎵", "🌿", "🎨", "⚔️", ...]
\`\`\`

### Function Specification: getAgentForGlyph

**Purpose**: Get agent details associated with a glyph.

**Parameters**:
- `glyph` (string): Emoji glyph

**Returns**: `Agent | null`

**Behavior**: Return agent object from `glyphMapData.agents[glyph]` or null

**Example Usage**:
\`\`\`typescript
import { getAgentForGlyph } from "@/lib/glyph-map"

const agent = getAgentForGlyph("🧠")
// Returns: { name: "Mia - Strategic Architect", role: "...", domain: "...", resonance: "..." }
\`\`\`

### Function Specification: getGlyphPatterns

**Purpose**: Find patterns (routes, sequences, recursive patterns) that match ALL provided glyphs.

**Parameters**:
- `glyphs` (string[]): Array of glyphs to match

**Returns**: `string[]` (array of pattern keys like `routing:creative`, `pulseSequence:strategic`)

**Behavior**:
1. Check routing patterns: Find routes where all glyphs are present
2. Check pulse sequences: Find sequences where all glyphs are present
3. Check recursive patterns: Find patterns where all glyphs are in nodes
4. Return array of matching pattern identifiers

**Example Usage**:
\`\`\`typescript
import { getGlyphPatterns } from "@/lib/glyph-map"

const patterns = getGlyphPatterns(["🧠", "🎨"])
// Returns: ["routing:creative-strategy", "pulseSequence:innovation"]
\`\`\`

**Implementation**:
\`\`\`typescript
export function getGlyphPatterns(glyphs: string[]): string[] {
  const patterns: string[] = []

  // Check routing
  Object.entries(glyphMapData.routing).forEach(([routeName, routeGlyphs]) => {
    if (glyphs.every(g => routeGlyphs.includes(g))) {
      patterns.push(`routing:${routeName}`)
    }
  })

  // Check pulse sequences
  Object.entries(glyphMapData.pulseSequence).forEach(([sequenceName, sequenceGlyphs]) => {
    if (glyphs.every(g => sequenceGlyphs.includes(g))) {
      patterns.push(`pulseSequence:${sequenceName}`)
    }
  })

  // Check recursive patterns
  Object.entries(glyphMapData.recursivePatterns).forEach(([patternName, pattern]) => {
    if (glyphs.every(g => pattern.nodes.includes(g))) {
      patterns.push(`recursivePattern:${patternName}`)
    }
  })

  return patterns
}
\`\`\`

### Function Specification: getSuggestedGlyphCombinations

**Purpose**: Get suggested glyph combinations for UI autocomplete/suggestions.

**Parameters**: None

**Returns**: `Record<string, string[]>` (label → glyph array)

**Behavior**:
1. Extract routing patterns: `{ "route-name route": [glyphs] }`
2. Extract pulse sequences: `{ "sequence-name sequence": [glyphs] }`
3. Return combined object

**Example Usage**:
\`\`\`typescript
import { getSuggestedGlyphCombinations } from "@/lib/glyph-map"

const suggestions = getSuggestedGlyphCombinations()
// Returns:
// {
//   "creative route": ["🎨", "🌸"],
//   "strategic sequence": ["🧠", "⚔️"],
//   ...
// }
\`\`\`

---

## Library 4: client-auth

### Purpose

Provide client-side authenticated fetch wrapper with automatic token injection.

### Creative Intent

Enables developers to create secure API calls that **naturally include authentication**, eliminating manual header management and token exposure.

### Module Interface

**File**: `lib/client-auth.ts`

**Exports**:
\`\`\`typescript
export async function authenticatedFetch(
  url: string,
  options?: RequestInit
): Promise<Response>

export function setAuthToken(token: string): void
export function clearAuthToken(): void
export async function hasAuthToken(): Promise<boolean>
\`\`\`

### Function Specification: authenticatedFetch

**Purpose**: Fetch wrapper that automatically adds authentication headers.

**Parameters**:
- `url` (string): Request URL (relative or absolute)
- `options` (RequestInit, optional): Standard fetch options

**Returns**: `Promise<Response>` (standard Fetch API response)

**Behavior**:
1. Retrieve auth token from server action (`getServerAuthToken()`)
2. Inject token into Authorization header as Bearer token
3. Merge with any existing headers in options
4. Execute fetch with enhanced options
5. Return response

**Example Usage**:
\`\`\`typescript
import { authenticatedFetch } from "@/lib/client-auth"

// Simple GET
const response = await authenticatedFetch("/api/cluster/view-key?key=config:db")
const data = await response.json()

// POST with body
const response = await authenticatedFetch("/api/update-key", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ key: "test", value: "data" })
})
\`\`\`

**Implementation**:
\`\`\`typescript
export async function authenticatedFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  // Get token from server action
  const token = await getServerAuthToken()

  // Inject Authorization header
  const headers = {
    ...options.headers,
    Authorization: `Bearer ${token}`
  }

  // Execute fetch with auth header
  return fetch(url, {
    ...options,
    headers
  })
}
\`\`\`

**Security Note**:
- Token retrieved via server action (not exposed in client bundle)
- Stored in localStorage for persistence (`iterax_token` key)
- Server action reads from environment or localStorage

### Function Specification: setAuthToken

**Purpose**: Store authentication token in localStorage.

**Parameters**:
- `token` (string): Auth token to store

**Returns**: `void`

**Behavior**:
1. Check if browser environment (`typeof window !== "undefined"`)
2. Store token: `localStorage.setItem("iterax_token", token)`

**Example Usage**:
\`\`\`typescript
import { setAuthToken } from "@/lib/client-auth"

// After user provides token via UI
setAuthToken("user-provided-token-value")
\`\`\`

### Function Specification: clearAuthToken

**Purpose**: Remove authentication token from localStorage.

**Parameters**: None

**Returns**: `void`

**Behavior**:
1. Check if browser environment
2. Remove token: `localStorage.removeItem("iterax_token")`

**Example Usage**:
\`\`\`typescript
import { clearAuthToken } from "@/lib/client-auth"

// On logout
clearAuthToken()
\`\`\`

### Function Specification: hasAuthToken

**Purpose**: Check if valid auth token exists.

**Parameters**: None

**Returns**: `Promise<boolean>`

**Behavior**:
1. Call `getServerAuthToken()` to retrieve token
2. Return `token.length > 0`

**Example Usage**:
\`\`\`typescript
import { hasAuthToken } from "@/lib/client-auth"

if (await hasAuthToken()) {
  // Show authenticated UI
} else {
  // Show token input prompt
}
\`\`\`

---

## Integration Points

### Redis Client Setup

All libraries expect Upstash Redis or Vercel KV clients:

**Upstash Redis** (used in `redis-smart`):
\`\`\`typescript
import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
})
\`\`\`

**Vercel KV** (used in `scan-subkeys`):
\`\`\`typescript
import { kv } from "@vercel/kv"

// Uses environment variables automatically
// KV_REST_API_URL, KV_REST_API_TOKEN
\`\`\`

### Server Actions Dependency

**client-auth** requires server action:

\`\`\`typescript
// lib/server-auth.ts
"use server"

export async function getServerAuthToken(): Promise<string> {
  // Return token from environment or user storage
  // Implementation depends on auth strategy
}
\`\`\`

---

## Testing Examples

### Testing redis-smart

\`\`\`typescript
import { smartGet } from "@/lib/redis-smart"

// Test string value
const { type, value } = await smartGet(redis, "simple:key")
assert(type === "string")
assert(typeof value === "string")

// Test hash value
const { type, value } = await smartGet(redis, "config:database")
assert(type === "hash")
assert(value.host === "localhost")

// Test type fallback
const { type, value } = await smartGet(redis, "config:database", "string")
assert(type === "hash")  // Falls back to actual type
\`\`\`

### Testing scanKeys

\`\`\`typescript
import { scanKeys } from "@/lib/scan-subkeys"

// Test pattern matching
const keys = await scanKeys("config")
assert(keys.includes("db:config"))
assert(keys.includes("api:config"))

// Test glyph search
const keys = await scanKeys("🧠")
assert(keys.length > 0)
assert(keys.some(k => k.includes("🧠")))
\`\`\`

### Testing getGlyphPatterns

\`\`\`typescript
import { getGlyphPatterns, loadGlyphMap } from "@/lib/glyph-map"

await loadGlyphMap()

const patterns = getGlyphPatterns(["🧠", "🎨"])
assert(patterns.length > 0)
assert(patterns.some(p => p.startsWith("routing:")))
\`\`\`

### Testing authenticatedFetch

\`\`\`typescript
import { authenticatedFetch, setAuthToken } from "@/lib/client-auth"

setAuthToken("test-token")

const response = await authenticatedFetch("/api/test")
// Verify Authorization header was added
assert(response.ok)
\`\`\`

---

## Quality Criteria Validation

- ✅ **Creating Focus**: Libraries enable developers to create reliable patterns
- ✅ **Structural Dynamics**: Abstractions naturally guide toward correct usage
- ✅ **Advancing Patterns**: Each function builds on previous to enable workflows
- ✅ **Desired Outcomes**: Clear focus on type safety, efficiency, security
- ✅ **Natural Progression**: API design flows from simple to complex use cases

## Success Metrics

These libraries succeed when:

1. **Developers never manually check Redis types** - smartGet handles it
2. **Search always finds keys** - scanKeys reliable and fast
3. **Authentication is invisible** - authenticatedFetch just works
4. **Glyph search feels natural** - pattern matching is intuitive
5. **Zero boilerplate** - One-line function calls replace complex logic

---

**Implementation Reference**: `lib/redis-smart.ts`, `lib/scan-subkeys.ts`, `lib/glyph-map.ts`, `lib/client-auth.ts`
**Framework Compliance**: RISE Phase 2 - Intent Refinement
**Specification Autonomy**: Codebase-agnostic, sufficient for independent implementation
