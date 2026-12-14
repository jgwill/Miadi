import { ExternalLink, FileText, Pencil, SquarePlay } from "lucide-react"
import { CopyLinkButton } from "@/components/copy-link-button"
import { CopyMarkdownButton } from "@/components/copy-markdown-button"

export function ReviewReaderToolbar({ id, videoId, hasTranscript, markdown, canEdit }: {
  id: string
  videoId?: string | null
  hasTranscript: boolean
  markdown: string
  canEdit: boolean
}) {
  const videoUrl = videoId ? `https://youtu.be/${videoId}` : null
  const links = [
    ...(videoUrl ? [{ label: "Watch source", href: videoUrl, Icon: SquarePlay }] : []),
    { label: "Open in the factory", href: `https://miadi.sanctuaireagentique.com/reviews/${id}`, Icon: ExternalLink },
    ...(hasTranscript ? [{ label: "View transcript", href: `/review/${id}/transcript`, Icon: FileText }] : []),
  ]
  return (
    <div className="reader-tools" role="group" aria-label="Review actions">
      {videoUrl && <CopyLinkButton reader label="Copy YouTube link" value={videoUrl} />}
      {links.map(({ label, href, Icon }) => (
        <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}>
          <Icon size={18} aria-hidden="true" />
        </a>
      ))}
      <CopyLinkButton reader copyIcon label="Copy review link" value={`/review/${id}`} />
      <CopyMarkdownButton markdown={markdown} />
      {canEdit && <a className="reader-edit" href={`/review/manage?selected=${id}#editor`} title="Edit review">
        <Pencil size={16} aria-hidden="true" /> Edit
      </a>}
    </div>
  )
}
