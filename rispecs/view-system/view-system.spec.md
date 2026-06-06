# View System: Three-Mode Content Exposure
## RISE Specification — File Viewer + Raw Content API

**Specification Version**: 1.0  
**Status**: ✅ Implemented  
**Codebase Location**: Root layout, `/app/v/`, middleware.ts  
**Related GitHub Issue**: jgwill/Miadi#388

---

## 🎯 Desired Outcome

Users and external systems can view local files (HTML, Markdown) in three distinct modes optimized for their context:
1. **Rendered HTML** — Sandboxed iframe for interactive exploration
2. **Rendered Markdown** — Formatted article view for reading
3. **Raw Content** — API access for programmatic embedding and integration

Each mode is accessed intuitively; the system hides UI chrome when content should dominate.

---

## 🌊 Creative Tension

**Current Reality**: File content buried in filesystem; no unified way to visualize or expose.  
**Advancing Motion**: Content becomes discoverable, viewable, and consumable across contexts (human, system, external).

---

## 📋 RISE Sections

### **Reverse Engineering** — What exists
- **SiteChrome component**: Conditional chrome wrapper that shows Navbar + AutoRefresh only on non-viewer routes
- **ViewFilePage component**: Async React component that loads and renders files
- **file-loader utility**: Path-safe file loading with MIME-type detection
- **Middleware raw-mode rewrite**: Intercepts `?raw=1` and routes to API layer

### **Intent** — Why it was built
- Separate content visualization from application chrome
- Enable three distinct consumption patterns (visual, formatted, raw)
- Prepare platform for external content embedding and API consumption
- Simplify root layout by extracting complex viewer logic

### **Specifications**

#### **SiteChrome Component**
```
Purpose: Unified layout wrapper with audience-aware UI
Location: components/site-chrome.tsx
Props:
  - children: React.ReactNode
  - forgeState: boolean (passed to Navbar, AutoRefresh)

Behavior:
  - Renders ThemeProvider (theme consistency)
  - Shows Navbar + AutoRefreshScript ONLY if NOT /v route
  - Changes overflow behavior: /v = "overflow-hidden" (full viewport), else = "overflow-y-auto"
  - Result: Viewer routes get full-screen content; other routes retain navigation
```

#### **ViewFilePage Component**
```
Purpose: File visualization and routing
Location: app/v/viewer.tsx
Props:
  - requestedPath?: string (file path to view)

Behavior:
  1. Calls loadViewFile(requestedPath) → ViewFile
  2. Renders form for file path input (supports /v?p=/path and /v/path)
  3. Branches based on file.kind:
     - "empty" → Instructions
     - "error" → Error message
     - "html" → Iframe with srcDoc + sandbox
     - "markdown" → MarkdownContent component (formatted article)

Supported Extensions: .html, .htm, .md, .markdown
Sandbox Policy: allow-forms, allow-modals, allow-popups, allow-same-origin, allow-scripts
```

#### **file-loader Utility**
```
Purpose: Safe file loading with type detection
Location: app/v/file-loader.ts

Returns ViewFile type:
  - { kind: "empty" } — No path provided
  - { kind: "error"; message: string } — File not found or unsupported
  - { kind: "html" | "markdown"; filePath: string; content: string } — Successfully loaded

Safeguards:
  - Extension whitelist (.html, .htm, .md, .markdown only)
  - File existence check via fs.stat()
  - Directory rejection (files only)
  - UTF-8 encoding for text files
```

#### **Raw Content API**
```
Purpose: Programmatic file access for external systems
Trigger: ?raw=1 or ?raw=true on /v or /v/* routes
Rewrite: Middleware rewrites to POST /api/v/raw
Request:
  - path: string (required, from pathname or explicit ?path param)

Response (HTTP 200):
  - content: string (raw file content)
  - type: "html" | "markdown" | "error"
  - filePath: string (absolute path on filesystem)

Use Cases:
  - External documentation sites embedding content
  - Programmatic markdown processing
  - API consumption by other services
  - Dynamic content feeds
```

#### **Route Navigation**
```
User-facing Routes:
  /v                     → Empty state, instructions
  /v?p=/abs/path         → Load file at /abs/path
  /v/path%20to%20file    → Load file at /path to/file

Programmatic Routes:
  GET  /v?raw=1&p=/path  → Redirect to /api/v/raw?path=/path (middleware)
  POST /api/v/raw        → Return raw content
```

### **Exportation** — What this enables

**For Humans**:
- Click through to view HTML/Markdown files without filesystem knowledge
- Share file URLs (e.g., `/v?p=/path/to/README.md`)
- Distraction-free reading experience (no navbar on /v)

**For Systems**:
- Embed raw Markdown in other dashboards: `<iframe src="https://miadi.local/app/page?raw=1">`
- Fetch content for integration: `fetch('/v?p=/docs/guide.md&raw=1')`
- Build custom readers: Script accesses raw API instead of filesystem
- API-first content distribution

---

## 🔧 Implementation Details

### File Structure
```
app/
  layout.tsx                 # Root layout using SiteChrome
  v/
    page.tsx                 # Server page component (delegates to ViewFilePage)
    viewer.tsx               # ViewFilePage component (file visualization)
    file-loader.ts           # Async file loading utility
    [...path]/               # Catch-all route for /v/path/to/file syntax

components/
  site-chrome.tsx            # SiteChrome wrapper component

middleware.ts                # Raw-mode rewrite logic
```

### Safe Path Handling
```typescript
// Middleware extracts path from URL
const path = pathname.slice(2)  // Remove "/v" prefix
const decoded = safeDecodePath(path)  // Try URI decode, fallback to original

// file-loader uses path.resolve() + extension check to prevent traversal
// Only absolute paths are resolved; relative traversal blocked by whitelist
```

### Error Handling
```
File not found (ENOENT)    → "The requested file does not exist."
Not a file (directory)     → "The requested path is not a file."
Unsupported extension      → "Only .html, .htm, .md, .markdown files can be viewed."
Read error (other)         → "The requested file could not be read."
```

---

## 🌳 Data Structures

### ViewFile Type
```typescript
type ViewFile =
  | { kind: "empty" }
  | { kind: "error"; message: string }
  | { kind: "html" | "markdown"; filePath: string; content: string }
```

### Middleware Route Override
```
Input:  GET /v/path/to/file?raw=1
Output: POST /api/v/raw with:
  - pathname = "/api/v/raw"
  - searchParams.path = decodeURIComponent("path/to/file")
  - Rewrite preserves original searchParams
```

---

## 🎭 User Journeys

**Journey 1: Browsing HTML file**
1. User navigates to `/v`
2. Enters `/absolute/path/to/page.html` in form
3. Clicks "View"
4. File loads in iframe with sandbox enabled
5. User can interact with HTML (forms, scripts, popups allowed)

**Journey 2: Reading Markdown documentation**
1. User follows link to `/v?p=/docs/ARCHITECTURE.md`
2. ViewFilePage loads markdown file
3. MarkdownContent renders formatted article
4. No navbar; distraction-free reading experience

**Journey 3: External system embeds content**
1. System fetches `https://miadi.local/v?p=/docs/guide.md&raw=1`
2. Middleware rewrites to `/api/v/raw`
3. API returns `{ content: "...", type: "markdown" }`
4. System processes raw markdown independently

**Journey 4: Dashboard integrates live content**
1. Dashboard iframe points to `/v?p=/status/current.html&raw=1`
2. Browser displays sandboxed HTML
3. Content stays synchronized with filesystem source

---

## 🔐 Security Considerations

| Concern | Mitigation |
|---------|-----------|
| Path traversal (`../../../etc/passwd`) | `path.resolve()` + extension whitelist |
| Arbitrary file reading | Extension check (.html, .htm, .md, .markdown only) |
| XSS via HTML files | iframe sandbox restricts scripts (allow-scripts still enabled for interactive content) |
| Information disclosure | Only files with approved extensions readable; filesystem structure not exposed |

---

## 📊 Integration Points

- **ThemeProvider**: Consistent dark/light mode across viewer routes
- **MarkdownContent component**: Renders markdown with custom styling
- **Navbar**: Hidden on /v routes but available on other pages
- **AutoRefreshScript**: Hidden on /v routes (full viewport focus)

---

## 🎯 Success Criteria

- [x] User can browse files via `/v?p=` form
- [x] HTML files render in sandboxed iframe
- [x] Markdown files render as formatted articles
- [x] `/v` routes hide navbar and maximize content space
- [x] Raw mode (`?raw=1`) accessible via API
- [x] Path decoding safe and reversible
- [x] Error states display clearly
- [x] Root layout simplified via SiteChrome extraction

---

## 📝 Notes

- **Distraction-free design**: Viewer routes intentionally hide app chrome to create focus
- **Sandbox policy balance**: Allows interactive HTML but restricts navigation
- **Raw API enables**: Future integrations (dashboards, blogs, external tools) can consume content
- **Extension whitelist**: Prevents executable content (`.js`, `.sh`, `.py`) from being exposed
