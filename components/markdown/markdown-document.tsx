/**
 * MarkdownDocument — one markdown reader for long-form documents.
 *
 * react-markdown on the unified pipeline, typeset by @tailwindcss/typography:
 *   - remark-gfm: tables, task lists, strikethrough, autolinks
 *   - remark-frontmatter: YAML frontmatter is parsed, never printed as text
 *   - remarkDocumentHeader: the opening (title, metadata, standfirst) becomes a
 *     header instead of body text — see ./remark-document-header.ts
 *   - rehype-slug + rehype-autolink-headings: every section is linkable
 *
 * Colours come from the typography plugin's `--tw-prose-*` variables, so a
 * surface with its own palette passes them through `style` (the Chronicle does,
 * see app/chronicle/lib/theme.ts `PROSE_VARS`). Without them it follows the
 * app's light/dark theme. Ref: jgwill/Miadi#506.
 */

import type { CSSProperties } from "react"
import ReactMarkdown, { type Components, type Options } from "react-markdown"
import remarkGfm from "remark-gfm"
import remarkFrontmatter from "remark-frontmatter"
import rehypeSlug from "rehype-slug"
import rehypeAutolinkHeadings from "rehype-autolink-headings"
import { cn } from "@/lib/utils"
import { remarkDocumentHeader } from "./remark-document-header"
import styles from "./markdown-document.module.css"

export interface MarkdownDocumentProps {
  children: string
  /** Lift the opening title, metadata and standfirst into a header. */
  header?: boolean
  /** A title the page already shows; the header omits a title equal to it. */
  pageTitle?: string
  /** Prefix for heading ids, so two documents on one page never share an anchor. */
  idPrefix?: string
  className?: string
  /** `--tw-prose-*` and `--md-*` variables for a surface with its own palette. */
  style?: CSSProperties
  /** Element overrides, merged over the defaults. */
  components?: Components
  /** The mark beside a heading copies the passage's address: the surface that sets this handles the press. */
  copiesPassages?: boolean
  /** Which link targets survive; react-markdown's default strips unknown schemes. */
  urlTransform?: Options["urlTransform"]
}

/** lucide's `Copy`, as the tree a heading's mark is made of (rehype, not React). */
const COPY_ICON = {
  type: "element" as const,
  tagName: "svg",
  properties: { viewBox: "0 0 24 24", width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", ariaHidden: "true" },
  children: [
    { type: "element" as const, tagName: "rect", properties: { width: 14, height: 14, x: 8, y: 8, rx: 2, ry: 2 }, children: [] },
    { type: "element" as const, tagName: "path", properties: { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" }, children: [] },
  ],
}
const COPIES = "Copy the web address of this passage"

const DEFAULT_COMPONENTS: Components = {
  // A wide table scrolls inside the column instead of widening the page.
  table: ({ node: _node, ...props }) => (
    <div className={styles.tableScroll}>
      <table {...props} />
    </div>
  ),
  a: ({ node: _node, href, ...props }) =>
    href && /^https?:\/\//.test(href) ? (
      <a href={href} target="_blank" rel="noreferrer" {...props} />
    ) : (
      <a href={href} {...props} />
    ),
}

export function MarkdownDocument({
  children,
  header = true,
  pageTitle,
  idPrefix = "",
  className,
  style,
  components,
  copiesPassages = false,
  urlTransform,
}: MarkdownDocumentProps) {
  const remarkPlugins: NonNullable<Options["remarkPlugins"]> = [remarkGfm, remarkFrontmatter]
  if (header) remarkPlugins.push([remarkDocumentHeader, { pageTitle }])

  return (
    <div className={cn("prose dark:prose-invert", styles.doc, className)} style={style}>
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        urlTransform={urlTransform}
        rehypePlugins={[
          [rehypeSlug, { prefix: idPrefix }],
          [
            rehypeAutolinkHeadings,
            {
              behavior: "append",
              test: ["h2", "h3", "h4"],
              properties: copiesPassages
                ? { className: ["md-anchor", "md-passage", "miadi-press"], title: COPIES, ariaLabel: COPIES }
                : { className: ["md-anchor"], ariaLabel: "Link to this section" },
              content: copiesPassages ? COPY_ICON : { type: "text", value: "#" },
            },
          ],
        ]}
        components={{ ...DEFAULT_COMPONENTS, ...components }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
