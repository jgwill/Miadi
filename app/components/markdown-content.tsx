"use client"

// Markdown rendering with Mermaid diagram support (force rebuild)
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import { fileHrefToViewerUrl } from "@/app/v/rewrite-file-links"

interface MarkdownContentProps {
  content: string
}

export function MarkdownContent({ content }: MarkdownContentProps) {
  // Custom components for ReactMarkdown
  const components = {
    a({ href, children, ...props }: any) {
      const viewerUrl = href ? fileHrefToViewerUrl(href) : null
      return (
        <a href={viewerUrl ?? href} {...props}>
          {children}
        </a>
      )
    },
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || "")
      const language = match && match[1] ? match[1] : ""

      if (!inline && language === "mermaid") {
        return <MermaidRenderer chart={String(children).replace(/\n$/, "")} />
      }

      // For inline code, use simple inline styling
      if (inline) {
        return (
          <code
            className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded text-sm font-mono text-gray-800 dark:text-gray-200"
            {...props}
          >
            {children}
          </code>
        )
      }

      // For block code, return just the code element without pre wrapper
      // ReactMarkdown will handle the pre wrapper appropriately
      return (
        <code className={`language-${language} text-gray-800 dark:text-gray-200 block`} {...props}>
          {String(children).replace(/\n$/, "")}
        </code>
      )
    },
    pre({ children, ...props }: any) {
      // Handle pre elements properly
      return (
        <div className="my-4">
          <pre
            className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto text-sm font-mono whitespace-pre-wrap"
            {...props}
          >
            {children}
          </pre>
        </div>
      )
    },
    // Handle paragraphs to ensure they don't contain block elements
    p({ children, ...props }: any) {
      return (
        <p className="mb-4" {...props}>
          {children}
        </p>
      )
    },
    // Handle headings
    h1({ children, ...props }: any) {
      return (
        <h1 className="text-3xl font-bold mb-4 mt-6" {...props}>
          {children}
        </h1>
      )
    },
    h2({ children, ...props }: any) {
      return (
        <h2 className="text-2xl font-semibold mb-3 mt-5" {...props}>
          {children}
        </h2>
      )
    },
    h3({ children, ...props }: any) {
      return (
        <h3 className="text-xl font-medium mb-2 mt-4" {...props}>
          {children}
        </h3>
      )
    },
    // Handle lists
    ul({ children, ...props }: any) {
      return (
        <ul className="list-disc list-inside mb-4 space-y-1" {...props}>
          {children}
        </ul>
      )
    },
    ol({ children, ...props }: any) {
      return (
        <ol className="list-decimal list-inside mb-4 space-y-1" {...props}>
          {children}
        </ol>
      )
    },
    // Handle blockquotes
    blockquote({ children, ...props }: any) {
      return (
        <blockquote
          className="border-l-4 border-gray-300 dark:border-gray-600 pl-4 my-4 italic text-gray-700 dark:text-gray-300"
          {...props}
        >
          {children}
        </blockquote>
      )
    },
    // Handle horizontal rules
    hr({ ...props }: any) {
      return <hr className="my-6 border-gray-300 dark:border-gray-600" {...props} />
    },
  }

  return (
    <div className="prose prose-slate dark:prose-invert max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
        // Ensure proper handling of whitespace and line breaks
        skipHtml={false}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
