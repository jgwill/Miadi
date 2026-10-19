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
 * NOT HERE. `manage_people` stays with admins: whoever holds it can change any
 * role, including their own to admin, so granting it one person at a time
 * would be admin under another name. `*` is never grantable. This module has
 * no imports so the admin page can use it in the browser.
 */

export type PermissionSource = "community" | "miadi";

export interface PermissionEntry {
  id: string;
  label: string;
  description: string;
  source: PermissionSource;
  /** True when no feature checks it yet: it can be given ahead of the feature, and the admin page says so. */
  reserved?: boolean;
}

export const PERMISSION_CATALOG: readonly PermissionEntry[] = [
  { id: "tide_annotate", source: "miadi", label: "Annotate agent replies", description: "Fetch an agent's last reply in the Tide cockpit and mark it. Each mark carries this person's name, taken from their own token. Delivering the review and pressing Enter are not included." },
  { id: "tide_deliver", source: "miadi", label: "Deliver marks to agents", description: "Paste the marks on a fetched reply at the prompt of the agent that wrote it, through the pane guard. The agent does not start until Enter is pressed." },
  { id: "tide_submit", source: "miadi", label: "Press Enter in a pane", description: "Start the agent: press Enter after delivering marks (which needs \"Deliver marks to agents\" as well), and after a message typed in the Tide cockpit by someone whose role may steer panes. Without it the cockpit shows no Enter toggle and a message is typed but not submitted." },
  { id: "miadi_edit_file", source: "miadi", label: "Edit files in the viewer roots", description: "Open a .md or .html file that /v shows in the editor at /e and save it in place. Only existing files inside the configured view roots; a save is refused when the file changed since it was opened. Admins hold it through their role." },
  { id: "tend_fire", source: "miadi", label: "Tend the fire", description: "Light or bank the fire in the forge, from the flame in the menu or /admin/forge-toggle. Banking it switches /forge to the closed text and stops GitHub STC events from steering the stcbot seat, while everything they record is still written; lighting it brings both back. Admins and firekeepers hold it through their role." },
  { id: "ask_memory", source: "miadi", label: "Ask the circle's memory", description: "Ask the wheel's memory a question from a ceremony they can open. The answer draws only on ceremonies this person may read, or on the circles they sit in when they ask across all of them. Admins hold it through their role; nobody else does until given it." },
  { id: "ncp_read", source: "miadi", label: "Read the story studio", description: "Open the NCP Story Studio at /ncp: every story project, its beats, elements, validation and terminology, through the pages and /api/ncp. The story agents answer with the prompt they would be sent, not a model call. Nothing is written." },
  { id: "ncp_write", source: "miadi", label: "Write in the story studio", description: "Create, import and save story projects at /ncp and through /api/ncp. Includes reading the studio. Deleting a project stays with admins." },
  { id: "ncp_agent", source: "miadi", label: "Ask the story agents", description: "An agent turn in the studio calls the model with this host's key, which costs money. Without this permission the turn returns the prompt it would send. Includes reading the studio." },
  { id: "ncp_comment", source: "miadi", reserved: true, label: "Comment on stories", description: "Leave comments on a story project, its beats and its elements, each carrying this person's name. Includes reading the studio. The studio has no comments yet." },
  { id: "ncp_developmental_feedback", source: "miadi", reserved: true, label: "Give developmental editor feedback", description: "Write developmental editor feedback on a story: premise, throughlines, character arcs, structure and pacing, recorded beside the story for its author and never as an edit to it. Includes reading the studio. The studio does not record this feedback yet." },
  { id: "create_beats", source: "community", label: "Speak in circles", description: "Speak turns and write diary entries in a ceremony they are seated in." },
  { id: "join_circles", source: "community", label: "Join circles", description: "Join a circle they are invited to." },
  { id: "witness", source: "community", label: "Witness turns", description: "Witness another participant's turn." },
  { id: "view_own_arc", source: "community", label: "See their own arc", description: "See the arc of their own participation." },
  { id: "create_circles", source: "community", label: "Open circles", description: "Open a circle and become its facilitator." },
  { id: "invite_members", source: "community", label: "Invite members", description: "Invite people into circles they sit in." },
  { id: "facilitate_ceremony", source: "community", label: "Facilitate ceremonies", description: "Open and close ceremonies in circles they sit in." },
  { id: "moderate", source: "community", label: "Moderate", description: "Moderate what is shared in circles." },
  { id: "view_community_patterns", source: "community", label: "See community patterns", description: "See patterns across the community." },
  { id: "view_historical_arcs", source: "community", label: "See historical arcs", description: "See past arcs across the community." },
  { id: "create_wisdom", source: "community", label: "Create wisdom", description: "Record wisdom for the community." },
  { id: "propose_themes", source: "community", label: "Propose themes", description: "Propose themes for circles." },
  { id: "read_personal_data", source: "community", label: "Read personal data", description: "Read personal data held for the community." },
  { id: "analyze_narrative", source: "community", label: "Analyze narrative", description: "Analyze narrative material." },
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
