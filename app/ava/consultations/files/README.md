# Ava consultations — interchange contract

App-readable store for consultation artifacts published by **AvaClaw** (OpenClaw
workspace `avadisabelle/workspace-openclaw`) and reviewed by Guillaume at
`/ava/consultations`.

Companion: `jgwill/Miadi#375`. Episode: ep023
(`ava-miadi-consultation-guillaume-claude-64`).

## Layout

```
app/ava/consultations/files/
  <id>/
    consultation.json        # canonical record (always written)
    <viz>.html               # optional visualization payload
    <feedback>.md            # optional source markdown payload
```

`<id>` is slug-sanitized server-side (`[a-zA-Z0-9._-]`).

## POST /api/ava/consultations

Create or overwrite a consultation. Body (JSON):

| Field | Required | Notes |
|-------|----------|-------|
| `id` | yes | becomes the dir name (sanitized) |
| `title` | no | defaults to `id` |
| `date` | no | `YYYY-MM-DD`, defaults to today |
| `status` | no | `open` \| `received` \| `synthesized` (default `open`) |
| `session` | no | originating session name |
| `refs` | no | `{ label: path }` reference map |
| `aspects` | no | array (see below) |
| `visualizationHtml` | no | full HTML; written to a `.html` file |
| `visualizationFilename` | no | defaults to `<id>.html` |
| `markdownContent` | no | source markdown; written to a `.md` file |
| `markdownFilename` | no | defaults to `<id>.md` |

### Aspect

```jsonc
{
  "id": "what-did-you-mean-most",
  "prompt": "What did you mean most?",
  "type": "single-choice",          // single-choice | multi | table | free
  "options": ["Internal protocol", "Article seed", "Visual demo"],
  "selected": null,                  // string | string[] | null
  "feedback": ""                     // Guillaume's note
}
```

## GET /api/ava/consultations

- no query → list of summaries (`id, title, date, status, session, aspectCount, hasVisualization, updatedAt`).
- `?id=<id>` → one full record, with `visualizationHtml` / `markdownContent`
  inlined from the payload files so the page can render them.

## Notes for AvaClaw / Hermes / OpenClaw

- JSON is the interchange. The `local-display-consultation` skill's aspect
  structure (prompt + options + feedback) maps directly to `aspects[]`.
- The visualization is rendered in a **sandboxed iframe (`srcDoc`)** — no scripts
  execute. Inline styles are fine.
- Re-POST the same `id` to update status/selections after Guillaume responds.
