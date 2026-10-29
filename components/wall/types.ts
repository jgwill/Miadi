/** What `GET /api/wall` answers (app/api/wall/route.ts), as the browser reads it. */

import type { WallCeremonyView, WallDiaryRecord, WallKind } from "@/lib/wall";
import type { TurnRecord } from "@/components/ceremony/turn-card";
import type { SliceCircle } from "@/lib/web-slice";

export type WallCeremony = WallCeremonyView & { can: { speak: boolean; witness: boolean; diary: boolean } };

export type WallEntry = WallDiaryRecord & { participant_name: string };

export type WallFeedItem =
  | { kind: "turn"; id: string; at: string; ceremony_id: string; turn: TurnRecord & { witnesses?: string[] } }
  | { kind: "diary"; id: string; at: string; ceremony_id: string; entry: WallEntry }
  | { kind: "opened"; id: string; at: string; ceremony_id: string }
  | { kind: "closed"; id: string; at: string; ceremony_id: string; learnings: string[] };

/** The first twelve circles carry their detail (intention, members, open ceremonies, latest turn); the rest only a name and a time. */
export type WallCircle = SliceCircle;

export interface WallEpisode {
  episode_path: string;
  number?: number;
  title?: string;
  latest_at: string;
}

export interface WallResponse {
  me: { id: string; name: string };
  kind: WallKind;
  items: WallFeedItem[];
  next: string | null;
  ceremonies: Record<string, WallCeremony>;
  open: string[];
  circles: WallCircle[];
  episodes: WallEpisode[];
  /** `ask`: may ask the circles' memory (`ask_memory`). */
  can: { speak: boolean; witness: boolean; ask?: boolean };
}
