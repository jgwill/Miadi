/**
 * @miadi/episode-ui — the episode-vessel experience, as React.
 *
 * gmtermux proved this experience on a phone in vanilla JS
 * (`web/lib/file-browser.js`, `web/lib/fullscreen-editor.js`,
 * `web/lib/episode-shelf-filter.js`) where no React surface could reach it. The
 * Miadi episode room meanwhile rendered its files as text it could not open.
 * These components are that experience in a form both can hold.
 *
 * The contract, in one line: **data and callbacks in, intent out.** No
 * component fetches, holds a URL or token, knows a chronicle root, or decides
 * what a person is allowed to do. The host resolves capabilities (see
 * `@miadi/episode-vessel/permissions`) and remains the authority; a capability
 * here decides only what is offered.
 *
 * Styles are one stylesheet of plain classes over CSS custom properties:
 * `import "@miadi/episode-ui/styles.css"`, or write your own against the same
 * class names.
 */

export { EpisodeFileBrowser, type EpisodeFileBrowserProps } from "./file-browser.js"
export {
  EpisodeTextEditor,
  EpisodeTextViewer,
  type EpisodeTextEditorProps,
  type EpisodeTextViewerProps,
  type SaveOutcome,
} from "./text-editor.js"
export {
  CeremonyNoteEditor,
  CeremonyAttachments,
  type CeremonyNoteEditorProps,
  type CeremonyAttachmentsProps,
} from "./ceremony.js"
export { EpisodeShelfFilter, type EpisodeShelfFilterProps } from "./shelf-filter.js"
export {
  DEFAULT_THEME,
  themeVars,
  formatBytes,
  iconFor,
  type FileKind,
  type EpisodeFileView,
  type FileRevisionView,
  type EpisodeTextView,
  type EpisodeCapabilitiesView,
  type CeremonyAttachmentView,
  type EpisodeShelfEntry,
  type EpisodeUITheme,
} from "./types.js"
