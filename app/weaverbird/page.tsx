/**
 * /weaverbird?address=<rise address>: a drawing kept in a repository, on the canvas
 * (rispecs/weaverbird/SPEC.md). The page a person opens, signed in at /me; the agent's door is
 * GET /api/weaverbird/drawing, and both pass the same gate (lib/weaverbird/access.ts). The
 * request's own headers are what the gate reads: the identity cookie, or a bearer token sent by
 * an agent's browser.
 */

import type { Metadata } from "next"
import { headers } from "next/headers"
import { ArrowRight, CircleSlash, Link2, LogIn, TriangleAlert, Waypoints } from "lucide-react"
import { Reference } from "@/app/chronicle/components/Reference"
import { FONT_MONO, FONT_SANS, PALETTE } from "@/app/chronicle/lib/theme"
import { pageTitle } from "@/lib/page-title"
import { requireWeaverbirdReader } from "@/lib/weaverbird/access"
import { parseDrawingAddress, readRepoDrawing, weaverbirdGithubToken, type RepoDrawing, type WeaverbirdKind } from "@/lib/weaverbird/repo-drawing"
import { CopyLine, WeaverbirdBoard } from "./WeaverbirdBoard"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: pageTitle("Weaverbird") }

const EXAMPLE = "rise://jgwill/Miadi/rispecs/shorts-registration/shorts-registration.erdf.json@pull/1195"
const KIND_WORD: Record<WeaverbirdKind, string> = { machine: "state machine", erd: "data", sequence: "scenario", decision: "decision model", system: "system" }
const FOUND_WORD = { asked: "as asked", "pull-request": "on its pull request", "default-branch": "on the default branch", "recorded-commit": "at a recorded commit" } as const
const SOUTH_INK = "#ff7b72"

type View =
  | { kind: "signin" }
  | { kind: "forbidden"; message: string }
  | { kind: "empty" }
  | { kind: "refused"; status: number; error: string; checked?: string[] }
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
  if (!parsed.ok) return { kind: "refused", status: parsed.status, error: parsed.error }
  const result = await readRepoDrawing(parsed.value, { token: weaverbirdGithubToken() })
  if (!result.ok) return { kind: "refused", status: result.status, error: result.error, checked: result.checked }
  return { kind: "drawing", drawing: result.drawing }
}

function Notice({ icon, children, tone = PALETTE.textDim }: { icon: React.ReactNode; children: React.ReactNode; tone?: string }) {
  return (
    <div className={ROW_CLASS} style={{ ...ROW, padding: "9px 12px", alignItems: "flex-start", color: tone, fontSize: 14, lineHeight: 1.45 }}>
      <span style={{ flex: "0 0 auto", display: "inline-flex", paddingTop: 2 }}>{icon}</span>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  )
}

function OpenRow({ href, icon, kind, words }: { href: string; icon: React.ReactNode; kind: string; words: string }) {
  return (
    <a href={href} className={`${ROW_CLASS} miadi-press`} style={{ ...ROW, textDecoration: "none", fontFamily: FONT_MONO, fontSize: 11 }} title={words}>
      <span style={{ flex: "0 0 auto", display: "inline-flex", color: PALETTE.faint }}>{icon}</span>
      <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>{kind}</span>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1, direction: "rtl", textAlign: "left", color: PALETTE.accent }}>{"\u200e" + words + "\u200e"}</span>
      <span style={{ ...ICON_BUTTON, color: PALETTE.accent }} aria-hidden>
        <ArrowRight size={16} strokeWidth={1.9} />
      </span>
    </a>
  )
}

export default async function WeaverbirdPage({ searchParams }: { searchParams: Promise<{ address?: string | string[] }> }) {
  const q = await searchParams
  const address = (Array.isArray(q.address) ? q.address[0] : q.address)?.trim() ?? ""
  const view = await viewFor(address)
  const icon = (Icon: typeof LogIn, color: string = PALETTE.faint) => <Icon size={16} strokeWidth={1.9} color={color} aria-hidden style={{ flex: "0 0 auto" }} />

  return (
    <main style={{ minHeight: "100vh", background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS }}>
      <style>{`.weaverbird-address::placeholder { color: ${PALETTE.faint}; } .weaverbird-address:focus-visible { outline: 2px solid ${PALETTE.accent}; outline-offset: 2px; border-radius: 6px; }`}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 14px 48px", display: "grid", gap: 12 }}>
        <header style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <Waypoints size={20} strokeWidth={1.9} color={PALETTE.textDim} aria-hidden style={{ flex: "0 0 auto", alignSelf: "center" }} />
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Weaverbird</h1>
          <span style={{ color: PALETTE.faint, fontSize: 13 }}>drawings kept in repositories, opened with a Miadi token</span>
        </header>

        <form method="get" action="/weaverbird" className={ROW_CLASS} style={{ ...ROW }} role="search">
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
            style={{ flex: 1, minWidth: 0, height: 32, background: "transparent", border: 0, color: PALETTE.text, fontFamily: FONT_MONO, fontSize: 12 }}
          />
          <button type="submit" className="miadi-press" title="Open the drawing" aria-label="Open the drawing" style={{ ...ICON_BUTTON, color: PALETTE.accent }}>
            <ArrowRight size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          </button>
        </form>

        {view.kind === "signin" && (
          <>
            <Notice icon={icon(LogIn)}>Drawings open for a signed-in person or an agent with its own Miadi token. Nothing is drawn before that.</Notice>
            <OpenRow href="/me" icon={icon(LogIn)} kind="sign in" words="/me" />
          </>
        )}

        {view.kind === "forbidden" && <Notice icon={icon(CircleSlash, SOUTH_INK)}>{view.message}</Notice>}

        {view.kind === "empty" && (
          <>
            <Notice icon={icon(Link2)}>
              A drawing's address is its <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>rise://</code> address, pinned with <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@&lt;branch&gt;</code>, <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@pull/&lt;n&gt;</code> or <code style={{ fontFamily: FONT_MONO, fontSize: 12 }}>@&lt;commit&gt;</code>, or not pinned to open it where it lives now.
            </Notice>
            <OpenRow href={`/weaverbird?address=${encodeURIComponent(EXAMPLE)}`} icon={icon(Waypoints)} kind="example" words={EXAMPLE} />
          </>
        )}

        {view.kind === "refused" && (
          <Notice icon={icon(view.status === 502 ? TriangleAlert : CircleSlash, SOUTH_INK)}>
            <div style={{ color: PALETTE.text }}>{view.error}</div>
            {view.checked && view.checked.length > 0 && (
              <ol style={{ margin: "6px 0 0", paddingLeft: 18, color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 11, lineHeight: 1.6 }}>
                {view.checked.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ol>
            )}
          </Notice>
        )}

        {view.kind === "drawing" && (
          <>
            <div style={{ display: "grid", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
                <span style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 12 }}>{KIND_WORD[view.drawing.kind]}</span>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, overflowWrap: "anywhere" }}>{view.drawing.name}</h2>
              </div>
              <div className="miadi-facts" style={{ color: PALETTE.faint, fontFamily: FONT_MONO, fontSize: 11.5, display: "flex", flexWrap: "wrap", rowGap: 2 }}>
                <span>{view.drawing.source.repository}</span>
                <span title={view.drawing.source.ref}>{view.drawing.source.ref}</span>
                <span title={view.drawing.source.commit}>{view.drawing.source.commit.slice(0, 8)}</span>
                <span>{FOUND_WORD[view.drawing.source.found]}</span>
                {view.drawing.source.pull && <span title={view.drawing.source.pull.title}>#{view.drawing.source.pull.number}</span>}
              </div>
            </div>
            <WeaverbirdBoard kind={view.drawing.kind} definition={view.drawing.definition} name={view.drawing.name} />
            <Reference address={view.drawing.address} providerUrl={view.drawing.source.url} providerName="GitHub" />
            <CopyLine kind="agent" line={`GET /api/weaverbird/drawing?address=${encodeURIComponent(`${view.drawing.address.split("@")[0]}@${view.drawing.source.commit}`)}`} />
          </>
        )}
      </div>
    </main>
  )
}
