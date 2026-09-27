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
  /** Which link targets survive; react-markdown's default strips unknown schemes. */
  urlTransform?: Options["urlTransform"]
}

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
              properties: { className: ["md-anchor"], ariaLabel: "Link to this section" },
              content: { type: "text", value: "#" },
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
