import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, ArrowUpRight, CircleCheck, CircleDashed, ListChecks } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { REQUEST_STATE_LABEL, TEACHING_CRITERIA, TEACHING_STEPS as STEPS } from "@/packages/teachings/src/index"
import { FACTS, ICON, RequestStateGlyph, SectionTitle, TeachingsShell } from "../components"
import { stewardship } from "../lib/stewardship"
import { currentTeachingPrompts } from "../lib/prompts"
import { PromptEditor } from "../prompt-editor"

export const metadata: Metadata = { title: pageTitle("How a teaching is written · Teachings") }
export const dynamic = "force-dynamic"

/**
 * How a teaching is written: the steps a request passes through, the criteria a draft is read against, and the
 * prompt each step reads. A steward revises a prompt here and the next run of the step reads the new version;
 * anyone signed in may read them. The first version of a teaching is never the last. Episode 573, S7.
 */
export default async function ProcessPage() {
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref("/teachings/process"))
  const [rights, prompts] = await Promise.all([stewardship(identity), currentTeachingPrompts()])
  return (
    <TeachingsShell>
      <Link href="/teachings" className="miadi-press" style={{ alignItems: "center", color: PALETTE.textDim, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
        <ArrowLeft aria-hidden size={15} strokeWidth={1.9} style={ICON} />
        Teachings
      </Link>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 24, gap: 10, margin: "12px 0 6px" }}>
        <ListChecks aria-hidden size={24} strokeWidth={1.8} style={ICON} />
        How a teaching is written
      </h1>
      <p style={{ color: PALETTE.textDim, fontSize: 15, lineHeight: 1.55, margin: "0 0 10px" }}>
        A first version is never the last. A request is evaluated, outlined, drafted, read against the criteria below, and revised from what the reading and the readers found, as many times as it takes. Each step reads a prompt kept in the ceremonial store, and a steward revises it here.
      </p>
      <p style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.55, margin: "0 0 18px" }}>
        {rights.steward ? "You steward teachings: you may revise each prompt." : rights.reviewer ? "You review teachings: you may write notes on a request and move it between review and revision. Revising a prompt takes the right to steward them." : "You may read each prompt. Revising one takes the right to steward teachings, which an admin gives."}
      </p>

      <section style={{ borderTop: `1px solid ${PALETTE.border}`, paddingTop: 14 }}>
        <SectionTitle icon={<ListChecks aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>The criteria a draft is read against</SectionTitle>
        <ul style={{ color: PALETTE.textDim, display: "grid", fontSize: 14, gap: 4, lineHeight: 1.5, listStyle: "none", margin: 0, padding: 0 }}>
          {TEACHING_CRITERIA.split("\n").map((line) => {
            const [code, ...rest] = line.split(" ")
            return (
              <li key={code} style={{ display: "flex", gap: 8 }}>
                <span style={{ color: PALETTE.text, fontFamily: FONT_MONO, fontSize: 13, minWidth: 28 }}>{code}</span>
                <span>{rest.join(" ")}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <ol style={{ display: "grid", gap: 14, listStyle: "none", margin: "24px 0 0", padding: 0 }}>
        {STEPS.map((s, i) => {
          const prompt = prompts.find((p) => p.step === s.step)!
          return (
            <li key={s.step} style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, display: "grid", gap: 8, padding: "12px 12px" }}>
              <h2 style={{ color: PALETTE.text, fontSize: 16, fontWeight: 650, lineHeight: 1.35, margin: 0 }}>
                {i + 1}. {s.label}
              </h2>
              <p style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.5, margin: 0 }}>{s.produces}</p>
              <p className="miadi-facts" style={FACTS}>
                {s.stage && (
                  <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
                    <RequestStateGlyph state={s.stage} />
                    {REQUEST_STATE_LABEL[s.stage]}
                  </span>
                )}
                <span title={s.prompt}>{s.prompt}</span>
                <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
                  {prompt.version === null ? <CircleDashed aria-hidden size={13} strokeWidth={1.9} style={ICON} /> : <CircleCheck aria-hidden size={13} strokeWidth={1.9} style={ICON} />}
                  {prompt.version === null ? "built-in text, not saved yet" : `version ${prompt.version}`}
                </span>
              </p>
              {prompt.note && !prompt.note.startsWith("No version") && <p style={{ color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, margin: 0 }}>{prompt.note}</p>}
              {prompt.page && (
                <a href={prompt.page} target="_blank" rel="noreferrer" className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
                  Open it in the tracing provider
                  <ArrowUpRight aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                </a>
              )}
              <PromptEditor step={s.step} name={s.prompt} text={prompt.text} version={prompt.version} canEdit={rights.steward} variables={s.variables} />
            </li>
          )
        })}
      </ol>
    </TeachingsShell>
  )
}
