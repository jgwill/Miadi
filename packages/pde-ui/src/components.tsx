"use client";
/**
 * @miadi/pde-ui — the reusable cards of a prompt decomposition, over @miadi/pde-core.
 * Styles: `@miadi/pde-ui/styles.css` (classes `pde-*`), resolved from the host's shadcn tokens
 * and the wheel's `--mw-*` tokens. Reading order and parts: jgwill/Miadi rispecs/pde/04.
 */
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  ArrowUpRight,
  Circle,
  CircleCheck,
  CircleDashed,
  Compass,
  Crosshair,
  FileText,
  Flame,
  GitFork,
  Lightbulb,
  Link2,
  ListChecks,
  Package,
  PenLine,
  Send,
  Snowflake,
  Sunrise,
  Waves,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  PDE_DIRECTION_ORDER,
  decompositionVocabulary,
  normalizeDecomposition,
  readSettlement,
  type ActionItem,
  type AuthorQuestion,
  type DecompositionResult,
  type Direction,
  type DirectionItem,
  type DirectionReading,
  type SettlementReading,
  type StoredDecomposition,
} from "@miadi/pde-core";

const ICON = { strokeWidth: 1.9, "aria-hidden": true } as const;

/** The marks IAIP drew as emoji, as icons: they sit in controls. */
export const DIRECTION_ICON: Record<Direction, LucideIcon> = { east: Sunrise, south: Flame, west: Waves, north: Snowflake };

/** Arrow keys move to the direction drawn on that side of the compass. */
const ARROW_TO: Record<string, Direction> = { ArrowUp: "north", ArrowRight: "east", ArrowDown: "south", ArrowLeft: "west" };

const pct = (n: number) => `${Math.round(n * 100)}%`;
const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");
const withoutSuggestion = (text: string) => text.replace(/ \(suggested: [\s\S]*\)$/, "");

function Card({ title, icon: Icon, count, children, className }: { title: string; icon: LucideIcon; count?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("pde-card", className)}>
      <header className="pde-card__head">
        <Icon size={16} className="pde-card__icon" {...ICON} />
        <h3 className="pde-card__title">{title}</h3>
        {count !== undefined && <span className="pde-count">{count}</span>}
      </header>
      {children}
    </section>
  );
}

export function ConfidenceMeter({ value, direction }: { value: number; direction?: Direction }) {
  return (
    <span className={cx("pde-meter", direction && `pde-meter--${direction}`)} title={`confidence ${pct(value)}`}>
      <span className="pde-meter__label">confidence</span>
      <span className="pde-meter__track" aria-hidden="true">
        <span className="pde-meter__fill" style={{ width: pct(Math.min(1, Math.max(0, value))) }} />
      </span>
      <span className="pde-meter__value">{pct(value)}</span>
    </span>
  );
}

function Inferred() {
  return (
    <span className="pde-tag" title="Inferred from the request, not stated in it">
      <Lightbulb size={13} {...ICON} />
      inferred
    </span>
  );
}

// ── evidence: what opens, opens ──────────────────────────────────────────────

/** How evidence entries become links. `commitBase` is the host repository's commit URL prefix. */
export interface EvidenceLinks {
  commitBase?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function evidenceTarget(entry: string, links: EvidenceLinks): { href?: string; label: string } {
  const e = entry.trim();
  const url = e.match(/^(https?:\/\/\S+?)(?:\s+\(.*\))?$/);
  if (url) {
    const issue = url[1]!.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:issues|pull)\/(\d+)/);
    return { href: url[1], label: issue ? `${issue[1]}#${issue[2]}` : url[1]!.replace(/^https?:\/\//, "") };
  }
  const repoCommit = e.match(/^([\w.-]+\/[\w.-]+)\s+([0-9a-f]{7,40})$/i);
  if (repoCommit) return { href: `https://github.com/${repoCommit[1]}/commit/${repoCommit[2]}`, label: `${repoCommit[1]} ${repoCommit[2]!.slice(0, 8)}` };
  const issueRef = e.match(/^([\w.-]+\/[\w.-]+)#(\d+)$/);
  if (issueRef) return { href: `https://github.com/${issueRef[1]}/issues/${issueRef[2]}`, label: e };
  if (/^[0-9a-f]{7,40}$/i.test(e)) return { href: links.commitBase ? `${links.commitBase}${e}` : undefined, label: e.slice(0, 8) };
  return { label: e.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (m) => (UUID.test(m) ? m.slice(0, 8) : m)) };
}

export function Evidence({ entries, links = {} }: { entries: string[]; links?: EvidenceLinks }) {
  if (entries.length === 0) return null;
  return (
    <ul className="pde-evidence" aria-label="evidence">
      {entries.map((entry, i) => {
        const t = evidenceTarget(entry, links);
        return (
          <li key={i} title={entry}>
            {t.href ? (
              <a className="pde-link pde-press" href={t.href} target="_blank" rel="noreferrer" aria-label={`Open ${t.label}`}>
                <span className="pde-address">{t.label}</span>
                <ArrowUpRight size={13} {...ICON} />
              </a>
            ) : (
              <span className="pde-address pde-address--whole">{t.label}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ── the wheel ────────────────────────────────────────────────────────────────

export interface DirectionWheelProps {
  directions: Record<Direction, DirectionItem[]>;
  vocabulary?: Readonly<Record<Direction, DirectionReading>>;
  initial?: Direction;
}

/**
 * The compass: north at the top, each direction a radio with its count; beside it the
 * selected direction's question and items. Opens in the east, the reading's start; the
 * arrow keys move to the direction drawn on that side.
 */
export function DirectionWheel({ directions, vocabulary = decompositionVocabulary, initial = "east" }: DirectionWheelProps) {
  const [selected, setSelected] = useState<Direction>(initial);
  const buttons = useRef<Partial<Record<Direction, HTMLButtonElement | null>>>({});
  const reading = vocabulary[selected];
  const items = directions[selected] ?? [];

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = e.key === "Home" ? "east" : ARROW_TO[e.key];
    if (!next) return;
    e.preventDefault();
    setSelected(next);
    buttons.current[next]?.focus();
  };

  return (
    <Card title="Four directions" icon={Compass} className="pde-wheel-card">
      <div className="pde-wheel">
        <div className="pde-compass" role="radiogroup" aria-label="Directions; arrow keys move to the side drawn" onKeyDown={onKey}>
          {PDE_DIRECTION_ORDER.map((d) => {
            const Icon = DIRECTION_ICON[d];
            const on = d === selected;
            const n = (directions[d] ?? []).length;
            return (
              <button
                key={d}
                ref={(el) => {
                  buttons.current[d] = el;
                }}
                type="button"
                role="radio"
                className={cx("pde-dir", `pde-dir--${d}`, "pde-press", on && "is-on")}
                aria-checked={on}
                aria-label={`${d}: ${vocabulary[d].name}, ${n} item${n === 1 ? "" : "s"}`}
                title={`${vocabulary[d].question} Arrow keys move to the side drawn.`}
                tabIndex={on ? 0 : -1}
                onClick={() => setSelected(d)}
              >
                <Icon size={18} {...ICON} />
                <span className="pde-dir__name">{vocabulary[d].name}</span>
                <span className="pde-dir__count">{n}</span>
              </button>
            );
          })}
        </div>
        <div className={cx("pde-wheel__panel", `pde-panel--${selected}`)}>
          <p className="pde-wheel__dir" aria-live="polite">
            <span className="pde-wheel__name">{reading.name}</span>
            <span className="pde-wheel__where">{selected}</span>
            <span className="pde-sr">, {items.length} items</span>
          </p>
          <p className="pde-wheel__question">{reading.question}</p>
          {items.length === 0 ? (
            <p className="pde-empty">Nothing was sorted here.</p>
          ) : (
            <>
              <p className="pde-colhead" aria-hidden="true">confidence</p>
              <ul className="pde-list">
                {items.map((item, i) => (
                  <li key={i} className={cx("pde-item", `pde-item--${selected}`)}>
                    <span className="pde-item__text">{item.text}</span>
                    <span className="pde-item__meta">
                      {item.implicit && <Inferred />}
                      <span className="pde-mono" title={`confidence ${pct(item.confidence)}`}>{pct(item.confidence)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

// ── the cards ────────────────────────────────────────────────────────────────

/**
 * What only the author can answer, each awaiting a decision. `answerHref` names where an
 * answer goes (an issue, a circle); without it the card says the questions are in the PDE.
 */
export function AuthorQuestions({ questions, answerHref, answerLabel }: { questions: AuthorQuestion[]; answerHref?: string; answerLabel?: string }) {
  if (questions.length === 0) return null;
  return (
    <Card title="Awaiting the author" icon={CircleDashed} count={questions.length} className="pde-questions">
      <ol className="pde-list">
        {questions.map((q, i) => (
          <li key={i} className="pde-question">
            <CircleDashed size={16} className="pde-glyph--faint" aria-label="awaiting a decision" strokeWidth={1.9} />
            <span>
              <span className="pde-question__text">{q.question}</span>
              <span className="pde-question__flag">from the flag “{q.flag}”</span>
            </span>
          </li>
        ))}
      </ol>
      {answerHref && (
        <a className="pde-row-link pde-press" href={answerHref} target="_blank" rel="noreferrer">
          <Send size={15} {...ICON} />
          <span className="pde-row-link__what">answer on</span>
          <span className="pde-row-link__id">{answerLabel ?? answerHref}</span>
          <ArrowUpRight size={15} {...ICON} />
        </a>
      )}
    </Card>
  );
}

export function PrimaryIntentCard({ primary }: { primary: DecompositionResult["primary"] }) {
  return (
    <Card title="Primary intent" icon={Crosshair} className="pde-primary">
      <p className="pde-primary__action">{primary.action}</p>
      <p className="pde-primary__target">{primary.target}</p>
      <p className="pde-facts">
        <span>urgency {primary.urgency}</span>
        <span>
          <ConfidenceMeter value={primary.confidence} />
        </span>
      </p>
    </Card>
  );
}

export function SecondaryIntentsCard({ secondary }: { secondary: DecompositionResult["secondary"] }) {
  if (secondary.length === 0) return null;
  return (
    <Card title="Secondary intents" icon={GitFork} count={secondary.length}>
      <ul className="pde-list">
        {secondary.map((s, i) => (
          <li key={i} className="pde-row">
            <span className="pde-row__main">
              <span className="pde-strong">{s.action}</span> {s.target}
            </span>
            <span className="pde-row__meta">
              {s.implicit && <Inferred />}
              <ConfidenceMeter value={s.confidence} />
            </span>
            {s.dependency && (
              <span className="pde-after">
                <Link2 size={13} {...ICON} />
                after: {s.dependency}
              </span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

const SETTLED_ASSUMPTION = /^(.*) \(settled from (.+)\)$/s;

/** Paths, cut at their start so the identifying end shows; the whole in `title`. */
function Addresses({ items }: { items: string[] }) {
  return (
    <ul className="pde-addresses">
      {items.map((t, i) => (
        <li key={i} className="pde-chip" title={t}>
          {/* direction: rtl cuts at the start; the left-to-right marks keep the path's own order. */}
          <span className="pde-chip__cut">{`\u200E${t}\u200E`}</span>
        </li>
      ))}
    </ul>
  );
}

function Plain({ items }: { items: string[] }) {
  return <ul className="pde-plain">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>;
}

function Group({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="pde-group">
      <p className="pde-group__label">
        <Icon size={14} {...ICON} />
        {label}
      </p>
      {children}
    </div>
  );
}

/** A settled flag reads once, under Settled from evidence; this card keeps the decomposition's own assumptions. */
export function ContextCard({ context }: { context: DecompositionResult["context"] }) {
  const { files_needed, tools_required } = context;
  const assumptions = context.assumptions.filter((a) => !SETTLED_ASSUMPTION.test(a));
  if (!files_needed.length && !tools_required.length && !assumptions.length) return null;
  return (
    <Card title="What the work needs" icon={FileText}>
      {files_needed.length > 0 && (
        <Group icon={FileText} label="Files">
          <Addresses items={files_needed} />
        </Group>
      )}
      {tools_required.length > 0 && (
        <Group icon={Wrench} label="Tools">
          <Plain items={tools_required} />
        </Group>
      )}
      {assumptions.length > 0 && (
        <Group icon={Lightbulb} label="Assumed">
          <Plain items={assumptions} />
        </Group>
      )}
    </Card>
  );
}

export function OutputsCard({ outputs }: { outputs: DecompositionResult["outputs"] }) {
  const { artifacts, updates, communications } = outputs;
  if (!artifacts.length && !updates.length && !communications.length) return null;
  return (
    <Card title="What the work makes" icon={Package}>
      {artifacts.length > 0 && (
        <Group icon={Package} label="Artifacts">
          <Plain items={artifacts} />
        </Group>
      )}
      {updates.length > 0 && (
        <Group icon={PenLine} label="Updates">
          <Plain items={updates} />
        </Group>
      )}
      {communications.length > 0 && (
        <Group icon={Send} label="Communications">
          <Plain items={communications} />
        </Group>
      )}
    </Card>
  );
}

export function ActionStackCard({ actions, vocabulary = decompositionVocabulary, links }: { actions: ActionItem[]; vocabulary?: Readonly<Record<Direction, DirectionReading>>; links?: EvidenceLinks }) {
  if (actions.length === 0) return null;
  const done = actions.filter((a) => a.completed).length;
  return (
    <Card title="Actions" icon={ListChecks} count={`${done} of ${actions.length} done`} className="pde-actions">
      <span className="pde-progress" aria-hidden="true">
        <span className="pde-progress__fill" style={{ width: pct(done / actions.length) }} />
      </span>
      <ol className="pde-list">
        {actions.map((a, i) => (
          <li key={i} className={cx("pde-action", a.completed && "is-done")}>
            {a.completed ? <CircleCheck size={16} className="pde-glyph--done" aria-label="done" strokeWidth={1.9} /> : <Circle size={16} className="pde-glyph--faint" aria-label="open" strokeWidth={1.9} />}
            <span className="pde-action__body">
              <span className="pde-action__text">{a.text}</span>
              <span className="pde-action__meta">
                <span className={cx("pde-dot", `pde-dot--${a.direction}`)} aria-hidden="true" />
                <span className={`pde-ink--${a.direction}`}>{vocabulary[a.direction]?.name ?? a.direction}</span>
              </span>
              {a.dependency && <span className="pde-after">after: {a.dependency}</span>}
              {a.evidence && <Evidence entries={a.evidence} links={links} />}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Settled flags with their answer and evidence; a done action's evidence reads in the Actions card. */
export function SettlementCard({ reading, pdeId, links }: { reading: SettlementReading; pdeId?: string; links?: EvidenceLinks }) {
  const { unsettled, settledOnce } = reading;
  const settled = reading.settled.filter((s) => s.section === "ambiguity");
  if (!settledOnce && unsettled.length === 0) return null;
  return (
    <Card title={settledOnce ? "Settled from evidence" : "Ambiguity flags"} icon={settledOnce ? CircleCheck : CircleDashed} count={settledOnce ? settled.length : unsettled.length}>
      {!settledOnce && (
        <p className="pde-hint">
          Not settled yet. <code className="pde-mono">miaco decompose settle --pde {pdeId ?? "<uuid>"}</code> answers what evidence answers and asks the rest.
        </p>
      )}
      {settled.length > 0 && (
        <ul className="pde-list">
          {settled.map((s, i) => (
            <li key={i} className="pde-settled">
              <CircleCheck size={14} className="pde-glyph--done" aria-label="settled" strokeWidth={1.9} />
              <span>
                <span className="pde-settled__answer">{s.answer}</span>
                <span className="pde-settled__flag">from the flag “{withoutSuggestion(s.text)}”</span>
                <Evidence entries={s.evidence} links={links} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {unsettled.length > 0 && (
        <Group icon={CircleDashed} label={settledOnce ? "Still open" : "Flags"}>
          <ul className="pde-list">
            {unsettled.map((a, i) => (
              <li key={i} className="pde-settled">
                <CircleDashed size={14} className="pde-glyph--faint" aria-label="open" strokeWidth={1.9} />
                <span>
                  <span className="pde-settled__answer">{a.text}</span>
                  {a.suggestion && <span className="pde-settled__flag">suggested: {a.suggestion}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Group>
      )}
      {settledOnce && reading.settledAt && (
        <p className="pde-facts">
          <span>{reading.runs.length} run{reading.runs.length === 1 ? "" : "s"}</span>
          <span>last {new Date(reading.settledAt).toLocaleString()}</span>
        </p>
      )}
    </Card>
  );
}

// ── the whole reading ────────────────────────────────────────────────────────

export interface PdeReadingProps {
  stored: Pick<StoredDecomposition, "id" | "result" | "settlement">;
  vocabulary?: Readonly<Record<Direction, DirectionReading>>;
  /** Where evidence opens: the host repository's commit URL prefix. */
  links?: EvidenceLinks;
  /** Where the author's answers go, when the host knows. */
  answerHref?: string;
  answerLabel?: string;
}

/** A decomposition in the order a person reads it (rispecs/pde/04 §Intent). */
export function PdeReading({ stored, vocabulary = decompositionVocabulary, links, answerHref, answerLabel }: PdeReadingProps) {
  const result = normalizeDecomposition(stored.result);
  const reading = readSettlement({ result, settlement: stored.settlement });
  return (
    <div className="pde">
      <PrimaryIntentCard primary={result.primary} />
      <AuthorQuestions questions={reading.forAuthor} answerHref={answerHref} answerLabel={answerLabel} />
      <DirectionWheel directions={result.directions} vocabulary={vocabulary} />
      <div className="pde-grid">
        <SecondaryIntentsCard secondary={result.secondary} />
        <ContextCard context={result.context} />
        <OutputsCard outputs={result.outputs} />
        <SettlementCard reading={reading} pdeId={stored.id} links={links} />
      </div>
      <ActionStackCard actions={result.actionStack} vocabulary={vocabulary} links={links} />
    </div>
  );
}
