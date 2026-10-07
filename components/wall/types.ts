/** What `GET /api/wall` answers (app/api/wall/route.ts), as the browser reads it. */

import type { WallCeremonyView, WallDiaryRecord, WallKind } from "@/lib/wall";
import type { TurnRecord } from "@/components/ceremony/turn-card";

export type WallCeremony = WallCeremonyView & { can: { speak: boolean; witness: boolean; diary: boolean } };

export type WallEntry = WallDiaryRecord & { participant_name: string };

export type WallFeedItem =
  | { kind: "turn"; id: string; at: string; ceremony_id: string; turn: TurnRecord & { witnesses?: string[] } }
  | { kind: "diary"; id: string; at: string; ceremony_id: string; entry: WallEntry }
  | { kind: "opened"; id: string; at: string; ceremony_id: string }
  | { kind: "closed"; id: string; at: string; ceremony_id: string; learnings: string[] };

export interface WallCircle {
  id: string;
  name: string;
  direction: string;
  is_public: boolean;
  role: string;
  latest_at: string;
}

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
  can: { speak: boolean; witness: boolean };
}
