/**
 * What the approval page shows of capabilities (jgwill/Miadi#993, C7 and C8): the ones a mission
 * reaches, each as a row that links its page with its relation, and for a completion the commits
 * that were read and the three lists set against what the mission declared. Rows follow the
 * signature of the other outbound rows on this page: a kind icon, the identity in the accent
 * because it is the link, the arrow at the right edge. A capability the registry holds no row for
 * is a row with no link: it opens nothing, so nothing in it is drawn as a link.
 */
import { escapeHtml } from "@miadi/node-service-kit/format";
import {
  changedOf,
  changedViewOf,
  chipsOf,
  declaredOf,
  type CapabilityChip,
  type ChangedView,
  type CommitReading,
} from "./capabilities.js";
import type { ConnectorRecord } from "./records.js";

const svg = (paths: string) => `<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const glyph = (label: string, paths: string) => `<svg class="glyph" role="img" aria-label="${escapeHtml(label)}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

const ICONS: Record<string, string> = {
  package: svg(`<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="m7.5 4.27 9 5.15"/>`),
  cli: svg(`<path d="M12 19h8"/><path d="m4 17 6-6-6-6"/>`),
  skill: svg(`<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>`),
};
const ARROW_UP_RIGHT = svg(`<path d="M7 7h10v10"/><path d="M7 17 17 7"/>`);
const ALERT = `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>`;
const STATE: Record<CommitReading["state"], { label: string; paths: string }> = {
  read: { label: "Read", paths: `<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>` },
  "no capability row": { label: "No capability row", paths: `<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>` },
  unread: { label: "Unread", paths: ALERT },
};

/** The rows' own rules, joined to the page's style block. */
export const CAPABILITY_CSS = `
.caps{border:1px solid var(--line);border-radius:.4rem;padding:.8rem 1rem;margin:1rem 0}
.caps h2{font-size:1rem;margin:0 0 .5rem}
.caps h3{font-size:.95rem;font-weight:700;margin:1rem 0 .3rem}
.caps ul{list-style:none;margin:.4rem 0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);gap:.4rem}
.caps li{min-width:0}
.caps .row{display:flex;flex-wrap:nowrap;align-items:center;gap:.6rem;margin:0;min-height:40px;padding:3px 10px;border:1px solid var(--line);border-radius:.4rem;color:var(--fg);text-decoration:none;box-sizing:border-box}
.caps .row svg{flex:0 0 auto}
.caps .row .body{display:flex;flex-direction:column;flex:1;min-width:0}
.caps .row .identity{color:var(--accent);font-family:ui-monospace,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.caps .row.plain .identity{color:var(--muted)}
.caps .row .how{display:flex;flex-wrap:wrap;column-gap:.5rem;color:var(--muted);font:.85rem ui-monospace,monospace;overflow-wrap:anywhere}
.caps .row .how>*+*::before{content:"·";margin-right:.5rem;color:var(--muted);font-weight:400}
.caps .row .how strong{color:var(--fg)}
.caps a.row>svg:last-child{color:var(--accent)}
.caps a.row:hover{background:color-mix(in srgb,var(--accent) 12%,transparent)}
.caps a.row:active{transform:scale(.94)}
.caps a.row:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.caps a.row:active{transform:none}}
.caps li.commit{display:grid;grid-template-columns:1rem 1fr;gap:.5rem;overflow-wrap:anywhere}
.caps li.commit.unread .glyph,.caps li.commit.unread .facts,.caps p.warn .glyph{color:var(--err,#b00020)}
.caps li.commit .facts{display:block;color:var(--muted);font-size:.85rem}
.caps p.warn{display:grid;grid-template-columns:1rem 1fr;gap:.5rem;margin:.4rem 0}
.caps .none{color:var(--muted);margin:.2rem 0}
.state strong{color:var(--fg)}
`;

const sha7 = (commit: string) => commit.replace(/@([0-9a-f]{7,40})$/i, (_, sha: string) => `@${sha.slice(0, 7)}`);

/** One capability: a link to its page, or, when the registry holds no row for it, the same row with nothing to open. */
type Fact = string | { strong: string };

function row(chip: CapabilityChip, base: string, how?: Fact[]): string {
  const facts: Fact[] = [chip.kind, ...(how ?? [chip.relation.replace(/-/g, " ")]), ...(chip.in_registry ? [] : ["no row yet"]), ...(chip.dependents !== undefined ? [`${chip.dependents} dependent${chip.dependents === 1 ? "" : "s"}`] : [])];
  const inner = `${ICONS[chip.kind] ?? ICONS.package}<span class="body"><span class="identity">${escapeHtml(chip.name)}</span><span class="how">${facts.map((f) => (typeof f === "string" ? `<span>${escapeHtml(f)}</span>` : `<strong>${escapeHtml(f.strong)}</strong>`)).join("")}</span></span>`;
  // A capability page opens in a new tab: the arrow says "open elsewhere", and a decision's typed words stay where they are.
  return chip.in_registry
    ? `<li><a class="row" href="${escapeHtml(`${base}${chip.route}`)}" target="_blank" rel="noreferrer" title="${escapeHtml(chip.address)}">${inner}${ARROW_UP_RIGHT}</a></li>`
    : `<li><span class="row plain" title="${escapeHtml(chip.address)}">${inner}</span></li>`;
}

function list(title: string, chips: CapabilityChip[], base: string, how: (c: CapabilityChip) => Fact[]): string {
  return `<h3>${escapeHtml(title)} (${chips.length})</h3>${chips.length ? `<ul>${chips.map((c) => row(c, base, how(c))).join("")}</ul>` : `<p class="none">None.</p>`}`;
}

function commitItem(c: CommitReading): string {
  const s = STATE[c.state];
  const what = c.state === "read" ? `${c.capabilities.length} capabilit${c.capabilities.length === 1 ? "y" : "ies"} changed` : c.state === "unread" ? `unread: ${c.reason ?? "it could not be read"}` : `no capability row: ${c.reason ?? "it changes no file that defines one"}`;
  return `<li class="commit ${c.state === "unread" ? "unread" : ""}">${glyph(s.label, s.paths)}<span><span class="code">${escapeHtml(sha7(c.commit))}</span><span class="facts">${escapeHtml(what)}</span></span></li>`;
}

/** What a mission reaches, before the person decides. `base` is the address of Miadi that people open in a browser. */
export function missionCapabilitiesSection(r: ConnectorRecord, base: string): string {
  const declared = declaredOf(r);
  if (!declared.length) return "";
  const chips = chipsOf(declared);
  return `<section class="caps" aria-label="Capabilities this mission reaches"><h2>Capabilities it reaches (${chips.length})</h2><ul>${chips.map((c) => row(c, base)).join("")}</ul></section>`;
}

/**
 * What a completion's commits changed, set against what its mission declared. What approving files is said once, in the
 * sentence above the decision (consequenceOf); here only why nothing is filed, when nothing is.
 */
export function completionCapabilitiesSection(r: ConnectorRecord, base: string): string {
  const changed = changedOf(r);
  if (!changed) return "";
  const v: ChangedView = changedViewOf(changed);
  const unread = v.commits.filter((c) => c.state === "unread").length;
  const notFiled = new Set(v.not_filed.map((c) => c.address));
  const incomplete = unread > 0 || Boolean(v.partial_reason);
  const summary = `${v.commits.length} commit${v.commits.length === 1 ? "" : "s"} named${unread ? `, ${unread} unread` : ", all read"}.`;
  const warn = incomplete
    ? `<p class="warn">${glyph("Partial", ALERT)}<span>${escapeHtml(`${summary} ${v.partial_reason ?? "The lists leave out what an unread commit changed."}`)}</span></p>`
    : `<p class="state">${glyph("All read", STATE.read.paths)}<span>${escapeHtml(summary)}</span></p>`;
  return `<section class="caps" aria-label="What its commits changed"><h2>What its commits changed</h2>
${warn}
<ul>${v.commits.map(commitItem).join("")}</ul>
${list("Declared and changed", v.declared_and_changed, base, (c) => [`declared ${c.relation.replace(/-/g, " ")}`, c.relation === "uses" ? "changed, filed as revises" : "changed"])}
${list("Declared and not changed", v.declared_not_changed, base, (c) => [`declared ${c.relation.replace(/-/g, " ")}`, "unchanged", ...(notFiled.has(c.address) ? [{ strong: "not filed" }] : [])])}
${list("Changed and not declared", v.changed_not_declared, base, () => ["changed by a commit"])}
${v.episode_note ? `<p class="muted">${escapeHtml(`Nothing is filed in an episode: ${v.episode_note}.`)}</p>` : ""}
</section>`;
}

/** Both sections for the record's kind. */
export function capabilitiesSection(r: ConnectorRecord, base: string): string {
  if (r.kind === "run_request" || r.kind === "work_proposal") return missionCapabilitiesSection(r, base);
  if (r.kind === "session_completion_proposal") return completionCapabilitiesSection(r, base);
  return "";
}
