# TypeScript Interfaces Specification

**Version**: 1.0
**Purpose**: Formal type contracts for Cluster Search components
**Framework**: RISE Phase 3 (Export Optimization)

## Overview

This specification provides complete TypeScript interface definitions for all Cluster Search components, enabling type-safe implementation with full IDE support and compile-time validation.

---

## Core Data Structures

### KeyPart

Represents a key split around the search term for visual clustering.

\`\`\`typescript
interface KeyPart {
  prefix: string    // Text before search term (e.g., "redstones:")
  suffix: string    // Text after search term (e.g., ":data")
  fullKey: string   // Complete key name (e.g., "redstones:config:data")
}
\`\`\`

**Usage**: Visual clustering components use this to render prefix/suffix split layout.

**Example**:
\`\`\`typescript
// Key: "redstones:user:profile", Search term: "user"
const keyPart: KeyPart = {
  prefix: "redstones:",
  suffix: ":profile",
  fullKey: "redstones:user:profile"
}
\`\`\`

---

## Component Props Interfaces

### ClusterSearchPageProps

Props for search entry page component (`/c/page.tsx`).

\`\`\`typescript
interface ClusterSearchPageProps {
  // No props - page component uses local state
}
\`\`\`

**State Types**:
\`\`\`typescript
interface ClusterSearchPageState {
  searchTerm: string  // Current search input value
}
\`\`\`

---

### ClusterPageProps

Props for cluster visualization page (`/c/[term]/page.tsx`).

\`\`\`typescript
interface ClusterPageProps {
  params: Promise<{
    term: string  // URL parameter - search term (URL-encoded)
  }>
}
\`\`\`

**Usage**:
\`\`\`typescript
export default async function ClusterPage({ params }: ClusterPageProps) {
  const { term } = await params
  const decodedTerm = decodeURIComponent(term)
  // ...
}
\`\`\`

---

### AdvancedClusterViewProps

Props for advanced cluster visualization component.

\`\`\`typescript
interface AdvancedClusterViewProps {
  term: string      // Search term to highlight
  keys: string[]    // Array of matching Redis keys
}
\`\`\`

**State Types**:
\`\`\`typescript
interface AdvancedClusterViewState {
  searchTerm: string              // Current search input (for refinement)
  zoomLevel: number               // Zoom level (0.5 - 2.0)
  filteredKeys: KeyPart[]         // Processed and filtered keys
  viewingKey: string | null       // Currently viewing key (for overlay)
  copiedKey: string | null        // Recently copied key (for feedback)
}
\`\`\`

**Usage**:
\`\`\`typescript
export function AdvancedClusterView({ term, keys }: AdvancedClusterViewProps) {
  const [searchTerm, setSearchTerm] = useState(term)
  const [zoomLevel, setZoomLevel] = useState(1)
  // ...
}
\`\`\`

---

### KeyClusterVisualizationProps

Props for basic cluster visualization component.

\`\`\`typescript
interface KeyClusterVisualizationProps {
  term: string      // Search term to highlight
  keys: string[]    // Array of matching Redis keys
}
\`\`\`

**Same as** `AdvancedClusterViewProps` (different implementation variant).

---

### GlyphSearchPanelProps

Props for glyph search panel component.

\`\`\`typescript
interface GlyphSearchPanelProps {
  className?: string  // Optional CSS class names
}
\`\`\`

**State Types**:
\`\`\`typescript
interface GlyphSearchPanelState {
  isExpanded: boolean          // Panel expanded/collapsed
  searchTerm: string           // Combined text + glyphs
  selectedGlyphs: string[]     // Currently selected glyphs
}
\`\`\`

**Usage**:
\`\`\`typescript
export function GlyphSearchPanel({ className }: GlyphSearchPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedGlyphs, setSelectedGlyphs] = useState<string[]>([])
  // ...
}
\`\`\`

---

### KeyContentOverlayProps

Props for key content viewer overlay component.

\`\`\`typescript
interface KeyContentOverlayProps {
  keyName: string                                      // Key to display
  onClose: () => void                                  // Close modal callback
  onNavigate?: (direction: "prev" | "next") => void   // Navigation callback (optional)
  hasPrevious?: boolean                                // Previous key exists
  hasNext?: boolean                                    // Next key exists
  totalKeys?: number                                   // Total keys in list
  currentIndex?: number                                // Current position (0-based, -1 if N/A)
}
\`\`\`

**State Types**:
\`\`\`typescript
type CopiedItem = "key" | "content" | null

interface KeyContentOverlayState {
  content: string            // Key content value
  isLoading: boolean         // Fetch in progress
  error: string | null       // Error message
  copied: CopiedItem         // Which item was copied recently
  showShortcuts: boolean     // Shortcuts panel visible
  isEditing: boolean         // Edit mode active
  isSaving: boolean          // Save operation in progress
}
\`\`\`

**Usage**:
\`\`\`typescript
export function KeyContentOverlay({
  keyName,
  onClose,
  onNavigate,
  hasPrevious = false,
  hasNext = false,
  totalKeys = 0,
  currentIndex = -1
}: KeyContentOverlayProps) {
  const [content, setContent] = useState<string>("")
  const [isLoading, setIsLoading] = useState(true)
  // ...
}
\`\`\`

---

## API Request/Response Types

### Cluster Search API

**GET** `/api/cluster/search?term={term}`

Request Query Parameters:
\`\`\`typescript
interface ClusterSearchQuery {
  term: string  // Search pattern (text or glyphs)
}
\`\`\`

Response:
\`\`\`typescript
interface ClusterSearchResponse {
  keys: string[]  // Array of matching key names
}
\`\`\`

Error Responses:
\`\`\`typescript
interface ClusterSearchError {
  error: string       // Error type
  message?: string    // Detailed message (optional)
}

// 401 Unauthorized
{
  error: "Unauthorized",
  message: "Invalid or missing authentication token"
}

// 400 Bad Request
{
  error: "Search term is required"
}

// 500 Internal Server Error
{
  error: "Failed to search keys"
}
\`\`\`

---

### View Key API

**GET** `/api/cluster/view-key?key={keyName}`

Request Query Parameters:
\`\`\`typescript
interface ViewKeyQuery {
  key: string  // Full Redis key name
}
\`\`\`

Response:
\`\`\`typescript
interface ViewKeyResponse {
  key: string              // Requested key name
  type: RedisDataType      // Redis data type
  value: any               // Deserialized value (type depends on Redis type)
  timestamp: string        // ISO 8601 timestamp
}

type RedisDataType = "string" | "hash" | "list" | "set" | "zset" | "none"
\`\`\`

**Value Types by Redis Type**:
\`\`\`typescript
// type: "string"
value: string

// type: "hash"
value: Record<string, string>

// type: "list"
value: string[]

// type: "set"
value: string[]

// type: "zset"
value: Array<{ value: string, score: number }>

// type: "none"
value: null
\`\`\`

Error Responses:
\`\`\`typescript
interface ViewKeyError {
  error: string
  message: string
}

// 401 Unauthorized
{
  error: "Unauthorized",
  message: "Invalid or missing authentication token"
}

// 400 Bad Request
{
  error: "Missing key parameter",
  message: "Please provide a key parameter in the URL"
}

// 404 Not Found
{
  error: "Key not found",
  message: "No value found for key: {keyName}"
}

// 500 Internal Server Error
{
  error: "Internal server error",
  message: "An error occurred while accessing Redis"
}
\`\`\`

---

## Helper Library Types

### redis-smart

\`\`\`typescript
import { Redis } from "@upstash/redis"

export type RedisDataType = "string" | "hash" | "list" | "set" | "zset" | "none"

export interface SmartGetResult {
  type: RedisDataType
  value: any
}

export async function smartGet(
  redis: Redis,
  key: string,
  preferType?: RedisDataType | "auto"
): Promise<SmartGetResult>
\`\`\`

---

### scan-subkeys

\`\`\`typescript
export interface SubkeyInfo {
  key: string           // Full key name
  displayKey: string    // Key without prefix
  isActive: boolean     // Selection state
}

export async function scanSubkeys(
  baseKey: string,
  currentKey: string
): Promise<SubkeyInfo[]>

export function getParentKey(key: string): string | null

export async function scanKeys(pattern: string): Promise<string[]>
\`\`\`

---

### glyph-map

\`\`\`typescript
export interface Agent {
  name: string
  role: string
  domain: string
  resonance: string
}

export interface GlyphMap {
  agents: Record<string, Agent>
  routing: Record<string, string[]>
  pulseSequence: Record<string, string[]>
  recursivePatterns: Record<string, {
    nodes: string[]
    cycle: string
    resonanceType: string
  }>
  resonanceTypes: Record<string, {
    wavelength: string
    amplitude: string
    harmonics: string[]
  }>
  glyphConnections: {
    portalPoints: string[][]
    resonanceHarmony: Record<string, string[]>
  }
}

export async function loadGlyphMap(): Promise<GlyphMap>
export function getGlyphMap(): GlyphMap
export function getAllGlyphs(): string[]
export function getAgentForGlyph(glyph: string): Agent | null
export function getGlyphPatterns(glyphs: string[]): string[]
export function getSuggestedGlyphCombinations(): Record<string, string[]>
\`\`\`

---

### client-auth

\`\`\`typescript
export async function authenticatedFetch(
  url: string,
  options?: RequestInit
): Promise<Response>

export function setAuthToken(token: string): void
export function clearAuthToken(): void
export async function hasAuthToken(): Promise<boolean>
\`\`\`

---

## Utility Types

### Route Parameters

\`\`\`typescript
// For dynamic routes like /c/[term]
interface RouteParams {
  term: string
}

// For async params (Next.js 15+)
type AsyncParams<T> = Promise<T>

// Usage in page components
interface PageProps {
  params: AsyncParams<RouteParams>
}
\`\`\`

### Keyboard Event Handlers

\`\`\`typescript
type KeyboardHandler = (event: KeyboardEvent) => void

interface KeyboardShortcuts {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
  handler: () => void
  description: string
}

// Example
const shortcuts: KeyboardShortcuts[] = [
  {
    key: "k",
    handler: copyKeyToClipboard,
    description: "Copy key name to clipboard"
  },
  {
    key: "e",
    ctrlKey: true,
    handler: enterEditMode,
    description: "Enter edit mode"
  }
]
\`\`\`

### Navigation Direction

\`\`\`typescript
type NavigationDirection = "prev" | "next"

type NavigationHandler = (direction: NavigationDirection) => void
\`\`\`

---

## React Component Types

### Standard Component Types

\`\`\`typescript
import type React from "react"
import type { ReactNode, FC, PropsWithChildren } from "react"

// Functional component
type Component<P = {}> = FC<P>

// Component with children
type ComponentWithChildren<P = {}> = FC<PropsWithChildren<P>>

// Component with className support
interface ComponentProps {
  className?: string
  children?: ReactNode
}
\`\`\`

### Event Handler Types

\`\`\`typescript
// Form submission
type FormSubmitHandler = (e: React.FormEvent) => void

// Click events
type ClickHandler = (e: React.MouseEvent) => void

// Input change
type InputChangeHandler = (e: React.ChangeEvent<HTMLInputElement>) => void

// Textarea change
type TextAreaChangeHandler = (e: React.ChangeEvent<HTMLTextAreaElement>) => void
\`\`\`

---

## Grouped Key Structures

For advanced clustering:

\`\`\`typescript
// Keys grouped by common prefix
type GroupedKeys = Record<string, KeyPart[]>

// Example:
const grouped: GroupedKeys = {
  "redstones": [
    { prefix: "redstones:", suffix: ":data", fullKey: "redstones:user:data" },
    { prefix: "redstones:", suffix: ":profile", fullKey: "redstones:user:profile" }
  ],
  "lattices": [
    { prefix: "lattices:", suffix: ":list", fullKey: "lattices:user:list" }
  ]
}
\`\`\`

---

## Type Guards

Useful type guard functions for runtime type checking:

\`\`\`typescript
// Check if content is JSON
export function isJsonContent(content: string): boolean {
  try {
    JSON.parse(content)
    return true
  } catch {
    return false
  }
}

// Check if value is KeyPart
export function isKeyPart(value: unknown): value is KeyPart {
  return (
    typeof value === "object" &&
    value !== null &&
    "prefix" in value &&
    "suffix" in value &&
    "fullKey" in value
  )
}

// Check if error is fetch error
export function isFetchError(error: unknown): error is { message: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  )
}
\`\`\`

---

## Complete Type Definitions File

For copy-paste implementation:

\`\`\`typescript
// types/cluster-search.ts

import type { Redis } from "@upstash/redis"
import type React from "react"

// ========== Data Structures ==========

export interface KeyPart {
  prefix: string
  suffix: string
  fullKey: string
}

export type GroupedKeys = Record<string, KeyPart[]>

export type RedisDataType = "string" | "hash" | "list" | "set" | "zset" | "none"

// ========== Component Props ==========

export interface ClusterSearchPageProps {}

export interface ClusterPageProps {
  params: Promise<{ term: string }>
}

export interface AdvancedClusterViewProps {
  term: string
  keys: string[]
}

export interface GlyphSearchPanelProps {
  className?: string
}

export interface KeyContentOverlayProps {
  keyName: string
  onClose: () => void
  onNavigate?: (direction: "prev" | "next") => void
  hasPrevious?: boolean
  hasNext?: boolean
  totalKeys?: number
  currentIndex?: number
}

// ========== Component State ==========

export interface AdvancedClusterViewState {
  searchTerm: string
  zoomLevel: number
  filteredKeys: KeyPart[]
  viewingKey: string | null
  copiedKey: string | null
}

export type CopiedItem = "key" | "content" | null

export interface KeyContentOverlayState {
  content: string
  isLoading: boolean
  error: string | null
  copied: CopiedItem
  showShortcuts: boolean
  isEditing: boolean
  isSaving: boolean
}

// ========== API Types ==========

export interface ClusterSearchQuery {
  term: string
}

export interface ClusterSearchResponse {
  keys: string[]
}

export interface ClusterSearchError {
  error: string
  message?: string
}

export interface ViewKeyQuery {
  key: string
}

export interface ViewKeyResponse {
  key: string
  type: RedisDataType
  value: any
  timestamp: string
}

export interface ViewKeyError {
  error: string
  message: string
}

// ========== Helper Library Types ==========

export interface SmartGetResult {
  type: RedisDataType
  value: any
}

export interface SubkeyInfo {
  key: string
  displayKey: string
  isActive: boolean
}

export interface Agent {
  name: string
  role: string
  domain: string
  resonance: string
}

export interface GlyphMap {
  agents: Record<string, Agent>
  routing: Record<string, string[]>
  pulseSequence: Record<string, string[]>
  recursivePatterns: Record<string, {
    nodes: string[]
    cycle: string
    resonanceType: string
  }>
  resonanceTypes: Record<string, {
    wavelength: string
    amplitude: string
    harmonics: string[]
  }>
  glyphConnections: {
    portalPoints: string[][]
    resonanceHarmony: Record<string, string[]>
  }
}

// ========== Event Handler Types ==========

export type NavigationDirection = "prev" | "next"
export type NavigationHandler = (direction: NavigationDirection) => void
export type KeyboardHandler = (event: KeyboardEvent) => void
export type FormSubmitHandler = (e: React.FormEvent) => void
export type ClickHandler = (e: React.MouseEvent) => void

// ========== Type Guards ==========

export function isJsonContent(content: string): boolean {
  try {
    JSON.parse(content)
    return true
  } catch {
    return false
  }
}

export function isKeyPart(value: unknown): value is KeyPart {
  return (
    typeof value === "object" &&
    value !== null &&
    "prefix" in value &&
    "suffix" in value &&
    "fullKey" in value
  )
}
\`\`\`

---

## Usage Examples

### Component with Full Type Safety

\`\`\`typescript
import type { AdvancedClusterViewProps, AdvancedClusterViewState, KeyPart } from "@/types/cluster-search"

export function AdvancedClusterView({ term, keys }: AdvancedClusterViewProps) {
  const [searchTerm, setSearchTerm] = useState<string>(term)
  const [zoomLevel, setZoomLevel] = useState<number>(1)
  const [filteredKeys, setFilteredKeys] = useState<KeyPart[]>([])
  const [viewingKey, setViewingKey] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  // TypeScript knows all types
  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.25, 2))
  }

  // ... rest of implementation
}
\`\`\`

### API Call with Type Safety

\`\`\`typescript
import type { ViewKeyResponse, ViewKeyError } from "@/types/cluster-search"
import { authenticatedFetch } from "@/lib/client-auth"

async function fetchKeyContent(key: string): Promise<ViewKeyResponse> {
  const response = await authenticatedFetch(`/api/cluster/view-key?key=${encodeURIComponent(key)}`)

  if (!response.ok) {
    const error: ViewKeyError = await response.json()
    throw new Error(error.message)
  }

  const data: ViewKeyResponse = await response.json()
  return data
}
\`\`\`

---

**Framework Compliance**: RISE Phase 3 - Export Optimization
**Purpose**: Enable type-safe implementation with IDE support
**Usage**: Import types for compile-time validation and autocomplete
