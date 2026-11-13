"use client";

/**
 * Talk with the memory of every circle you sit in, from the home page: no
 * circle or ceremony to choose. On a wide screen a card in the right rail
 * opens the conversations in a sheet beside the wall; on a phone one folded
 * line opens them in a drawer. Each question is a turn of a conversation the
 * wheel keeps (jgwill/medicine-wheel#174): reply to an answer, ask it again,
 * come back to it, and find the ones opened in a ceremony or at a desk. The
 * prompt the memory is asked with is shown and can be edited for your next
 * asks (an admin saves it as a new version). Talks to `POST /api/circles/memory`
 * and `/api/circles/memory/prompt`. jgwill/Miadi#884, jgwill/Miadi#690
 */

import { useCallback, useEffect, useId, useState } from "react";
import { ArrowUpRight, BrainCircuit, Check, ChevronRight, CircleX, Save, Undo2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ExpandToggle, useMemoryExpanded } from "@/components/memory/expand-toggle";
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/community/client";
import { MemoryConversationPanel } from "./memory-conversation";

const ENDPOINT = "/api/circles/memory";

interface PromptState {
  name: string;
  text: string;
  version: number | null;
  source: "provider" | "built-in";
  note?: string;
  variables: Record<string, string>;
  can_save: boolean;
  url?: string | null;
}

const row = "miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 text-xs disabled:cursor-not-allowed disabled:text-[#737373] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a843]";

/** The memory's prompt template: read it, change it for your next asks, or save it as a new version (admins). */
function PromptEditor({ template, setTemplate }: { template: string | null; setTemplate: (t: string | null) => void }) {
  const tid = useId();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<PromptState | null>(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || saved) return;
    void api<PromptState>(`${ENDPOINT}/prompt`).then((r) => {
      if (!r.ok) return setStatus({ tone: "error", text: r.data.error ?? `HTTP ${r.status}` });
      setSaved(r.data);
      setDraft(template ?? r.data.text);
    });
  }, [open, saved, template]);

  async function save() {
    setSaving(true);
    const r = await api<PromptState & { saved: number }>(`${ENDPOINT}/prompt`, { method: "PUT", json: { text: draft } });
    setSaving(false);
    if (!r.ok) return setStatus({ tone: "error", text: r.data.error ?? `HTTP ${r.status}` });
    setSaved(r.data);
    setTemplate(null);
    setStatus({ tone: "ok", text: `Saved as version ${r.data.saved}. Every ask uses it from now on.` });
  }

  return (
    <details className="group rounded-[10px] border text-sm" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="miadi-press flex min-h-[34px] cursor-pointer select-none list-none items-center gap-2 rounded-[10px] px-2.5 text-xs text-muted-foreground">
        <ChevronRight className="size-3.5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" strokeWidth={1.9} aria-hidden="true" />
        <span>The prompt the memory is asked with{saved ? ` · ${saved.version !== null ? `v${saved.version}` : "built-in"}` : ""}{template !== null ? " · edited for your next asks" : ""}</span>
      </summary>
      {saved && (
        <div className="space-y-2 border-t p-3">
          {saved.note && <p className="text-xs text-muted-foreground">{saved.note}</p>}
          <Label htmlFor={tid} className="text-xs">Template</Label>
          <Textarea id={tid} rows={9} value={draft} onChange={(e) => setDraft(e.target.value)} className="font-mono text-xs" />
          <p className="text-xs text-muted-foreground">
            It may name {Object.entries(saved.variables).map(([k, v], i) => <span key={k}>{i > 0 && ", "}<code>{`{{${k}}}`}</code> ({v})</span>)}. In a conversation, the wheel places the earlier turns before this prompt; a template never names them.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={row} onClick={() => { setTemplate(draft === saved.text ? null : draft); setStatus({ tone: "ok", text: draft === saved.text ? "Your next asks use the saved template." : "Your next asks use this wording. Nothing is saved." }); }}>
              <Check className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />Use for my next asks
            </button>
            {saved.can_save && (
              <button type="button" className={row} onClick={save} disabled={saving || !draft.trim() || draft === saved.text}>
                <Save className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />{saving ? "Saving…" : "Save as a new version"}
              </button>
            )}
            {template !== null && (
              <button type="button" className={row} onClick={() => { setTemplate(null); setDraft(saved.text); setStatus(null); }}>
                <Undo2 className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />Back to the saved one
              </button>
            )}
            {saved.url && (
              <a href={saved.url} target="_blank" rel="noreferrer" className={row}>
                <ArrowUpRight className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />Its versions
              </a>
            )}
          </div>
          {status && (status.tone === "error"
            ? <p className="flex items-center gap-1.5 text-xs text-red-700 dark:text-[#ff7b72]" role="alert"><CircleX className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />{status.text}</p>
            : <p className="text-xs text-muted-foreground" role="status">{status.text}</p>)}
        </div>
      )}
      {!saved && status && <p className="flex items-center gap-1.5 border-t p-3 text-xs text-red-700 dark:text-[#ff7b72]" role="alert"><CircleX className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />{status.text}</p>}
    </details>
  );
}

/** The conversations and the prompt, inside the sheet or the drawer. Full screen and wide, the conversations sit beside the thread. */
function Conversations({ split = false }: { split?: boolean }) {
  const [template, setTemplate] = useState<string | null>(null);
  const extra = useCallback(() => (template !== null ? { template } : {}), [template]);
  return (
    <div className="space-y-4">
      <MemoryConversationPanel ask={ENDPOINT} listQuery="" everywhere extra={extra} layout={split ? "split" : "stack"} groupByCircle placeholder="What is still unresolved across my circles?" />
      <PromptEditor template={template} setTemplate={setTemplate} />
    </div>
  );
}

export interface CirclesMemoryProps {
  /** "panel": a card in the right rail, the conversations in a sheet. "line": one folded line opening a drawer, for phones. */
  layout: "panel" | "line";
  /** How many circles the person sits in, for the card's line. */
  circles?: number;
  className?: string;
}

export function CirclesMemory({ layout, circles, className }: CirclesMemoryProps) {
  // Opened from an address that names a conversation (?conversation=), the sheet or the drawer opens on it:
  // only the one this screen shows (the wall mounts both, one hidden, and each opens in a portal).
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useMemoryExpanded("miadi.memory.full-screen");
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).get("conversation")) return;
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    if ((layout === "panel") === wide) setOpen(true);
  }, [layout]);
  const reach = circles !== undefined ? `Every ceremony of the ${circles} ${circles === 1 ? "circle" : "circles"} you sit in.` : "Every ceremony of every circle you sit in.";
  const launcher = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      className="miadi-press flex min-h-12 w-full items-center gap-3 rounded-xl border bg-card px-4 text-left text-sm text-muted-foreground shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a843]"
    >
      <BrainCircuit className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">Ask your circles&apos; memory, or continue a conversation…</span>
      <ChevronRight className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
    </button>
  );

  if (layout === "line") {
    return (
      <div className={className}>
        {launcher}
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className={cn("focus:outline-none focus-visible:outline-none", expanded ? "h-[100dvh] max-h-[100dvh] rounded-none" : "max-h-[94vh]")}>
            <DrawerHeader className="flex items-start gap-2 text-left">
              <div className="min-w-0 flex-1 space-y-1.5">
                <DrawerTitle>Your circles&apos; memory</DrawerTitle>
                <DrawerDescription>{reach}</DrawerDescription>
              </div>
              <ExpandToggle expanded={expanded} onToggle={setExpanded} className="-mr-2 -mt-1.5" />
            </DrawerHeader>
            <div className="overflow-y-auto px-4 pb-6">
              <Conversations />
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm"><BrainCircuit className="size-4" strokeWidth={1.9} aria-hidden="true" />Talk with your circles&apos; memory</CardTitle>
        <CardDescription className="text-xs">{reach} Reply to its answers; your conversations are kept.</CardDescription>
      </CardHeader>
      <CardContent>{launcher}</CardContent>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className={cn("w-full overflow-y-auto focus:outline-none focus-visible:outline-none", expanded ? "sm:max-w-none" : "sm:max-w-xl")}>
          {/* Beside the sheet's own close (top-4 right-4, 16 px), centred on the same line. */}
          <ExpandToggle expanded={expanded} onToggle={setExpanded} className="absolute right-[38px] top-[7px]" />
          <div className={cn(expanded && "mx-auto w-full max-w-6xl")}>
            <SheetHeader className="pr-16 text-left">
              <SheetTitle>Your circles&apos; memory</SheetTitle>
              <SheetDescription>{reach}</SheetDescription>
            </SheetHeader>
            <div className="mt-4"><Conversations split={expanded} /></div>
          </div>
        </SheetContent>
      </Sheet>
    </Card>
  );
}
