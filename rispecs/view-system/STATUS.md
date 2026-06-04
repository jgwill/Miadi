## View System: File Viewer & Raw Content Exposure

**Status**: ✅ **IMPLEMENTED** (Ref: jgwill/Miadi#388)  
**Last Updated**: 2026-06-01  
**Components**: `SiteChrome`, `ViewFilePage`, `file-loader`, `/api/v/raw`

---

## Implementation Checklist

- [x] SiteChrome component (audience-aware chrome)
- [x] ViewFilePage component (file visualization)
- [x] file-loader utility (HTML/Markdown detection)
- [x] Raw content API middleware rewrite
- [x] Refactored root layout.tsx
- [ ] Spec documentation (in progress)

---

## Key Features

| Feature | Purpose | Status |
|---------|---------|--------|
| **HTML Viewer** | Sandbox iframe for local HTML files | ✅ Working |
| **Markdown Viewer** | Formatted markdown rendering via MarkdownContent | ✅ Working |
| **Raw API Access** | `?raw=1` rewrites to `/api/v/raw` for programmatic access | ✅ Working |
| **Distraction-free UI** | Navbar hidden on `/v` routes | ✅ Working |
| **File Path Navigation** | Both `/v?p=/path` and `/v/path` syntaxes supported | ✅ Working |

---

## Next Steps

1. Create full `view-system.spec.md` with RISE sections
2. Document API schema for `/api/v/raw` endpoint
3. Add examples for HTML/Markdown/raw consumption patterns
