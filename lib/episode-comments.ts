/**
 * The comments of one episode, as its door and its page read them (jgwill/Miadi#1093;
 * rispecs/episode-participants/SPEC.md, P1).
 *
 * A comment is published through the connector and lives in its ledger. The
 * read model is the connector's own (`@miadi/connector/comments`), so the
 * page and `list_episode_comments` answer the same comments. This file adds
 * what only Miadi's host knows: whether another folder carries the episode's
 * number, and which of the episode's media files a comment's media names.
 *
 * Server-only. It reads; nothing here writes to the ledger or the chronicle.
 */

import { listEpisodeFiles, listEpisodes, parseEpisodeFolder } from "@miadi/episode-vessel"
import { current, type ConnectorRecord } from "@miadi/connector/records"
import { commentsOf, sameMedia, type CommentFilter, type EpisodeComment } from "@miadi/connector/comments"
import { isOutsideTheRoom } from "@/lib/chronicle-room"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { episodeFileUrl } from "@/app/chronicle/lib/episodeImage"
import { readLedger } from "@/lib/research"

/** Who reads a comment (D2's recommendation, and what the connector gives today). */
export const COMMENT_READERS = "Read by the people signed in to Miadi who may open this episode. A visitor reads no comment."

const VIDEO = /\.(mp4|webm|mov|m4v)$/i

export interface CommentMedia {
  /** The file's path inside the episode, as the vessel lists it. */
  path: string
  name: string
  kind: "audio" | "video"
  /** Where Miadi serves the file by byte range, to a reader who may open the episode. */
  url: string
}

export interface EpisodeCommentView extends EpisodeComment {
  /** The episode's media file the comment's anchor names, when exactly one answers to it. */
  media: CommentMedia | null
  /** How many of the episode's media files answer to the name: 0 when it holds none, 2 or more when a bare name is shared. */
  media_matches: number
}

export interface EpisodeCommentsOptions {
  /** The ledger's records, unfolded; read from the connector's state directory when absent. */
  ledger?: ConnectorRecord[]
  root?: string
}

/** The comments on the episode in this folder, in the read model's order. */
export function readEpisodeComments(folder: string, filter: CommentFilter = {}, options: EpisodeCommentsOptions = {}): EpisodeCommentView[] {
  const root = options.root ?? chronicleRoot()
  const number = parseEpisodeFolder(folder)?.number ?? null
  // A number two folders carry names neither: a comment that names the number alone is shown on no page.
  const shared = number !== null && listEpisodes({ root }).filter((episode) => episode.number === number).length > 1
  const comments = commentsOf(current(options.ledger ?? readLedger()), { number, folder, number_shared: shared }, filter)
  if (comments.length === 0) return []
  const files = listEpisodeFiles(folder, { root, include: (relativePath, kind) => kind === "media" && !isOutsideTheRoom(relativePath) })
  return comments.map((comment) => {
    const named = comment.anchor?.media
    const found = named ? files.filter((file) => sameMedia(file.relativePath, named)) : []
    const file = found.length === 1 ? found[0] : null
    return {
      ...comment,
      media_matches: found.length,
      media: file
        ? { path: file.relativePath, name: file.name, kind: VIDEO.test(file.name) ? "video" : "audio", url: episodeFileUrl(folder, file.relativePath) }
        : null,
    }
  })
}
