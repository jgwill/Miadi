/**
 * The review a link brings to an episode's add-review form:
 * `/chronicle/<episode or number>?review=<review>` opens the episode on its
 * Reviews card with the form open and the review field filled. The value is
 * anything the form accepts (the review page's address, its /json form,
 * `miadi-review:<uuid>`, or the uuid); the episode door checks it when the
 * person adds it. A value that names no review id fills nothing.
 */

const REVIEW_ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
const MAX_LENGTH = 500

export function reviewToLink(value: string | string[] | undefined): string | undefined {
  const first = (Array.isArray(value) ? value[0] : value)?.trim()
  if (!first || first.length > MAX_LENGTH || !REVIEW_ID.test(first)) return undefined
  return first
}
