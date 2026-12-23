/**
 * The vessel side of a ceremony bound to an episode.
 *
 * gmtermux writes `ceremonies/<uuid>/notes.md` inside the episode directory
 * (`web/pixel/episodes/store.js`); Guillaume chose that shape on episode 349
 * (`episode-binding-shape`, 2026-09-18). This writes the same file from Miadi
 * when a ceremony is opened with an `episode_path`. The wheel side of the
 * binding is the record's typed `episode_path` (0.14.0). Creation doors land
 * the new note through the Factory; mint and review land their own transaction.
 */

import { mkdir, writeFile, access } from "node:fs/promises";
import { join } from "node:path";
import { landCeremonyNote, resolveDoorContext, type LandPathsResult } from "@miadi/inquiry-weave";
import type { CeremonyLog } from "@medicine-wheel/ontology-core";
import { EPISODE_PATH } from "@/lib/episode-wheel";

const CEREMONY_ID = /^[a-z0-9:._-]+$/i;

export function chronicleRoot(): string | null {
  const raw = process.env.MIADI_CHRONICLE_ROOT?.trim();
  return raw ? raw.replace(/\/+$/, "") : null;
}

export interface CeremonyNoteResult {
  relative_path: string;
  written: boolean;
  reason?: string;
}

export interface CeremonyNoteExtra {
  openedBy?: string;
  circle?: string;
  /** What the ceremony gathers around (its `subject_id`), as a link. */
  about?: { label: string; url: string };
}

export function ceremonyNoteMarkdown(ceremony: CeremonyLog, extra: CeremonyNoteExtra = {}): string {
  const lines = [
    `# Ceremony ${ceremony.id} — ${ceremony.type.replace("_", " ")}, ${ceremony.direction}`,
    "",
    ...(ceremony.episode_path ? [`**Episode:** miadi-chronicle://${ceremony.episode_number ?? ceremony.episode_path}`] : []),
    `**Opened:** ${ceremony.timestamp}${extra.openedBy ? ` by ${extra.openedBy}` : ""}${ceremony.source ? ` through ${ceremony.source}` : ""}`,
    // The circle as a reference any chronicle surface resolves for its reader (jgwill/Miadi#680).
    ...(extra.circle ? [`**Circle:** ${extra.circle}${ceremony.circle_id ? ` (<miadi-circle:${ceremony.circle_id}>)` : ""}`] : []),
    ...(extra.about ? [`**About:** [${extra.about.label}](${extra.about.url})`] : []),
    ...(ceremony.participants.length ? [`**Participants:** ${ceremony.participants.join(", ")}`] : []),
    ...(ceremony.medicines_used.length ? [`**Medicines:** ${ceremony.medicines_used.join(", ")}`] : []),
    "",
    "## Intention",
    "",
    ...ceremony.intentions.map((i) => `- ${i}`),
    "",
    "## Notes",
    "",
    "- Turns, witnesses and the closing live on the wheel: `GET $MIADI_CHRONICLE_MW_URL/api/narrative/beats` (beats naming this ceremony), `GET /api/ceremonies?closes=" + ceremony.id + "`.",
    "",
  ];
  return lines.join("\n");
}

/** Write `ceremonies/<id>/notes.md` in the vessel. Never overwrites a note that exists. */
export async function writeCeremonyNote(
  episodePath: string,
  ceremony: CeremonyLog,
  extra: CeremonyNoteExtra = {},
): Promise<CeremonyNoteResult> {
  const relative_path = `ceremonies/${ceremony.id}/notes.md`;
  const root = chronicleRoot();
  if (!root) return { relative_path, written: false, reason: "MIADI_CHRONICLE_ROOT is not set" };
  if (!EPISODE_PATH.test(episodePath)) return { relative_path, written: false, reason: "not an episode directory name" };
  if (!CEREMONY_ID.test(ceremony.id) || ceremony.id === "." || ceremony.id === "..") return { relative_path, written: false, reason: "ceremony id is not a safe path segment" };
  const vessel = join(root, episodePath);
  try {
    await access(vessel);
  } catch {
    return { relative_path, written: false, reason: `no vessel at ${episodePath}` };
  }
  const dir = join(vessel, "ceremonies", ceremony.id);
  const file = join(dir, "notes.md");
  try {
    await access(file);
    return { relative_path, written: false, reason: "a note already exists; corrections go beside, never over" };
  } catch {
    /* absent: write it */
  }
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(file, ceremonyNoteMarkdown(ceremony, extra), { encoding: "utf8", flag: "wx" });
    return { relative_path, written: true };
  } catch (error) {
    return { relative_path, written: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

/** The Factory owns landing after creation. Report a debt without failing the already-open ceremony. */
export async function landWrittenCeremonyNote(
  episodePath: string | undefined,
  ceremonyId: string,
  note: CeremonyNoteResult | null | undefined,
  subject: string,
  land = true,
): Promise<{ landing: LandPathsResult | null; owedActions: string[] }> {
  if (!episodePath || !note) return { landing: null, owedActions: [] };
  const landDoor = `POST /api/chronicle/episodes/${episodePath}/land`;
  if (!note.written) return { landing: null, owedActions: [`${landDoor} (${note.reason ?? "ceremony note could not be written"})`] };
  if (!land) return { landing: null, owedActions: [`${landDoor} (the ceremony's note, kept in the vessel by land: false)`] };
  try {
    const root = chronicleRoot();
    if (!root) throw new Error("MIADI_CHRONICLE_ROOT is not set");
    const landing = await landCeremonyNote(resolveDoorContext({ chronicleRoot: root }), episodePath, ceremonyId, subject);
    return {
      landing,
      owedActions: landing.push.state === "pushed" ? [] : [`${landDoor} (${landing.commit.observed}; ${landing.push.observed})`],
    };
  } catch (error) {
    return { landing: null, owedActions: [`${landDoor} (landing the ceremony's note failed: ${error instanceof Error ? error.message : String(error)})`] };
  }
}
