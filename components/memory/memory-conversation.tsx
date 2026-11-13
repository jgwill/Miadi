"use client";

/**
 * A conversation with the circles' memory, the way Miadi draws it: the
 * conversations of this place, the thread of the open one, and a box to reply
 * in. The parts and their state come from @medicine-wheel/ui-components
 * (jgwill/medicine-wheel#174), so the ceremony room, the home page and the
 * Author's Desk draw the same thing; this file gives them Miadi's signature
 * (icons, glyphs, the unfold), markdown, voice and the sources as Miadi shows
 * them. The doors are Miadi's (lib/memory-conversations.ts): they decide who may
 * read, reach and continue. jgwill/Miadi#690
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Activity,
  ArrowUpRight,
  Check,
  ChevronLeft,
  CircleSlash,
  CircleX,
  ChevronRight,
  ChevronDown,
  CircleDashed,
  Copy,
  LoaderCircle,
  Languages,
  Lock,
  Mic,
  Square,
  Volume2,
  Share2,
  Eye,
  BookmarkCheck,
  Repeat2,
  MessageSquarePlus,
  MessagesSquare,
  Network,
  Pencil,
  RotateCcw,
  Search,
  SendHorizontal,
  Trash2,
  TriangleAlert,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import {
  ConversationComposer,
  ConversationList,
  ConversationThread,
  useMemoryConversations,
  type ConversationAdapter,
  type ConversationClassNames,
  type ConversationIcons,
  type ConversationLabels,
} from "@medicine-wheel/ui-components";
import type { MemoryConversation, MemoryConversationSummary, MemoryConversationTurn } from "@medicine-wheel/memory";
import { api } from "@/lib/community/client";
import { cn } from "@/lib/utils";
import { DirectionMark, WhenLabel } from "@/components/ceremony/ceremony-parts";
import { useDictation, formatClock, useSpeech } from "@miadi/capture-ui";
import { appendSaid, transcribeAt } from "@/components/voice/voice";
import { said } from "./memory-answer";

const LIST_DEFAULT = "/api/circles/memory/conversations";

/** A source as the door shows it to this reader. */
interface ViewSource {
  id: string;
  kind: string;
  speaker: string;
  speaker_kind: "person" | "agent" | "wheel" | null;
  content: string;
  created_at: string | null;
  ceremony: { id: string; title: string; timestamp: string } | null;
  circle: { id: string; name: string; direction: string } | null;
  hidden?: boolean;
}
type ViewTurn = MemoryConversationTurn & { view?: { sources: ViewSource[]; reach_kind: string | null; circles: { id: string; name: string }[]; prompt: { name: string; version: number | null; source: string } | null; language?: string | null } };
interface Can { reply: boolean; reply_refused?: string; rename: boolean; share: boolean; remove: boolean }
type Opened = { kind: "home"; href: null } | { kind: "ceremony"; id: string; title: string | null; circle?: string | null; href: string } | { kind: "desk"; episode: string; episode_label?: string; href: string };
type Row = MemoryConversationSummary & { can?: Can; opened?: Opened };
type Active = MemoryConversation & { can?: Can; session_url?: string | null; turns: ViewTurn[] };

const I = (Icon: typeof Search) => <Icon className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />;

const ICONS: ConversationIcons = {
  send: I(SendHorizontal),
  newConversation: I(MessageSquarePlus),
  search: I(Search),
  rename: I(Pencil),
  remove: I(Trash2),
  copy: I(Copy),
  copied: I(Check),
  again: I(RotateCcw),
  previous: I(ChevronLeft),
  next: I(ChevronRight),
  close: I(X),
  confirm: I(Check),
  working: <LoaderCircle className="size-4 shrink-0 animate-spin motion-reduce:animate-none" strokeWidth={1.9} aria-hidden="true" />,
  conversation: I(MessagesSquare),
  shared: I(Users),
  failed: I(CircleX),
  outbound: I(ArrowUpRight),
};

const iconButton = "miadi-press inline-flex size-[34px] shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:text-[#737373] disabled:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a843]";
const goldConfirm = "miadi-press inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-[#d4a843] px-3 text-sm font-semibold text-[#151515] hover:bg-[#e8c471] disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a843]";

const CLASSES: ConversationClassNames = {
  list: "min-w-0 space-y-2",
  listHeader: "flex items-center gap-1",
  listSearch: "relative flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border bg-background px-2.5 text-muted-foreground focus-within:border-[#d4a843]",
  input: "min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground",
  listItems: "space-y-1",
  listItem: "group relative flex flex-wrap items-center gap-0.5 rounded-[10px] border bg-card py-[3px] pl-2.5 pr-[3px] data-[active=true]:border-[#d4a843]",
  listOpen: "miadi-press grid min-h-[34px] min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 rounded-md py-1 text-left text-sm text-foreground",
  listTitle: "min-w-0 truncate",
  listFacts: "miadi-facts col-start-2 flex min-w-0 items-center overflow-hidden whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums",
  listActions: "flex shrink-0 md:absolute md:right-[3px] md:top-[3px] md:hidden md:rounded-md md:bg-card md:shadow-[-12px_0_12px_-4px_hsl(var(--card))] md:group-hover:flex md:group-focus-within:flex md:group-data-[active=true]:flex",
  listUnfold: "flex basis-full flex-wrap items-center justify-between gap-2 border-t border-[#d4a843] px-1 pb-1 pt-2 text-sm",
  listEmpty: "px-1 text-sm text-muted-foreground",
  thread: "space-y-5",
  group: "space-y-2",
  question: "ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md border bg-muted/60 px-3.5 py-2 text-sm",
  asker: "mb-0.5 block text-[11px] text-muted-foreground",
  answer: "space-y-2",
  answerBody: "text-sm",
  answerFoot: "flex flex-wrap items-center gap-0.5",
  pager: "inline-flex items-center gap-0.5 font-mono text-[11px] text-muted-foreground tabular-nums",
  pending: "inline-flex items-center gap-2 text-sm text-muted-foreground",
  error: "flex items-start gap-1.5 text-sm text-red-700 dark:text-[#ff7b72] [&>svg]:mt-0.5",
  composer: "space-y-1.5 rounded-2xl border bg-background p-2 shadow-sm focus-within:border-[#d4a843]",
  composerInput: "block min-h-[3.25rem] w-full resize-none bg-transparent px-1.5 py-1 text-sm leading-relaxed outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed",
  composerFoot: "flex flex-wrap items-center gap-2 text-xs text-muted-foreground",
  send: goldConfirm,
  iconButton,
  button: "miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground hover:text-foreground",
  confirm: goldConfirm,
};

const REACH_WORDS: Record<string, string> = {
  ceremony: "this ceremony",
  circle: "its circle",
  subject: "its subject",
  mine: "all my circles",
  episode: "this episode",
};

export interface MemoryConversationPanelProps {
  /** The door a question is asked at: the ceremony's, the home page's or the desk's. */
  ask: string;
  /** Which conversations this place lists: `?ceremony=<id>`, `?desk=<episode>`, or "" for every one the reader holds. Sent with each read too, so the door says whether the reader may continue it here. */
  listQuery: string;
  /** The door the conversations are listed and read at. Default `/api/circles/memory/conversations`; the desk has its own, the only one the writing host reaches. */
  listBase?: string;
  /** Every conversation the reader holds is listed (home): one opened in a ceremony or at a desk links there. */
  everywhere?: boolean;
  /** Whether the reader may start a conversation here. False: they read the conversations shared here, and the box says why it is closed. */
  canStart?: boolean;
  /** What a new conversation is asked with besides the question: its reach, its circles, an edited prompt. */
  extra?: () => Record<string, unknown>;
  /** A conversation to open first. Default: `?conversation=` in the address. */
  initial?: string | null;
  /** The ceremony the reader is in; its own sources are not linked back to it. */
  here?: string;
  /** The ceremony a conversation opened here may be shared in. */
  shareIn?: { id: string; title: string } | null;
  /** Shown above the box while no conversation is open: how far a new one reaches. */
  starter?: ReactNode;
  /** Group the sources of an answer under their circle. */
  groupByCircle?: boolean;
  placeholder?: string;
  /** "split": the conversations beside the thread on a wide screen. "stack": folded above it. */
  layout?: "split" | "stack";
  /** Under the box: the prompt in use, or anything else the place says. `null` says nothing; absent, the reach replies keep. */
  footnote?: ReactNode;
  className?: string;
  /** A surface with its own look (the Author's Desk): classes laid over Miadi's, part by part. */
  classNames?: ConversationClassNames;
  /** Where a ceremony or circle link leads; the writing host sends them to the factory. */
  linkTo?: (path: string) => string;
  /** Opens links in a new tab, with this mark after them (the writing host's outside mark). */
  outsideMark?: ReactNode;
  /** The surface's own voice: what records a question into the box, what reads an answer aloud. */
  voice?: { record?: (append: (text: string) => void, busy: boolean) => ReactNode; hear?: (text: string) => ReactNode };
  /** Shown under an answer: a translation, for one. */
  renderAfterAnswer?: (turn: MemoryConversationTurn) => ReactNode;
  /** Actions on one source: cite its ceremony on the open card, for one. */
  renderSourceActions?: (source: { ceremony: { id: string; title: string } | null }) => ReactNode;
}

export function MemoryConversationPanel(props: MemoryConversationPanelProps) {
  const { ask, listQuery, extra, here, shareIn, starter, groupByCircle, placeholder, layout = "split", footnote, className, voice, renderAfterAnswer, renderSourceActions, linkTo, outsideMark, everywhere = false, canStart = true } = props;
  const LIST = props.listBase ?? LIST_DEFAULT;
  const classes = useMemo<ConversationClassNames>(() => {
    const base: ConversationClassNames = layout === "split" ? { ...CLASSES, thread: cn(CLASSES.thread, "md:max-h-[min(68vh,46rem)] md:overflow-y-auto md:pr-1") } : CLASSES;
    if (!props.classNames) return base;
    const out: ConversationClassNames = { ...base };
    for (const [k, v] of Object.entries(props.classNames) as [keyof ConversationClassNames, string][]) out[k] = cn(base[k], v);
    return out;
  }, [props.classNames, layout]);
  const [initial] = useState<string | null>(() => props.initial ?? (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("conversation")));
  const [listOpen, setListOpen] = useState(false);
  // The reader's wheel id; null for a sign-in that keeps no conversation (a legacy shared token).
  const [me, setMe] = useState<string | null | undefined>(undefined);
  // The language the memory answers in: the reader's profile's, else the platform's, changed here per question (jgwill/Miadi#1013).
  const languages = useAnswerLanguages();
  const [language, setLanguage] = useState<string | null>(null);
  const languageRef = useRef<string | null>(null);
  languageRef.current = language ?? languages?.default ?? null;

  const adapter = useMemo<ConversationAdapter>(() => {
    const fail = (r: { status: number; data: { error?: string } }) => new Error(r.data.error ?? `HTTP ${r.status}`);
    return {
      async list() {
        const r = await api<{ conversations: Row[]; me?: string | null }>(`${LIST}${listQuery}`);
        if (!r.ok) throw fail(r);
        if (r.data.me !== undefined) setMe(r.data.me);
        return r.data.conversations;
      },
      async get(id) {
        const r = await api<Active>(`${LIST}/${encodeURIComponent(id)}${listQuery}`);
        if (r.status === 404) return null;
        if (!r.ok) throw fail(r);
        return r.data;
      },
      async ask(input) {
        const chosen = languageRef.current;
        const r = await api<{ conversation?: Row; turn?: ViewTurn; session_url?: string | null }>(ask, { method: "POST", json: { ...(extra?.() ?? {}), ...input, ...(chosen ? { language: chosen } : {}) } });
        if (!r.ok) {
          const e = fail(r);
          // The question that failed is back in the box; say so, so no one presses the answer above it to retry.
          throw new Error(input.retry_of ? e.message : `${e.message} Your question is back in the box below.`);
        }
        if (!r.data.conversation || !r.data.turn) throw new Error("The memory answered, but this sign-in keeps no conversation.");
        return { conversation: { ...r.data.conversation, ...(r.data.session_url ? { session_url: r.data.session_url } : {}) }, turn: r.data.turn };
      },
      async rename(id, title) {
        const r = await api<Active>(`${LIST}/${encodeURIComponent(id)}${listQuery}`, { method: "PATCH", json: { title } });
        if (!r.ok) throw fail(r);
        return r.data;
      },
      async share(id, sharedIn) {
        const r = await api<Active>(`${LIST}/${encodeURIComponent(id)}${listQuery}`, { method: "PATCH", json: { shared_in: sharedIn } });
        if (!r.ok) throw fail(r);
        return r.data;
      },
      async remove(id) {
        const r = await api(`${LIST}/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!r.ok) throw fail(r);
      },
    };
  }, [ask, listQuery, extra, LIST]);

  const state = useMemoryConversations(adapter, {
    initial,
    onActive: (id) => {
      if (typeof window === "undefined") return;
      const url = new URL(window.location.href);
      if ((url.searchParams.get("conversation") ?? null) === id) return;
      if (id) url.searchParams.set("conversation", id);
      else url.searchParams.delete("conversation");
      window.history.replaceState(window.history.state, "", url);
    },
  });
  const active = state.active as Active | null;
  const can = active?.can;
  // A conversation opened again continues in the language of its latest answer, when it is still offered.
  const activeLanguage = active ? ([...active.turns].reverse().find((t) => t.view?.language)?.view?.language ?? null) : null;
  const activeId = active?.id ?? null;
  useEffect(() => {
    // A new conversation starts in the reader's default again.
    if (!activeId) setLanguage(null);
    else if (activeLanguage && languages?.languages.some((l) => l.tag === activeLanguage)) setLanguage(activeLanguage);
  }, [activeId, activeLanguage, languages]);
  const holds = !!can?.share;
  // Why the box is closed, when it is: a sign-in that keeps nothing, a reply the door refuses here, or no right to start one.
  const closed = me === null
    ? "Sign in as a person to keep conversations with the memory."
    : active && can && !can.reply
      ? (can.reply_refused ?? "Only the one who holds this conversation continues it.")
      : !active && !canStart
        ? "Asking the memory is a permission given in /admin; you can read the conversations shared here."
        : null;
  // A conversation refused here because it lives elsewhere links to where it is continued.
  const continueAt = active && can && !can.reply && can.reply_refused?.startsWith("This conversation is continued where it was opened")
    ? active.opened_from?.startsWith("chronicle:")
      ? linkTo?.(`/ncp/desk/${encodeURIComponent(active.opened_from.slice("chronicle:".length))}?conversation=${encodeURIComponent(active.id)}`) ?? `/ncp/desk/${encodeURIComponent(active.opened_from.slice("chronicle:".length))}?conversation=${encodeURIComponent(active.id)}`
      : active.opened_from
        ? `/ceremony/${encodeURIComponent(active.opened_from)}?conversation=${encodeURIComponent(active.id)}`
        : `/?conversation=${encodeURIComponent(active.id)}`
    : null;

  const labels: Partial<ConversationLabels> = {
    search: "Search",
    removePlan: (s) => (
      <span className="block space-y-1.5">
        <span className="flex gap-2"><Trash2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />Delete “{s.title}” and its {s.turn_count} {s.turn_count === 1 ? "turn" : "turns"}.</span>
        <span className="flex gap-2 text-red-700 dark:text-[#ff7b72]"><TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />This cannot be undone.</span>
        <span className="flex gap-2 text-muted-foreground"><Activity className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />Its traces stay in the tracing project; they are a record of what was asked, not a copy you can restore.</span>
      </span>
    ),
    unshareFirst: (
      <span className="block space-y-1.5">
        <span className="flex gap-2"><Users className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />It is shared in a ceremony, and holds its readers&apos; questions too.</span>
        <span className="flex gap-2 text-muted-foreground"><UserMinus className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />Open it and stop sharing it from its bar; then it can be deleted.</span>
      </span>
    ),
    placeholder: placeholder ?? "Ask the memory…",
    empty: "No conversation here yet. Your first question starts one.",
  };

  const list = (
    <ConversationList
      state={state}
      icons={ICONS}
      classNames={classes}
      labels={labels}
      onOpened={() => setListOpen(false)}
      canFor={(s) => ({ rename: (s as Row).can?.rename ?? false, remove: (s as Row).can?.remove ?? false })}
      hrefFor={(s) => {
        // In the list of every conversation, one opened in a ceremony or at a desk is continued there,
        // with the reach it was opened with.
        const o = (s as Row).opened;
        return everywhere && o && o.kind !== "home" ? o.href : null;
      }}
      renderFacts={(s) => {
        const o = (s as Row).opened;
        if (!everywhere || !o || o.kind === "home") return null;
        const where = o.kind === "ceremony" ? (o.circle ?? "a ceremony") : `desk · ${o.episode_label ?? o.episode}`;
        return <span className="min-w-0 truncate" title={o.kind === "ceremony" ? (o.title ?? undefined) : o.episode}>{where}</span>;
      }}
    />
  );

  return (
    <div className={cn(layout === "split" ? "grid gap-4 md:grid-cols-[minmax(0,17.5rem)_minmax(0,1fr)]" : "space-y-3", className)}>
      {layout === "split" && <aside className="hidden min-w-0 md:block md:max-h-[min(68vh,46rem)] md:self-start md:overflow-y-auto" aria-label="Your conversations with the memory">{list}</aside>}
      {/* Folded above the thread: on a phone in the split layout, and always in the stacked one. One row per conversation, so the open one is not listed twice. */}
      <div className={cn("rounded-[10px] border", layout === "split" && "md:hidden")}>
        <button
          type="button"
          className="miadi-press flex min-h-10 w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-sm disabled:cursor-default"
          aria-expanded={!active || listOpen}
          disabled={!active}
          onClick={() => setListOpen(!listOpen)}
        >
          <MessagesSquare className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">Your conversations</span>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{state.listed ? state.conversations.length : <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.9} aria-hidden="true" />}</span>
          {active && <ChevronRight className={cn("size-4 shrink-0 transition-transform motion-reduce:transition-none", listOpen && "rotate-90")} strokeWidth={1.9} aria-hidden="true" />}
        </button>
        {(!active || listOpen) && <div className="border-t p-2">{list}</div>}
      </div>

      <section className="min-w-0 space-y-3" aria-label={active ? active.title : "A new conversation"}>
        {active && (
          <ActiveBar
            newHiddenWide={layout === "split"}
            active={active}
            holds={holds}
            shareIn={shareIn ?? null}
            busy={state.busy !== null}
            onNew={state.startNew}
            onShare={(to) => state.share(active.id, to)}
          />
        )}
        {!active && canStart && me !== null && starter}
        {active && (
          <ConversationThread
            state={state}
            me={me ?? undefined}
            canAskAgain={!!can?.reply}
            icons={ICONS}
            classNames={classes}
            labels={labels}
            renderAnswer={(t) => (
              <>
                <div className="prose prose-sm max-w-none break-words dark:prose-invert">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{t.answer ?? ""}</ReactMarkdown>
                </div>
                {renderAfterAnswer?.(t)}
              </>
            )}
            renderSources={(t) => <Sources turn={t as ViewTurn} here={here} groupByCircle={groupByCircle} linkTo={linkTo} outsideMark={outsideMark} renderSourceActions={renderSourceActions} />}
            renderAnswerActions={(t) => (t.answer ? (voice?.hear ? voice.hear(t.answer) : <HearIt text={t.answer} />) : null)}
            renderQuestionFacts={(t) => {
              const i = active.turns.findIndex((x) => x.id === t.id);
              return <TurnFacts turn={t as ViewTurn} prev={i > 0 ? active.turns[i - 1] : null} />;
            }}
          />
        )}
        {!active && state.error && <p role="alert" className="flex items-center gap-1.5 text-sm text-red-700 dark:text-[#ff7b72]"><CircleX className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />{state.error}</p>}
        {closed ? (
          <div className="space-y-2 rounded-2xl border border-dashed p-3" role="note">
            <p className="flex items-start gap-2 text-sm text-muted-foreground"><CircleSlash className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" /><span>{closed}</span></p>
            {continueAt && active && (
              <a href={continueAt} className="miadi-row miadi-press flex min-h-10 items-center gap-2 rounded-[10px] border py-[3px] pl-2.5 pr-[3px] text-sm" title="Continue this conversation where it was opened">
                <MessagesSquare className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.9} aria-hidden="true" />
                <span className="shrink-0 text-xs text-muted-foreground">{active.opened_from?.startsWith("chronicle:") ? "desk" : active.opened_from ? "ceremony" : "home"}</span>
                <span className="min-w-0 flex-1 truncate text-[#d4a843]">{active.title}</span>
                <span className="inline-flex size-[34px] shrink-0 items-center justify-center"><ArrowUpRight className="size-4" strokeWidth={1.9} aria-hidden="true" /></span>
              </a>
            )}
          </div>
        ) : (
        <ConversationComposer
          state={state}
          icons={ICONS}
          classNames={classes}
          labels={labels}
          renderActions={({ append, busy }) => (
            <>
              {voice?.record ? voice.record(append, busy) : <SayIt onText={(text) => append(appendSaid("", text))} disabled={busy} />}
              {languages && languages.languages.length > 1 && <LanguagePick choices={languages} value={languageRef.current} conversation={activeLanguage} onChange={setLanguage} disabled={busy} />}
            </>
          )}
          footnote={state.busy === "ask" && layout === "split"
            ? <span className="hidden items-center gap-1.5 text-foreground md:inline-flex" aria-hidden="true"><LoaderCircle className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" strokeWidth={1.9} aria-hidden="true" />The memory is reading…</span>
            : state.busy === "ask" ? null : footnote !== undefined ? footnote : (active ? <ReachLine active={active} /> : null)}
        />
        )}
      </section>
    </div>
  );
}

/** Hear an answer read aloud; pressed again, it stops. Nothing renders where the browser has no voice. */
function HearIt({ text }: { text: string }) {
  const speech = useSpeech();
  if (!speech.supported) return null;
  const speaking = speech.state === "speaking";
  const label = speaking ? "Stop reading the answer" : "Hear the answer";
  return (
    <button type="button" className={cn(iconButton, speaking && "text-foreground")} aria-label={label} title={label} aria-pressed={speaking} onClick={() => (speaking ? speech.stop() : speech.speak(text))}>
      {speaking ? <Square className="size-3.5 fill-current" strokeWidth={1.9} aria-hidden="true" /> : <Volume2 className="size-4" strokeWidth={1.9} aria-hidden="true" />}
    </button>
  );
}

/** Say the question instead of typing it: the microphone, then stop, and the words land in the box. */
function SayIt({ onText, disabled }: { onText: (text: string) => void; disabled?: boolean }) {
  const dictation = useDictation({ transcribe: (audio) => transcribeAt("/api/voice/transcribe", audio), onText: (t) => onText(t.text) });
  if (!dictation.supported) return null;
  const recording = dictation.state === "recording";
  const working = dictation.state === "transcribing";
  const label = recording ? "Stop and put what you said in the box" : working ? "Turning what you said into words" : "Say your question";
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        className={cn(iconButton, recording && "text-[#ff7b72] hover:text-[#ff7b72]")}
        aria-label={label}
        title={label}
        aria-pressed={recording}
        disabled={disabled || working}
        onClick={() => dictation.toggle()}
      >
        {working ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={1.9} aria-hidden="true" /> : recording ? <Square className="size-3.5 fill-current" strokeWidth={1.9} aria-hidden="true" /> : <Mic className="size-4" strokeWidth={1.9} aria-hidden="true" />}
      </button>
      {recording && <span className="font-mono text-[11px] tabular-nums text-[#ff7b72]" aria-live="polite">{formatClock(dictation.elapsed)}</span>}
      {dictation.error && <span role="alert" className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-[#ff7b72]"><CircleX className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />{dictation.error}</span>}
    </span>
  );
}

/** The open conversation: its title and facts, a new conversation, sharing, and its trace. */
function ActiveBar({ active, holds, shareIn, busy, onNew, onShare, newHiddenWide }: { newHiddenWide?: boolean; active: Active; holds: boolean; shareIn: { id: string; title: string } | null; busy: boolean; onNew: () => void; onShare: (to: string | null) => Promise<boolean> }) {
  const [sharing, setSharing] = useState(false);
  const [unsharing, setUnsharing] = useState(false);
  const drewOn = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of active.turns) for (const c of t.view?.circles ?? []) m.set(c.id, c.name);
    return [...m.values()];
  }, [active.turns]);
  const askers = [...new Set(active.turns.map((t) => t.asked_by_name || t.asked_by))];
  const sharedHere = !!shareIn && active.shared_in === shareIn.id;
  const sharedElsewhere = !!active.shared_in && !sharedHere;
  return (
    <div className={cn("rounded-[10px] border", (sharing || unsharing) && "border-[#d4a843]")}>
      <div className="flex min-h-10 flex-wrap items-center gap-1 py-[3px] pl-2.5 pr-[3px]">
        <MessagesSquare className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.9} aria-hidden="true" />
        <span className="line-clamp-2 min-w-0 flex-1 break-words text-sm font-medium leading-snug" title={active.title}>{active.title}</span>
        <span className="miadi-facts flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
          <span>{active.turns.length} {active.turns.length === 1 ? "turn" : "turns"}</span>
          {active.shared_in && <span className="inline-flex items-center gap-1"><Users className="size-3.5" strokeWidth={1.9} aria-hidden="true" />{sharedElsewhere ? "shared in another ceremony" : "shared here"}</span>}
        </span>
        {active.session_url && (
          <a href={active.session_url} target="_blank" rel="noreferrer" className={iconButton} aria-label="Open this conversation's traces" title="Its traces in the tracing project">
            <Activity className="size-4" strokeWidth={1.9} aria-hidden="true" />
          </a>
        )}
        {holds && shareIn && !active.shared_in && (
          <button type="button" className={iconButton} aria-expanded={sharing} aria-label={sharing ? "Close the share plan" : `Share in ${shareIn.title}`} title={`Share in ${shareIn.title}`} onClick={() => setSharing(!sharing)}>
            <Share2 className="size-4" strokeWidth={1.9} aria-hidden="true" />
          </button>
        )}
        {holds && active.shared_in && (
          <button type="button" className={iconButton} aria-expanded={unsharing} aria-label={unsharing ? "Close the plan to stop sharing" : "Stop sharing this conversation"} title="Stop sharing it" disabled={busy} onClick={() => setUnsharing(!unsharing)}>
            <UserMinus className="size-4" strokeWidth={1.9} aria-hidden="true" />
          </button>
        )}
        <button type="button" className={cn(iconButton, newHiddenWide && "md:hidden")} aria-label="New conversation" title="New conversation" onClick={onNew}>
          <MessageSquarePlus className="size-4" strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>
      {unsharing && (
        <div className="space-y-1.5 border-t border-[#d4a843] px-3 py-2.5 text-sm" role="group" aria-label="Plan to stop sharing">
          <p className="flex gap-2"><UserMinus className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />The people who read {sharedHere && shareIn ? shareIn.title : "the ceremony it is shared in"} lose this conversation now, their own questions in it included.</p>
          <p className="flex gap-2"><BookmarkCheck className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />You keep it, every turn.</p>
          <div className="flex justify-end gap-1 pt-1">
            <button type="button" className={iconButton} aria-label="Cancel" title="Cancel" onClick={() => setUnsharing(false)}><X className="size-4" strokeWidth={1.9} aria-hidden="true" /></button>
            <button type="button" className={goldConfirm} disabled={busy} onClick={async () => { if (await onShare(null)) setUnsharing(false); }}>
              <UserMinus className="size-4" strokeWidth={1.9} aria-hidden="true" />Stop sharing
            </button>
          </div>
        </div>
      )}
      {sharing && shareIn && (
        <div className="space-y-1.5 border-t border-[#d4a843] px-3 py-2.5 text-sm" role="group" aria-label="Share plan">
          <p className="flex gap-2"><Eye className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />Everyone who may read {shareIn.title} will read every question and answer, and may reply if they hold the permission to ask the memory.</p>
          <p className="flex gap-2"><Network className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />The answers drew on {drewOn.length ? drewOn.join(", ") : "this ceremony"}. They summarise what was said there.</p>
          <p className="flex gap-2"><Lock className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />Each reader sees the quotes from circles they sit in. For any other circle, they see only its name.</p>
          {askers.length > 1 && <p className="flex gap-2"><CircleDashed className="mt-0.5 size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />Asked by {askers.join(", ")}.</p>}
          <div className="flex justify-end gap-1 pt-1">
            <button type="button" className={iconButton} aria-label="Cancel" title="Cancel" onClick={() => setSharing(false)}><X className="size-4" strokeWidth={1.9} aria-hidden="true" /></button>
            <button type="button" className={goldConfirm} disabled={busy} onClick={async () => { if (await onShare(shareIn.id)) setSharing(false); }}>
              <Share2 className="size-4" strokeWidth={1.9} aria-hidden="true" />Share
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Under a question: how far it reached and the prompt it was asked with, on the
 * first question, and afterwards only what changed (another prompt, a question
 * asked again), so the thread does not repeat itself.
 */
function TurnFacts({ turn, prev }: { turn: ViewTurn; prev: ViewTurn | null }) {
  const reach = turn.view?.reach_kind ? REACH_WORDS[turn.view.reach_kind] ?? turn.view.reach_kind : null;
  const p = turn.view?.prompt;
  const which = !p ? null : p.source === "edited" ? "edited prompt" : p.source === "built-in" ? "built-in prompt" : `prompt v${p.version}`;
  const before = prev?.view?.prompt;
  const promptChanged = !!prev && !!p && (!before || before.source !== p.source || before.version !== p.version);
  const facts: string[] = [];
  const language = turn.view?.language ?? null;
  const languageChanged = !!prev && !!language && (prev.view?.language ?? null) !== language;
  if (!prev) {
    // "this ceremony" is already its count; a wider reach says how many it held.
    if (reach) facts.push(turn.view?.reach_kind === "ceremony" || !turn.reached.ceremonies ? reach : `${reach}: ${turn.reached.ceremonies} ${turn.reached.ceremonies === 1 ? "ceremony" : "ceremonies"}`);
    else facts.push(`${turn.reached.ceremonies} ${turn.reached.ceremonies === 1 ? "ceremony" : "ceremonies"}`);
    if (which) facts.push(which);
    if (language) facts.push(language);
  } else {
    if (promptChanged && which) facts.push(which);
    if (languageChanged && language) facts.push(language);
  }
  if (!facts.length && !turn.retry_of) return null;
  return (
    <span className="miadi-facts mt-1 flex justify-end overflow-hidden whitespace-nowrap font-mono text-[10px] text-muted-foreground tabular-nums">
      {facts.map((f) => <span key={f}>{f}</span>)}
      {turn.retry_of && <span className="inline-flex items-center gap-0.5"><Repeat2 className="size-3" strokeWidth={1.9} aria-hidden="true" />asked again</span>}
    </span>
  );
}

function ReachLine({ active }: { active: Active }) {
  const kind = typeof active.metadata?.reach_kind === "string" ? (active.metadata.reach_kind as string) : null;
  return <>{kind ? `Replies reach ${REACH_WORDS[kind] ?? kind}, as far as you may read.` : null}</>;
}

/** The words an answer rests on, folded under it until the reader opens them (Guillaume, 2026-11-13). */
function Sources({ turn, here, groupByCircle, linkTo, outsideMark, renderSourceActions }: { turn: ViewTurn; here?: string; groupByCircle?: boolean; linkTo?: (path: string) => string; outsideMark?: ReactNode; renderSourceActions?: (source: { ceremony: { id: string; title: string } | null }) => ReactNode }) {
  const to = (path: string) => (linkTo ? linkTo(path) : path);
  const away = outsideMark ? { target: "_blank", rel: "noreferrer" } : {};
  const sources = turn.view?.sources ?? [];
  if (!sources.length) return null;
  const groups = new Map<string, { circle: ViewSource["circle"]; items: ViewSource[] }>();
  for (const s of sources) {
    const key = groupByCircle ? (s.circle?.id ?? "none") : "all";
    if (!groups.has(key)) groups.set(key, { circle: groupByCircle ? s.circle : null, items: [] });
    groups.get(key)!.items.push(s);
  }
  const onlyAgents = sources.every((s) => s.hidden || s.speaker_kind === "agent" || s.speaker_kind === "wheel");
  return (
    <details className="group rounded-[10px] border text-sm">
      <summary className="miadi-press flex min-h-[34px] cursor-pointer select-none list-none items-center gap-2 rounded-[10px] px-2.5 text-xs text-muted-foreground">
        <ChevronRight className="size-3.5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" strokeWidth={1.9} aria-hidden="true" />
        <span>{sources.length} {sources.length === 1 ? "source" : "sources"}</span>
        {onlyAgents && <span className="truncate">· none is a person&apos;s words</span>}
      </summary>
      <div className="space-y-2 border-t p-2">
        {[...groups.entries()].map(([key, g]) => (
          <section key={key} className="space-y-1.5" aria-label={g.circle?.name}>
            {g.circle && (
              <Link href={to(`/circles/${encodeURIComponent(g.circle.id)}`)} {...away} className="miadi-press flex items-center gap-2 rounded-md px-1 text-xs font-medium text-muted-foreground hover:underline">
                <DirectionMark direction={g.circle.direction} dotOnly />
                <span className="truncate">{g.circle.name}</span>
                {outsideMark}
              </Link>
            )}
            <ul className="space-y-1.5">
              {g.items.map((s) =>
                s.hidden ? (
                  <li key={s.id} className="flex items-center gap-2 rounded-md border border-dashed px-2.5 py-2 text-xs text-muted-foreground">
                    <Lock className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                    <span>Said in {s.circle?.name ?? "a circle"}, which you do not sit in.</span>
                  </li>
                ) : (
                  <li key={s.id} className="rounded-md border px-2.5 py-2">
                    <p className="mb-0.5 text-xs text-muted-foreground">
                      {s.speaker || "someone"}{s.speaker_kind === "agent" && <span title="Software holds this seat"> · agent</span>} · {s.kind === "beat" ? "turn" : s.kind}
                      {s.created_at && <> · <WhenLabel iso={s.created_at} /></>}
                    </p>
                    {s.ceremony && s.ceremony.id !== here && (
                      <Link href={to(`/ceremony/${encodeURIComponent(s.ceremony.id)}`)} {...away} title={s.ceremony.title} className="mb-1 flex min-w-0 items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:underline">
                        <ArrowUpRight className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                        <span className="truncate">{s.ceremony.title}</span>
                        {outsideMark}
                      </Link>
                    )}
                    <p className="line-clamp-4 whitespace-pre-wrap break-words">{said(s.content)}</p>
                    {renderSourceActions && s.ceremony && <div className="mt-1.5 flex flex-wrap gap-1">{renderSourceActions(s)}</div>}
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}

/** The languages the reader may choose, from /api/circles/memory/languages; null until read, or when the door answers nothing. */
interface LanguageChoices {
  languages: { tag: string; name: string; native: string }[];
  default: string;
  source: "profile" | "platform";
  platform_default: string;
  profile: string | null;
}

function useAnswerLanguages(): LanguageChoices | null {
  const [choices, setChoices] = useState<LanguageChoices | null>(null);
  useEffect(() => {
    let live = true;
    api<LanguageChoices>("/api/circles/memory/languages").then((r) => {
      if (live && r.ok && Array.isArray(r.data.languages)) setChoices(r.data);
    });
    return () => {
      live = false;
    };
  }, []);
  return choices;
}

/** The language the next answer is written in, beside the microphone. Each language is named in itself. */
function LanguagePick({ choices, value, conversation, onChange, disabled }: { choices: LanguageChoices; value: string | null; conversation: string | null; onChange: (tag: string) => void; disabled?: boolean }) {
  const current = choices.languages.find((l) => l.tag === value) ?? choices.languages.find((l) => l.tag === choices.default) ?? choices.languages[0];
  const from = current.tag === conversation ? "as this conversation's last answer" : current.tag === choices.default ? (choices.source === "profile" ? "your profile's language" : "the platform's default") : "chosen here";
  const label = `The memory answers in ${current.name}${current.native.toLowerCase() !== current.name.toLowerCase() ? ` (${current.native})` : ""}, ${from}`;
  return (
    <label
      className="miadi-press relative inline-flex h-[34px] shrink-0 items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground hover:text-foreground has-[select:focus-visible]:outline has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-[#d4a843] has-[select:disabled]:pointer-events-none has-[select:disabled]:text-[#737373]"
      title={label}
    >
      <Languages className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
      <span className="font-mono" aria-hidden="true">{current.tag}</span>
      <ChevronDown className="size-3 shrink-0" strokeWidth={1.9} aria-hidden="true" />
      <select
        className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
        aria-label={label}
        value={current.tag}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {choices.languages.map((l) => (
          <option key={l.tag} value={l.tag}>
            {l.native.toLowerCase() !== l.name.toLowerCase() ? `${l.native} (${l.name})` : l.name}
          </option>
        ))}
      </select>
    </label>
  );
}
