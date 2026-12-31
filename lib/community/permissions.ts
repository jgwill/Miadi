/**
 * Additional permissions: what an admin may give one person on top of their role.
 *
 * WHY THIS EXISTS. A role's permissions reach everyone who holds the role, and
 * a community grant (`role_grants` in /admin → Config) does too. Trust given to
 * one person, such as a companion who may annotate agent replies, needs a grant
 * that belongs to that person alone (William, Episode 339, 2026-09-21).
 *
 * WHERE IT LIVES. On the person's own record: the `grants` array in their
 * `human` node's metadata on the wheel, beside `api_access`. `lib/identity.ts`
 * reads it with the token and `may()` honours it, so every route that checks a
 * permission through `requireIdentity` accepts it without further wiring.
 *
 * ADDING ONE. Append an entry here. A permission the community-identity suite
 * already knows keeps its id; a permission only Miadi checks takes `source:
 * "miadi"` and is checked with `may(identity, "<id>")`. The admin page lists
 * whatever this catalog holds.
 *
 * WHAT EPISODES HOLD. One permission per kind an episode holds, and one for
 * all of them, built from `EPISODE_HOLDINGS` in @miadi/episodic-memory-schema,
 * so a kind added there gets its permission here. They carry `group:
 * "episode"`, and the admin menu nests the kinds beside the permission for all
 * of them. The doors that write them check `lib/chronicle-holdings.ts`
 * (jgwill/Miadi#830).
 *
 * COMPANIONS. Two permissions for each companion, one to use it and one to
 * start it, built from `COMPANION_SEATS` in @miadi/companion-ui/seat. A
 * companion added to that list gets both here, with nothing else to write.
 * They are read by `lib/companion-access.ts` (jgwill/Miadi#1427).
 *
 * NAMED PERMISSIONS. A few are held by name only (`named: true`): no role
 * carries them, an admin's `*` does not reach them, and neither does a shared
 * token. They are the first holder's (`lib/identity.ts`) and whoever they are
 * given to here, by someone who holds `skills_admin` (jgwill/Miadi#1206).
 *
 * NOT HERE. `manage_people` stays with admins: whoever holds it can change any
 * role, including their own to admin, so granting it one person at a time
 * would be admin under another name. `*` is never grantable. This module
 * imports nothing but the schema's list, the companions' list and the names of
 * the skills permissions, which are browser-safe, so the admin page can use it
 * in the browser.
 */

import { COMPANION_SEATS, seatLabel } from "@miadi/companion-ui/seat";
import { isSkillPermission, SKILL_NAMED_PERMISSIONS, SKILLS_ADMIN, SKILLS_CONTRIBUTE, SKILLS_PUBLISH, SKILLS_READ } from "@miadi/llmops/skills/permissions";
import { EPISODE_HOLDINGS, type EpisodeHoldingKind } from "@miadi/episodic-memory-schema";

export type PermissionSource = "community" | "miadi";

export interface PermissionEntry {
  id: string;
  label: string;
  description: string;
  source: PermissionSource;
  /** True when no feature checks it yet: it can be given ahead of the feature, and the admin page says so. */
  reserved?: boolean;
  /** `episode` for what episodes hold: the admin menu nests these. */
  group?: "episode";
  /** Held by name only: no role, no `*` and no shared token gives it. */
  named?: true;
}

/** Manage every kind an episode holds, including a kind added later. */
export const EPISODE_HOLDINGS_PERMISSION = "episode_holdings";

/**
 * Read the whole text of an episode's foundation documents with one's own
 * token, and nothing else; the door is
 * app/api/chronicle/episodes/[ref]/foundations/[...path] (jgwill/Miadi#905).
 */
export const FOUNDATIONS_READ_PERMISSION = "chronicle_foundations_read";

/** Answer an episode's Attention items; the door is app/api/chronicle/attention. */
export const ADDRESS_ATTENTION_PERMISSION = "address_episode_attention";

/**
 * Define an agent one made, with its relations in one's own words; the door is
 * app/api/identity/agents (Episode 580, phase 2). Saying a relation again and
 * generating a token need no permission: they follow from the relation itself
 * (lib/agent-kinship.ts).
 */
export const DEFINE_AGENTS_PERMISSION = "define_agents";

/** The permission for one kind an episode holds: `episode_hold_review`, `episode_hold_prompt`, … */
export function holdingPermission(kind: EpisodeHoldingKind): string {
  return `episode_hold_${kind}`;
}

/** What a person may do with a companion: talk with it, or start it, which includes talking with it. */
export type CompanionAct = "use" | "start";

/** The permission for one act with one companion: `companion_use_mia`, `companion_start_orpheus`, … */
export function companionPermission(act: CompanionAct, companion: string): string {
  return `companion_${act}_${companion}`;
}

/** What each kind's permission lets a person do. Every kind in the schema's list must be described. */
const HOLDING_DESCRIPTIONS: Record<EpisodeHoldingKind, string> = {
  review: "Hold a Miadi review in an episode from the room's Reviews card or POST …/reviews. The talking circle about it opens in their name when their seat in a circle of the episode lets them open one, and is recorded as owed otherwise.",
  prototype: "Record a prototype an episode made, with its published and editing addresses, and see the editing address of the prototypes an episode holds.",
  story: "Attach a Story Architect document to an episode from the studio or the episode’s own files.",
  prompt: "Hold a prompt from the tracing provider in an episode, pinned to a version or to the version a label names, and see its link in the provider.",
  trace: "Hold a trace, a session, a dataset or a score config from the tracing provider in an episode, and see its link in the provider.",
  foundation: "Add a foundation packet to an episode, change what the episode does with it, or remove it.",
  notebook: "Record a Deep Diver notebook an episode cites.",
  rispec: "Hold a RISE specification (rise://) in an episode.",
  capability: "Record what an episode did with a capability (miadi-capability://): used it, revised it or brought it into being, at a version, with the evidence of the work.",
  pde: "Hold a prompt decomposition in an episode.",
  lineage: "Relate an episode to another one: continues from, relates to.",
  inquiry: "Weave an inquiry artefact from the server's shelf with an episode and record its issue.",
  media: "Describe an episode's images and choose its cover. The files workspace offers these only with editing files, so nothing checks this yet.",
};

/** How a permission is named in a toast or a refusal: a kind carries the menu it sits in. */
export function permissionTitle(perm: PermissionEntry): string {
  return perm.group === "episode" && perm.id !== EPISODE_HOLDINGS_PERMISSION ? `What episodes hold → ${perm.label}` : perm.label;
}

/** Kinds no door checks yet: listed so they can be given ahead of the feature. */
const RESERVED_HOLDINGS: ReadonlySet<EpisodeHoldingKind> = new Set(["media"]);

const EPISODE_HOLDING_ENTRIES: PermissionEntry[] = [
  {
    id: EPISODE_HOLDINGS_PERMISSION,
    source: "miadi",
    group: "episode",
    label: "Full management of what episodes hold",
    description: "Attach, change and remove everything an episode holds: every kind in \"What episodes hold\", and any kind added later. Each change lands in the chronicle as a writer's would. Making episodes, editing their files and choosing who sees them stay with writers.",
  },
  ...EPISODE_HOLDINGS.map((h): PermissionEntry => ({
    id: holdingPermission(h.kind),
    source: "miadi",
    group: "episode",
    label: h.label,
    description: HOLDING_DESCRIPTIONS[h.kind],
    ...(RESERVED_HOLDINGS.has(h.kind) ? { reserved: true } : {}),
  })),
];

const COMPANION_ENTRIES: PermissionEntry[] = COMPANION_SEATS.flatMap((companion): PermissionEntry[] => {
  const name = seatLabel(companion);
  return [
    { id: companionPermission("use", companion), source: "miadi", label: `Talk with ${name}`, description: `Record or write to ${name} in the conversations that open to them, on the companion page and in Miadi. It opens no conversation by itself, and starts no session. Someone a conversation names answers in that one without it. Admins hold it through their role.` },
    { id: companionPermission("start", companion), source: "miadi", label: `Start ${name}`, description: `Start ${name}'s session where a conversation opens to them, by pressing Start or by recording while ${name} is away, and begin a conversation of their own with ${name}. Each session runs on the factory's own account, which costs money. Includes talking with ${name}. Admins hold it through their role.` },
  ];
});

export const PERMISSION_CATALOG: readonly PermissionEntry[] = [
  { id: "tide_annotate", source: "miadi", label: "Annotate agent replies", description: "Fetch an agent's last reply in the Tide cockpit and mark it. Each mark carries this person's name, taken from their own token. Delivering the review and pressing Enter are not included." },
  { id: "tide_deliver", source: "miadi", label: "Deliver marks to agents", description: "Paste the marks on a fetched reply at the prompt of the agent that wrote it, through the pane guard. The agent does not start until Enter is pressed." },
  { id: "tide_submit", source: "miadi", label: "Press Enter in a pane", description: "Start the agent: press Enter after delivering marks (which needs \"Deliver marks to agents\" as well), and after a message typed in the Tide cockpit by someone whose role may steer panes. Without it the cockpit shows no Enter toggle and a message is typed but not submitted." },
  { id: "tide_peek", source: "miadi", label: "Read a pane's screen", description: "Read what any tmux pane on this host shows, through /api/tide/peek and the cockpit's inspector: its working folder, process id, attach command and up to 200 lines of its screen, with whatever was printed there. Wider than \"Annotate agent replies\", which reads only an agent's last reply. An admin passes without it." },
  { id: "tide_drafts_read", source: "miadi", label: "Read drafts being prepared", description: "See the sessions being prepared in the Tide cockpit's Drafts card and through /api/tide/drafts: their team, target session, state, moment and the labels their seats let them open. Never a draft's words. Admins hold it through their role." },
  { id: "tide_drafts_write", source: "miadi", label: "Decide on drafts being prepared", description: "Flag a draft ready (at a time, after a delay, or judged), end that flag, or withdraw the draft, from the Drafts card or /api/tide/drafts, whatever their role. tide records this person as the decision's actor, and the Enter it presses at the moment names them. Includes reading drafts. Admins hold it through their role." },
  { id: "tide_drafts_run", source: "miadi", label: "Run drafts being prepared", description: "Run a mctgo draft now from the Drafts card or POST /api/tide/drafts/<id>/run: tide completes a line left incomplete (a quote still open, a pasted copy of the prompt) and presses Enter once at its prompt, which starts the session it names. A person or an agent may be given it. tide records who ran it. Admins hold it through their role." },
  { id: "miadi_edit_file", source: "miadi", label: "Edit files in the viewer roots", description: "Open a .md or .html file that /v shows in the editor at /e and save it in place. Only existing files inside the configured view roots; a save is refused when the file changed since it was opened. Admins hold it through their role." },
  { id: "feedback_ship", source: "miadi", label: "Have feedback fixes shipped", description: "An issue this person opens on a repository with a feedback channel (miadi-feedback, jgwill/miadi-orchestration-kit#109) gets a seat that may merge and publish a minor fix itself. Their profile must carry their GitHub handle, which is how the channel finds them. Without it, a seat leaves every pull request for a maintainer. Admins hold it through their role." },
  { id: "tend_fire", source: "miadi", label: "Tend the fire", description: "Light or bank the fire in the forge, from the flame in the menu or /admin/forge-toggle. Banking it switches /forge to the closed text and stops GitHub STC events from steering the stcbot seat, while everything they record is still written; lighting it brings both back. Admins and firekeepers hold it through their role." },
  { id: "teaching_steward", source: "miadi", label: "Steward requests for teachings", description: "On /teachings, take up a request for a teaching: choose the circle and ceremony where it is talked about (an existing one, a new ceremony in a circle, or a new circle), find its host episode, move it through the writing stages, say it again for the person who asked and seat them where it is held, and edit the prompts the writing steps read. Includes the review below. Admins hold it through their role." },
  { id: "teaching_review", source: "miadi", label: "Review teachings being written", description: "On /teachings, write an editorial note on a request for a teaching and move it between being read against its criteria and being revised. The teacher reads each note and revises from it. Does not choose where a request is held or edit the prompts: that is stewarding. Admins hold it through their role." },
  { id: "screenwalk_steward", source: "miadi", label: "Steward screenwalk registrations", description: "On /screenwalks and through /api/screenwalks/registrations, register an uploaded screenwalk with the names proposed for it and propose its names again after a rejection. Includes the review below. Admins hold it through their role." },
  { id: "screenwalk_review", source: "miadi", label: "Review screenwalk names", description: "On /screenwalks, approve the safe title, title and description proposed for a screenwalk, approve them with changes, or reject them so they are proposed again, record oneself in audio or video about a proposal, store the video's transcript, and mark what the video is known to hold as checked. Each act carries this person's name. Facilitators of a circle opened for the screenwalk's episode review without it. Admins hold it through their role." },
  { id: "ask_memory", source: "miadi", label: "Ask the circle's memory", description: "Ask the wheel's memory a question from a ceremony they can open. The answer draws only on ceremonies this person may read, or on the circles they sit in when they ask across all of them. Includes replying in a conversation shared in a ceremony they can open. Admins hold it through their role; nobody else does until given it." },
  { id: "reply_shared_memory", source: "miadi", label: "Reply in shared memory conversations", description: "Reply to the memory in a conversation someone shared in a ceremony this person can open. It does not let them start a conversation. Each reply draws only on what this person may read. The one who shared a conversation and the facilitators of that ceremony's circle reply without it. Admins hold it through their role." },
  { id: "ncp_read", source: "miadi", label: "Read the story studio", description: "Open the NCP Story Studio at /ncp: every story project, its beats, elements, validation and terminology, through the pages and /api/ncp. The story agents answer with the prompt they would be sent, not a model call. Nothing is written." },
  { id: "ncp_write", source: "miadi", label: "Write in the story studio", description: "Create, import and save story projects at /ncp and through /api/ncp. Includes reading the studio. Deleting a project stays with admins." },
  { id: "ncp_agent", source: "miadi", label: "Ask the story agents", description: "An agent turn in the studio calls the model with this host's key, which costs money. Without this permission the turn returns the prompt it would send. Includes reading the studio." },
  { id: "ncp_comment", source: "miadi", reserved: true, label: "Comment on stories", description: "Leave comments on a story project, its beats and its elements, each carrying this person's name. Includes reading the studio. The studio has no comments yet." },
  { id: "ncp_developmental_feedback", source: "miadi", reserved: true, label: "Give developmental editor feedback", description: "Write developmental editor feedback on a story: premise, throughlines, character arcs, structure and pacing, recorded beside the story for its author and never as an edit to it. Includes reading the studio. The studio does not record this feedback yet." },
  // The Story Architect prototype is another application than the studio at /ncp, with a family of its own (jgwill/Miadi#1158).
  // It reads these from the `permissions` of GET /api/identity/me when a person signs in with their token.
  { id: "story_architect_read", source: "miadi", reserved: true, label: "Open the Story Architect studio", description: "Sign in to the Story Architect studio, the prototype outside this site, with a Miadi token, and read one's own story library there. The studio does not check it yet." },
  { id: "story_architect_write", source: "miadi", reserved: true, label: "Write in the Story Architect studio", description: "Create, save, rename, duplicate and delete stories in one's own library of the Story Architect studio. Signing in also needs the permission to open the studio. The studio does not check it yet." },
  { id: "story_architect_generate", source: "miadi", reserved: true, label: "Generate in the Story Architect studio", description: "A generation in the Story Architect studio calls the model with the factory's key, which costs money. Without this permission a signed-in person keeps their library and cannot generate. The studio does not check it yet." },
  // Weaverbird, the drawings people and agents talk over (rispecs/weaverbird/SPEC.md). Checked by lib/weaverbird/access.ts.
  { id: "weaverbird_read", source: "miadi", label: "Open drawings in Weaverbird", description: "Open a drawing (a state machine, an ERD, a scenario, a decision model or a system) kept in a repository the factory lists, by its rise:// address at a branch, a pull request or a commit, through /api/weaverbird/drawing and on the canvas at /weaverbird. The factory reads it with its own GitHub token, so this reaches the drawings of private repositories in that list, and nothing else in them. Holders of the API read tier open them without it. Admins hold it through their role." },
  // The shared skills, the commons (rispecs/factory-skill-management). Checked by lib/skill-doors.ts (jgwill/Miadi#1206).
  { id: SKILLS_READ, source: "miadi", label: "Read shared skills", description: "List and read the skills of the commons, their versions and where each comes from, through /api/llmops/skills. Opens nobody's own prompts or skills. Admins hold it through their role." },
  { id: SKILLS_CONTRIBUTE, source: "miadi", label: "Propose shared skills", description: "Propose that a skill of their own be shared, once someone else has asked for it, and propose revisions of shared skills. A proposal changes nothing published. Includes reading shared skills. Admins hold it through their role." },
  { id: SKILLS_PUBLISH, source: "miadi", named: true, label: "Publish shared skills", description: "Publish a skill that its author and the one who asked for it have both approved, publish a proposed revision, or return either with reasons. Includes reading shared skills. Held by name only: no role gives it, not even Admin." },
  { id: SKILLS_ADMIN, source: "miadi", named: true, label: "Manage who holds the skills permissions", description: "Give and take back the permissions to read, propose, publish and manage shared skills. Includes reading shared skills and seeing every proposal. Held by name only: no role gives it, not even Admin." },
  ...COMPANION_ENTRIES,
  ...EPISODE_HOLDING_ENTRIES,
  { id: FOUNDATIONS_READ_PERMISSION, source: "miadi", label: "Read Chronicle foundations", description: "Read the whole text of an episode's foundation documents (foundations/<topic>/*.md) with their own token, in Miadi or from ChatGPT through the Miadi connector, in episodes they can see. Nothing else: no other API route or file, no editing, publishing or managing what episodes hold. Admins hold it through their role." },
  { id: ADDRESS_ATTENTION_PERMISSION, source: "miadi", label: "Address Episode Attention", description: "Answer the questions an episode raises in its Attention panel, in the episode's room or on the chronicle board. The answer moves the item from open to answered in the episode and on the wheel. Reading Attention needs no permission." },
  { id: DEFINE_AGENTS_PERMISSION, source: "miadi", label: "Define agents", description: "On /me/agents, define an agent this person made: its name, and in their own words where it comes from, who answers for it and whom it serves, with which of their circles it sees. The agent holds the role Participant. Saying a relation again, and generating a token for an agent they answer for, need no permission: they follow from the relation the wheel holds. Admins hold it through their role." },
  { id: "create_beats", source: "community", label: "Speak in circles", description: "Speak turns and write diary entries in a ceremony they are seated in." },
  { id: "join_circles", source: "community", label: "Join circles", description: "Join a circle they are invited to." },
  { id: "witness", source: "community", label: "Witness turns", description: "Witness another participant's turn." },
  { id: "view_own_arc", source: "community", label: "See their own arc", description: "See the arc of their own participation." },
  { id: "create_circles", source: "community", label: "Open circles", description: "Open a circle and become its facilitator." },
  { id: "invite_members", source: "community", label: "Invite members", description: "Invite people into circles they sit in." },
  { id: "facilitate_ceremony", source: "community", label: "Facilitate ceremonies", description: "Open and close ceremonies in circles they sit in." },
  { id: "moderate", source: "community", reserved: true, label: "Moderate", description: "Moderate what is shared in circles." },
  { id: "view_community_patterns", source: "community", reserved: true, label: "See community patterns", description: "See patterns across the community." },
  { id: "view_historical_arcs", source: "community", reserved: true, label: "See historical arcs", description: "See past arcs across the community." },
  { id: "create_wisdom", source: "community", reserved: true, label: "Create wisdom", description: "Record wisdom for the community." },
  { id: "propose_themes", source: "community", reserved: true, label: "Propose themes", description: "Propose themes for circles." },
  { id: "read_personal_data", source: "community", reserved: true, label: "Read personal data", description: "Read personal data held for the community." },
  { id: "analyze_narrative", source: "community", reserved: true, label: "Analyze narrative", description: "Analyze narrative material." },
  { id: "read_public_api", source: "community", label: "Read the API", description: "Read Miadi's API beyond identity routes, like the reader token." },
];

/**
 * Miadi permissions a role holds without a grant. The community config's role
 * grants accept only the suite's own permissions, so a Miadi one a whole role
 * should carry is written here; `may()` and `/me` read it.
 */
export const MIADI_ROLE_PERMISSIONS: Readonly<Record<string, readonly string[]>> = {
  firekeeper: ["tend_fire"],
};

export function miadiRolePermissions(role: string): readonly string[] {
  return MIADI_ROLE_PERMISSIONS[role] ?? [];
}

/** Held by name only: the first holder's and those given to one person, never a role's or a shared token's. */
export function isNamedPermission(id: unknown): boolean {
  return SKILL_NAMED_PERMISSIONS.some((p) => p === id);
}

/** Does this list of a role's permissions carry this one? An admin's `*` carries everything but what is held by name. */
export function roleCarries(rolePermissions: readonly string[], id: string): boolean {
  return rolePermissions.includes(id) || (rolePermissions.includes("*") && !isNamedPermission(id));
}

/** May someone who holds these give this permission and take it back? A skills one needs `skills_admin`, which an admin's `*` does not carry. */
export function mayGive(held: readonly string[], id: string): boolean {
  return !isSkillPermission(id) || roleCarries(held, SKILLS_ADMIN);
}

const GRANTABLE = new Set(PERMISSION_CATALOG.map((p) => p.id));

export function isGrantable(id: unknown): id is string {
  return typeof id === "string" && GRANTABLE.has(id);
}

/** A person's additional permissions from their node metadata: known ids only, sorted, no duplicates. */
export function personGrantsOf(metadata: Record<string, unknown> | null | undefined): string[] {
  const raw = metadata?.grants;
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(isGrantable))].sort();
}

/** What one person may do, written for that person: what works today, and what was given and does nothing yet. */
export interface ExplainedPermissions {
  everything: boolean;
  works: { id: string; label: string; description: string; from: "role" | "given" }[];
  not_active: { id: string; label: string }[];
}

/**
 * The catalog read for one person. A role's permission and a grant read the same; `reserved` entries are named as doing
 * nothing yet, so a person is never told they can do what no feature offers. Permissions the catalog does not know are left out.
 */
export function explainPermissions(rolePermissions: readonly string[], grants: readonly string[]): ExplainedPermissions {
  const fromRole = new Set(rolePermissions);
  const everything = fromRole.has("*");
  const given = new Set(grants);
  const held = PERMISSION_CATALOG.filter((p) => roleCarries(rolePermissions, p.id) || given.has(p.id));
  return {
    everything,
    works: held.filter((p) => !p.reserved).map((p) => ({ id: p.id, label: p.label, description: p.description, from: roleCarries(rolePermissions, p.id) ? "role" : "given" })),
    not_active: held.filter((p) => p.reserved).map((p) => ({ id: p.id, label: p.label })),
  };
}

/** The email that explains them: a draft an admin reads, may edit, and sends. */
export function permissionsMailDraft(input: { name: string; roleLabel: string; explained: ExplainedPermissions; siteUrl: string; adminName: string }): { subject: string; text: string } {
  const { name, roleLabel, explained, siteUrl, adminName } = input;
  const lines = [`${name},`, "", `${adminName} gave you the role ${roleLabel} on Miadi (${siteUrl}). This is what that lets you do.`, ""];
  if (explained.everything) lines.push("Everything: an admin holds every permission, except those given to a person by name.", "");
  for (const p of explained.works) lines.push(`${p.label}: ${p.description}`, "");
  if (explained.not_active.length) lines.push(`Also given, and doing nothing yet because no feature uses them: ${explained.not_active.map((p) => p.label).join(", ")}.`, "");
  lines.push(`Questions go to ${adminName}.`);
  return { subject: `What you can do on Miadi, ${name}`, text: lines.join("\n") };
}
