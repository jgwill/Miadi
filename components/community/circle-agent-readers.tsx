"use client";

/**
 * Which agents read a circle, and the circle's answer to them (Episode 580,
 * ruled by Guillaume on 2026-11-24). A member lets an agent that serves them
 * see their circles; the others admitted that member, not the agent, so the
 * circle answers for itself. Members read the list. Whoever manages the circle
 * may refuse; the facilitator it names, or an admin, may allow.
 *
 * Setting an answer changes who reads what was said here, so each one unfolds
 * what it does, one fact a line, before it is confirmed.
 */

import { useState } from "react";
import Link from "next/link";
import { Armchair, Ban, CircleCheck, CircleDashed, CircleDot, CirclePause, Eye, EyeOff, History, Undo2, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, type CircleAgentReadersView } from "@/lib/community/client";

const ICON = { flex: "0 0 auto" } as const;
type Answer = "allowed" | "refused" | null;
type Reader = CircleAgentReadersView["readers"][number];
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const names = (list: Reader[]) => [...new Set(list.map((r) => r.agent_name))].join(", ");

/** What the circle answers now, in one sentence. */
function standing(view: CircleAgentReadersView): string {
  if (view.answer?.answer === "allowed") return `The agents of its members may read this circle. ${view.answer.set_by_name} allowed it on ${day(view.answer.set_at)}.`;
  if (view.answer?.answer === "refused") return `This circle refuses the agents of its members. ${view.answer.set_by_name} refused them on ${day(view.answer.set_at)}.`;
  if (view.when_unset === "allowed") return "Nobody has answered yet. Until then the agents of its members may read this circle.";
  if (view.when_unset === "refused") return "Nobody has answered yet. Until then this circle refuses the agents of its members.";
  return `Nobody has answered yet. Until then only the agents of ${view.circle.facilitator_name}, its facilitator, read this circle.`;
}

/** What an answer will do: one fact a line, each with its icon. */
function plan(view: CircleAgentReadersView, answer: Answer): { icon: typeof Eye; text: string }[] {
  const reading = view.readers.filter((r) => r.sees);
  const held = view.readers.filter((r) => !r.sees);
  if (answer === "refused") {
    return [
      { icon: EyeOff, text: reading.length ? `${names(reading)} will stop reading this circle.` : "No agent reads this circle now. An agent a member brings later will be held back." },
      { icon: History, text: "What was already read stays read." },
      { icon: Armchair, text: "The members keep their seats." },
    ];
  }
  if (answer === "allowed") {
    return [
      { icon: Eye, text: held.length ? `${names(held)} will read every ceremony of this circle, past and to come.` : "No agent is held back now. An agent a member brings later will read this circle." },
      { icon: UserRound, text: "Each one reads through the member it serves, and speaks only from a seat of its own." },
    ];
  }
  return [
    { icon: Undo2, text: "The circle goes back to no answer." },
    { icon: UserRound, text: `Only the agents of ${view.circle.facilitator_name}, its facilitator, read it.` },
  ];
}

export function CircleAgentReaders({ view, onChanged }: { view: CircleAgentReadersView; onChanged: () => void | Promise<void> }) {
  const [pending, setPending] = useState<Answer | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const current: Answer = view.answer?.answer ?? null;

  async function confirm() {
    if (pending === undefined) return;
    setBusy(true);
    const r = await api(`/api/circles/${encodeURIComponent(view.circle.id)}/agent-readers`, { method: "PUT", json: { answer: pending } });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not set the answer");
    toast.success(pending === "refused" ? "The circle refuses the agents of its members" : pending === "allowed" ? "The agents of its members may read the circle" : "The circle has no answer again");
    setPending(undefined);
    await onChanged();
  }

  const StateIcon = current === "allowed" ? CircleCheck : current === "refused" ? Ban : CircleDashed;
  const choices: { answer: Answer; label: string; verb: string; icon: typeof Eye; may: boolean }[] = [
    { answer: "refused", label: "Refuse them", verb: "Refuse", icon: EyeOff, may: view.can.refuse },
    { answer: "allowed", label: "Let them read", verb: "Allow", icon: Eye, may: view.can.allow },
    { answer: null, label: "Back to no answer", verb: "Clear", icon: Undo2, may: view.can.allow },
  ];
  const offered = choices.filter((c) => c.may && c.answer !== current);
  const chosen = choices.find((c) => c.answer === pending);

  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 text-sm"><StateIcon aria-hidden size={16} strokeWidth={1.9} className="mt-0.5 text-muted-foreground" style={ICON} /><span>{standing(view)}</span></p>

      {view.readers.length === 0 ? (
        <p className="text-sm text-muted-foreground">No member has given an agent the view of this circle.</p>
      ) : (
        <ul className="space-y-2">
          {view.readers.map((r) => {
            const State = r.sees ? CircleDot : CirclePause;
            return (
              <li key={`${r.agent_id}-${r.through_person_id}`} className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-0.5 rounded-[10px] border bg-muted/40 px-2.5 py-1 text-sm">
                <State aria-hidden size={16} strokeWidth={1.9} className={r.sees ? "" : "text-muted-foreground"} style={ICON} />
                <Link href={`/people/${encodeURIComponent(r.agent_id)}`} className="inline-flex min-h-[34px] min-w-0 flex-1 items-center font-medium underline underline-offset-4 sm:flex-none" title={`${r.agent_name}: its page`}><span className="truncate">{r.agent_name}</span></Link>
                <span className="miadi-facts order-last min-w-0 basis-full pb-1 font-mono text-xs text-muted-foreground sm:order-none sm:flex-1 sm:basis-0 sm:pb-0">
                  <span className={r.sees ? "text-foreground" : ""}>{r.sees ? "reads" : "held back"}</span>
                  <span>through {r.through_person_name}{r.through_person_active ? "" : ", who is deactivated"}</span>
                  <span>{r.scope === "facilitated" ? "the circles they facilitate" : "every circle they sit in"}</span>
                </span>
                {r.sits_in_circle && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title={`${r.agent_name} also holds its own seat here, and speaks from it`}><Armchair aria-hidden size={15} strokeWidth={1.9} style={ICON} />seated</span>}
              </li>
            );
          })}
        </ul>
      )}

      {offered.length > 0 && (
        <div className="space-y-2 border-t pt-3">
          <div className="flex flex-wrap gap-2">
            {offered.map((c) => {
              const open = pending === c.answer;
              const Icon = open ? X : c.icon;
              return (
                <Button key={String(c.answer)} type="button" size="sm" variant="outline" className="miadi-press" aria-expanded={open} onClick={() => setPending(open ? undefined : c.answer)}>
                  <Icon aria-hidden strokeWidth={1.9} style={ICON} />{open ? "Close the plan" : c.label}
                </Button>
              );
            })}
          </div>
          {pending !== undefined && chosen && (
            <div className="flex flex-wrap items-end gap-3 rounded-md border border-foreground/40 p-3 text-sm" role="status">
              <ul className="min-w-[12rem] flex-1 space-y-1.5">
                {plan(view, pending).map((fact) => (
                  <li key={fact.text} className="flex items-start gap-2"><fact.icon aria-hidden size={15} strokeWidth={1.9} className="mt-0.5 text-muted-foreground" style={ICON} /><span className="min-w-0 flex-1">{fact.text}</span></li>
                ))}
              </ul>
              <Button type="button" size="sm" disabled={busy} className="miadi-press" onClick={confirm}><chosen.icon aria-hidden strokeWidth={1.9} style={ICON} />{chosen.verb}</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
