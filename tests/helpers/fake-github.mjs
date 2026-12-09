/**
 * A GitHub that answers the few routes Weaverbird's reader asks (tests only).
 * `calls` records each URL and the authorization it carried.
 */
export const SHA = "dfd5b2ce8905953ae6aa821cb2ce6962f35c9515"
export const FORK_SHA = "1111111111111111111111111111111111111111"
export const MAIN_SHA = "66d6ec8449d8431f55a36d724b8a801316d3f138"
export const ERD_PATH = "rispecs/shorts-registration/shorts-registration.erdf.json"
export const ERD = { settings: { name: "ShortsRegistration" }, entities: [{ name: "Screenwalk", attributes: [{ name: "id", key: "pk", type: "string" }] }, { name: "Short", attributes: [{ name: "id", key: "pk", type: "string" }] }], relationships: [{ from: "Screenwalk", to: "Short", cardinality: "1:N" }] }

export function fakeGithub(overrides = {}) {
  const calls = []
  // files: "<repository>@<commit>:<path>" -> text
  const files = { [`jgwill/Miadi@${SHA}:${ERD_PATH}`]: JSON.stringify(ERD), [`gerico/Miadi@${FORK_SHA}:${ERD_PATH}`]: JSON.stringify({ ...ERD, settings: { name: "FromTheFork" } }), ...(overrides.files ?? {}) }
  // refs: "<repository>@<ref>" -> commit
  const refs = { "jgwill/Miadi@feature/shorts-registration-spec": SHA, "jgwill/Miadi@main": MAIN_SHA, ...(overrides.refs ?? {}) }
  const pulls = overrides.pulls ?? [
    { number: 1195, html_url: "https://github.com/jgwill/Miadi/pull/1195", title: "rispecs/shorts-registration", head: { sha: SHA, ref: "feature/shorts-registration-spec", repo: { full_name: "jgwill/Miadi" } } },
    { number: 1200, html_url: "https://github.com/jgwill/Miadi/pull/1200", title: "from a fork", head: { sha: FORK_SHA, ref: "patch-1", repo: { full_name: "gerico/Miadi" } } },
  ]
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
  const text = (body, status = 200) => new Response(body, { status, headers: { "content-type": "text/plain" } })
  const impl = async (input, init = {}) => {
    const url = new URL(String(input))
    const headers = new Headers(init.headers)
    calls.push({ url: url.pathname + url.search, authorization: headers.get("authorization"), accept: headers.get("accept") })
    if (overrides.down) throw new TypeError("fetch failed")
    const p = decodeURIComponent(url.pathname)
    let m
    if ((m = /^\/repos\/([^/]+\/[^/]+)$/.exec(p))) return json({ full_name: m[1], default_branch: "main" })
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/pulls$/.exec(p))) return json(pulls.filter((x) => `${x.html_url}`.includes(m[1])))
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/pulls\/(\d+)$/.exec(p))) {
      const pull = pulls.find((x) => x.number === Number(m[2]) && x.html_url.includes(m[1]))
      return pull ? json(pull) : json({ message: "Not Found" }, 404)
    }
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/commits\/(.+)$/.exec(p))) {
      const sha = refs[`${m[1]}@${m[2]}`] ?? (/^[0-9a-f]{40}$/.test(m[2]) ? m[2] : null)
      return sha ? text(sha) : json({ message: "No commit found" }, 422)
    }
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/contents\/(.+)$/.exec(p))) {
      const ref = url.searchParams.get("ref")
      const commit = refs[`${m[1]}@${ref}`] ?? ref
      const body = files[`${m[1]}@${commit}:${m[2]}`]
      if (body === undefined) return json({ message: "Not Found" }, 404)
      // The resolver asks with the JSON media type (is it there?); the reader asks for the raw file.
      if (headers.get("accept") === "application/vnd.github.raw+json") return text(body)
      return json({ type: "file", path: m[2] })
    }
    return json({ message: "Not Found" }, 404)
  }
  return { impl, calls }
}
