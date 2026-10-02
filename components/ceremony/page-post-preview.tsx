"use client";

/**
 * A Page post spoken in a circle, shown the way it will read on the Page:
 * the Page's name, the exact text with its links, the image, and where the
 * post stands (draft, approved by the facilitator, published).
 *
 * Ref: jgwill/Miadi#642
 */

import { imageSrcHere, linkRuns, type PagePost } from "@/lib/page-post";

export interface PagePostStatus {
  /** Names of facilitators who witnessed this exact version. */
  approvedBy: string[];
  /** The permalink a receipt turn gave for this version. */
  permalink?: string;
}

export function PagePostPreview({ post, status }: { post: PagePost; status: PagePostStatus }) {
  const initial = post.page.trim().charAt(0).toUpperCase() || "P";
  const state = status.permalink ? "Published" : status.approvedBy.length ? `Approved by ${status.approvedBy.join(", ")}` : "Draft · not posted";
  return (
    <div className="overflow-hidden rounded-lg border bg-background">
      <div className="flex items-center gap-3 px-3 pt-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground">{initial}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {post.pageUrl ? <a href={post.pageUrl} target="_blank" rel="noreferrer" className="hover:underline">{post.page}</a> : post.page}
          </p>
          <p className="text-xs text-muted-foreground">{post.version ? `${post.version} · ` : ""}{state}</p>
        </div>
      </div>
      <p className="whitespace-pre-wrap break-words px-3 py-3 text-[15px] leading-relaxed">
        {linkRuns(post.text).map((run, i) =>
          run.href ? <a key={i} href={run.href} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">{run.text}</a> : <span key={i}>{run.text}</span>,
        )}
      </p>
      {post.image && <img src={imageSrcHere(post.image)} alt={`Image for the ${post.page} post`} className="block w-full border-t object-cover" loading="lazy" />}
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t px-3 py-2 text-xs text-muted-foreground">
        {status.permalink && <a href={status.permalink} target="_blank" rel="noreferrer" className="underline">See it on the Page</a>}
        {post.episode && <a href={post.episode} target="_blank" rel="noreferrer" className="underline">The episode it comes from</a>}
      </div>
    </div>
  );
}
