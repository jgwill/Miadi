/**
 * /weaverbird?address=<rise address>: a drawing kept in a repository, on the canvas
 * (rispecs/weaverbird/SPEC.md). The page a person opens, signed in at /me; the agent's door is
 * GET /api/weaverbird/drawing, and both pass the same gate (lib/weaverbird/access.ts). The
 * request's own headers are what the gate reads: the identity cookie, or a bearer token sent by
 * an agent's browser.
 */

import type { Metadata } from "next"
import { headers } from "next/headers"
import { ArrowRight, ArrowUpRight, CircleSlash, FileCode2, GitBranch, GitCommitHorizontal, GitPullRequest, Info, KeyRound, Link2, LogIn, Pin, Shapes, TriangleAlert, Waypoints } from "lucide-react"
import { FONT_MONO, FONT_SANS, PALETTE } from "@/app/chronicle/lib/theme"
import { pageTitle } from "@/lib/page-title"
import { requireWeaverbirdReader } from "@/lib/weaverbird/access"
import { parseDrawingAddress, readRepoDrawing, weaverbirdGithubToken, weaverbirdKind, type RepoDrawing, type WeaverbirdKind } from "@/lib/weaverbird/repo-drawing"
import { CopyLine, WeaverbirdBoard } from "./WeaverbirdBoard"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: pageTitle("Weaverbird") }

const EXAMPLE = "rise://jgwill/Miadi/rispecs/shorts-registration/shorts-registration.erdf.json@pull/1195"
const KIND_WORD: Record<WeaverbirdKind, string> = { machine: "state machine", erd: "data", sequence: "scenario", decision: "decision model", system: "system" }
const SOUTH_INK = "#ff7b72"
/** How the drawing was found, as a glyph and its word (critic U10). A recorded commit is not the drawing as it is now: south ink. */
const FOUND = {
  asked: { Icon: Pin, word: "as asked", color: PALETTE.faint },
  "pull-request": { Icon: GitPullRequest, word: "on its pull request", color: PALETTE.faint },
  "default-branch": { Icon: GitBranch, word: "on the default branch", color: PALETTE.faint },
  "recorded-commit": { Icon: GitCommitHorizontal, word: "at a recorded commit, not where it lives now", color: SOUTH_INK },
} as const

/**
 * The agent's whole request as a command a shell runs: the token's header, the host this page
 * answered on, and the address (`:`, `/` and `@` stay readable in a query). Second pass U10,
 * third pass U30.
 */
function agentLine(origin: string, address: string | null) {
  const q = address ? encodeURIComponent(address).replace(/%2F/g, "/").replace(/%3A/g, ":").replace(/%40/g, "@") : "RISE_ADDRESS"
  return `curl -H "Authorization: Bearer $MIADI_PERSON_TOKEN" "${origin}/api/weaverbird/drawing?address=${q}"`
}

async function originOf() {
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"
  const local = /^(127\.|localhost|\[::1\])/.test(host)
  return `${h.get("x-forwarded-proto") ?? (local ? "http" : "https")}://${host}`
}

/** File names and addresses inside a sentence, set in mono (second pass U12). */
function withMono(text: string) {
  return text.split(/(rise:\/\/[^\s,]+|[^\s,]*\.(?:smdf|erdf|sqdf|dmdf|sysdf)\.json|@[^\s,]+)/).map((part, i) =>
    i % 2 ? (
      <code key={i} style={{ fontFamily: FONT_MONO, fontSize: "0.9em" }}>
        {part}
      </code>
    ) : (
      part
    ),
  )
}

/** The address asked for, on one line cut at its start so its file shows, whole in `title` (fourth pass U41, U47). */
function AddressLine({ address }: { address: string }) {
  return (
    <div style={{ marginTop: 6, display: "flex", gap: 6, minWidth: 0, color: PALETTE.faint, fontSize: 13 }}>
      <span style={{ flex: "0 0 auto" }}>Asked for:</span>
      <code title={address} style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.textDim, minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }}>
        {"\u200e" + address + "\u200e"}
      </code>
    </div>
  )
}

/** A system's members, each by its own address beside the system, at the system's pin (fourth pass U42). */
function membersOf(drawing: RepoDrawing): { path: string; address: string; kind: WeaverbirdKind }[] {
  const members = (drawing.definition as { members?: { path?: unknown }[] }).members
  if (!Array.isArray(members)) return []
  const [base, pin] = drawing.address.split("@")
  const dir = base.slice(0, base.lastIndexOf("/") + 1)
  return members.flatMap((m) => {
    const path = typeof m?.path === "string" ? m.path : ""
    const kind = path && !path.includes("..") ? weaverbirdKind(path) : null
    return kind ? [{ path, kind, address: `${dir}${path}${pin ? `@${pin}` : ""}` }] : []
  })
}

/** How much the drawing holds, as a fact (second pass U2). */
function countsOf(kind: WeaverbirdKind, definition: unknown): string | null {
  const d = definition as { entities?: unknown[]; relationships?: unknown[]; participants?: unknown[]; messages?: unknown[] }
  if (kind === "erd" && Array.isArray(d.entities)) return `${d.entities.length} entities, ${d.relationships?.length ?? 0} relations`
  if (kind === "sequence" && Array.isArray(d.participants)) return `${d.participants.length} participants, ${d.messages?.length ?? 0} messages`
  return null
}

type View =
  | { kind: "signin" }
  | { kind: "forbidden"; message: string }
  | { kind: "empty" }
  | { kind: "refused"; status: number; error: string; checked?: string[]; hint?: string }
  | { kind: "drawing"; drawing: RepoDrawing }

/**
 * The row shape of app/chronicle/components/Reference.tsx (`ROW`, `ROW_CLASS`), written here: that
 * module is a client module, and a constant imported from it into this server page arrives as a
 * client reference, not as the style.
 */
const ROW = {
  display: "flex", alignItems: "center", gap: 8, minWidth: 0, minHeight: 40, boxSizing: "border-box",
  padding: "3px 3px 3px 10px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10,
} as const
const ROW_CLASS = "miadi-row"

const ICON_BUTTON = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto",
  width: 34, height: 34, borderRadius: 9, border: `1px solid ${PALETTE.border}`,
} as const

async function viewFor(address: string): Promise<View> {
  const gate = await requireWeaverbirdReader(new Request("http://weaverbird.local/weaverbird", { headers: await headers() }))
  if (gate.response) {
    if (gate.response.status === 401) return { kind: "signin" }
    const body = (await gate.response.json().catch(() => ({}))) as { message?: string; error?: string }
    if (gate.response.status === 403) return { kind: "forbidden", message: body.message ?? "Your role does not open drawings in Weaverbird." }
    return { kind: "refused", status: gate.response.status, error: body.error ?? "The factory could not say who you are." }
  }
  if (!address) return { kind: "empty" }
  const parsed = parseDrawingAddress(address)
  if (!parsed.ok) return { kind: "refused", status: parsed.status, error: parsed.error, hint: parsed.hint }
  const result = await readRepoDrawing(parsed.value, { token: weaverbirdGithubToken() })
  if (!result.ok) return { kind: "refused", status: result.status, error: result.error, checked: result.checked }
  return { kind: "drawing", drawing: result.drawing }
}

/** A notice. `plain` drops the row's border and fill, so an explanation never reads as a field (second pass U8). */
function Notice({ icon, children, tone = PALETTE.textDim, plain = false }: { icon: React.ReactNode; children: React.ReactNode; tone?: string; plain?: boolean }) {
  const shape = plain ? { display: "flex", gap: 8, padding: "2px 0 2px 11px" } : { ...ROW, padding: "9px 12px 9px 10px" }
  return (
    <div className={plain ? undefined : ROW_CLASS} style={{ ...shape, alignItems: "flex-start", color: tone, fontSize: 14, lineHeight: 1.45 }}>
      <span style={{ flex: "0 0 auto", display: "inline-flex", paddingTop: 2 }}>{icon}</span>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  )
}

/** An outbound row: kind icon and word, the identity in gold (it is the link), ArrowUpRight in the action column (U35). */
function OpenRow({ href, icon, kind, words, label, external = false, here = false }: { href: string; icon: React.ReactNode; kind: string; words: string; label: string; external?: boolean; here?: boolean }) {
  const Action = here ? ArrowRight : ArrowUpRight
  return (
    <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})} className={`${ROW_CLASS} miadi-press`} style={{ ...ROW, textDecoration: "none", fontFamily: FONT_MONO, fontSize: 11 }} title={label} aria-label={label}>
      <span style={{ flex: "0 0 auto", display: "inline-flex", color: PALETTE.faint }}>{icon}</span>
      <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>{kind}</span>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1, direction: "rtl", textAlign: "left", color: PALETTE.accent }}>{"\u200e" + words + "\u200e"}</span>
      <span style={{ ...ICON_BUTTON, color: PALETTE.accent }} aria-hidden>
        <Action size={16} strokeWidth={1.9} />
      </span>
    </a>
  )
}

export default async function WeaverbirdPage({ searchParams }: { searchParams: Promise<{ address?: string | string[] }> }) {
  const q = await searchParams
  const address = (Array.isArray(q.address) ? q.address[0] : q.address)?.trim() ?? ""
  const view = await viewFor(address)
  const origin = await originOf()
  const here = `/weaverbird${address ? `?address=${encodeURIComponent(address)}` : ""}`
  const exampleHref = `/weaverbird?address=${encodeURIComponent(EXAMPLE)}`
  const icon = (Icon: typeof LogIn, color: string = PALETTE.faint) => <Icon size={16} strokeWidth={1.9} color={color} aria-hidden style={{ flex: "0 0 auto" }} />

  return (
    <main style={{ minHeight: "100vh", background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS }}>
      <style>{`.weaverbird-address::placeholder { color: ${PALETTE.faint}; } .weaverbird-address { font-size: 12px; } @media (max-width: 600px) { .weaverbird-address { font-size: 16px; } } .weaverbird-address:focus-visible { outline: 2px solid ${PALETTE.accent}; outline-offset: 2px; border-radius: 6px; } .miadi-facts.weaverbird-facts > *::before { content: "·"; display: inline-block; width: 1.6em; margin: 0; text-align: center; color: ${PALETTE.faint2}; }`}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 14px 48px", display: "grid", gap: 12 }}>
        <header style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <Waypoints size={20} strokeWidth={1.9} color={PALETTE.textDim} aria-hidden style={{ flex: "0 0 auto", alignSelf: "center" }} />
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Weaverbird</h1>
          <span style={{ color: PALETTE.faint, fontSize: 13 }}>drawings kept in repositories, opened with a Miadi token</span>
        </header>

        {/* Signed out or refused, the address field opens nothing: it is shown once the gate admits (critic U3). */}
        {view.kind !== "signin" && view.kind !== "forbidden" && (
        <form method="get" action="/weaverbird" className={ROW_CLASS} style={{ ...ROW }}>
          {icon(Link2)}
          <label htmlFor="weaverbird-address" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            Drawing address
          </label>
          <input
            id="weaverbird-address"
            className="weaverbird-address"
            name="address"
            defaultValue={address}
            placeholder="rise://owner/repo/path.erdf.json@branch"
            spellCheck={false}
            autoComplete="off"
            style={{ flex: 1, minWidth: 0, height: 32, background: "transparent", border: 0, color: PALETTE.textDim, fontFamily: FONT_MONO }}
          />
          <button type="submit" className="miadi-press" title="Open the drawing" aria-label="Open the drawing" style={{ ...ICON_BUTTON, color: PALETTE.accent }}>
            <ArrowRight size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          </button>
        </form>
        )}

        {view.kind === "signin" && (
          <>
            <Notice icon={icon(KeyRound)}>
              A drawing opens for a person signed in at /me, or for an agent that sends its own Miadi token as <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>Authorization: Bearer</code>. Nothing is drawn before that.
              {address && <AddressLine address={address} />}
            </Notice>
            {/* /me sends the person back here once they are in (second pass U4). */}
            <OpenRow href={`/me?next=${encodeURIComponent(here)}`} icon={icon(LogIn)} kind="sign in" words="/me" label={address ? "Sign in at /me, then come back to this drawing" : "Sign in at /me, then come back here"} />
            <CopyLine kind="agent" line={agentLine(origin, address || null)} />
          </>
        )}

        {view.kind === "forbidden" && (
          <>
            <Notice icon={icon(CircleSlash, SOUTH_INK)}>{view.message}</Notice>
            <OpenRow href={`/me?next=${encodeURIComponent(here)}`} icon={icon(LogIn)} kind="sign in" words="/me" label="Sign in as someone else at /me, then come back here" />
          </>
        )}

        {view.kind === "empty" && (
          <>
            <Notice plain icon={icon(Info)}>
              A drawing's address is its <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>rise://</code> address, pinned with <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@&lt;branch&gt;</code>, <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@pull/&lt;n&gt;</code> or <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@&lt;commit&gt;</code>, or not pinned to open it where it lives now.
            </Notice>
            <OpenRow href={exampleHref} here icon={icon(Shapes)} kind="example" words={EXAMPLE} label={`Open the example drawing: ${EXAMPLE}`} />
          </>
        )}

        {view.kind === "refused" && (
          <Notice icon={icon(view.status === 502 ? TriangleAlert : CircleSlash, SOUTH_INK)}>
            <div style={{ color: PALETTE.text }}>{withMono(view.error)}</div>
            {view.hint && !view.error.startsWith("Not a drawing") && <div style={{ marginTop: 4, color: PALETTE.faint, fontSize: 13 }}>An address: {withMono(view.hint)}</div>}
            {address && <AddressLine address={address} />}
            {view.checked && view.checked.length > 0 && (
              <ol style={{ margin: "6px 0 0", paddingLeft: 18, color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 11, lineHeight: 1.6 }}>
                {view.checked.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ol>
            )}
          </Notice>
        )}
        {view.kind === "refused" && <OpenRow href={exampleHref} here icon={icon(Shapes)} kind="example" words={EXAMPLE} label={`Open the example drawing: ${EXAMPLE}`} />}

        {view.kind === "drawing" && (
          <>
            <div style={{ display: "grid", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                <span style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 }}>{KIND_WORD[view.drawing.kind]}</span>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, overflowWrap: "anywhere" }}>{view.drawing.name}</h2>
              </div>
              {/* Every fact carries its dot and the line starts one dot left, clipped: a wrapped line never opens on a dot (critic U12). */}
              <div style={{ overflow: "hidden" }}>
              <div className="miadi-facts weaverbird-facts" style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 11.5, display: "flex", flexWrap: "wrap", rowGap: 2, marginLeft: "-1.6em" }}>
                <span>{view.drawing.source.repository}</span>
                <span title={view.drawing.source.ref}>{view.drawing.source.ref}</span>
                <span title={view.drawing.source.commit}>{view.drawing.source.commit.slice(0, 8)}</span>
                {(() => {
                  const f = FOUND[view.drawing.source.found]
                  return (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: f.color }}>
                      <f.Icon size={13} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                      {f.word}
                    </span>
                  )
                })()}
                {view.drawing.source.pull && (
                  <a
                    href={view.drawing.source.pull.url}
                    target="_blank"
                    rel="noreferrer"
                    title={`Open pull request #${view.drawing.source.pull.number} on GitHub, in a new tab${view.drawing.source.pull.title ? `: ${view.drawing.source.pull.title}` : ""}`}
                    aria-label={`Open pull request #${view.drawing.source.pull.number} on GitHub, in a new tab`}
                    // The link and its arrow, with a 35 px touch target that keeps the line's height (third pass U24).
                    style={{ color: PALETTE.accent, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 2, padding: "9px 6px", margin: "-9px -6px" }}
                    className="miadi-press"
                  >
                    #{view.drawing.source.pull.number}
                    <ArrowUpRight size={12} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
                  </a>
                )}
                {countsOf(view.drawing.kind, view.drawing.definition) && <span>{countsOf(view.drawing.kind, view.drawing.definition)}</span>}
              </div>
              </div>
            </div>
            <WeaverbirdBoard kind={view.drawing.kind} definition={view.drawing.definition} name={view.drawing.name} />
            {view.drawing.kind === "system" &&
              membersOf(view.drawing).map((m) => (
                <OpenRow key={m.path} href={`/weaverbird?address=${encodeURIComponent(m.address)}`} here icon={icon(Shapes)} kind={KIND_WORD[m.kind]} words={m.path} label={`Open ${m.path} in Weaverbird`} />
              ))}
            <OpenRow
              href={view.drawing.source.url}
              external
              icon={icon(FileCode2)}
              kind="file"
              words={view.drawing.source.path.split("/").pop() ?? view.drawing.source.path}
              label={`Open ${view.drawing.source.path} at ${view.drawing.source.commit.slice(0, 8)} on GitHub, in a new tab`}
            />
            <CopyLine kind="agent" line={agentLine(origin, `${view.drawing.address.split("@")[0]}@${view.drawing.source.commit}`)} />
          </>
        )}
      </div>
    </main>
  )
}
