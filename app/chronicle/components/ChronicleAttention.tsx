"use client";

/**
 * The chronicle-wide attention board: every open item across every episode,
 * answered where it is read. It is the same @miadi/attention-ui panel the
 * episode room uses — the only difference is that each row belongs to a
 * different room, so this host supplies the link (renderEpisodeRef, 0.2.0).
 *
 * Refs: jgwill/Miadi#631, jgwill/Miadi#635.
 */

import { AttentionPanel } from "@miadi/attention-ui";
import "@miadi/attention-ui/styles.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { OpenAttention } from "../lib/attention";
import {
  ATTENTION_THEME,
  READ_ONLY_LABEL,
  answerAttentionItem,
  useAttentionAccess,
} from "../lib/attentionHost";
import { PALETTE } from "../lib/theme";

export function ChronicleAttention({
  items,
  total,
}: {
  items: OpenAttention[];
  total: number;
}) {
  const router = useRouter();
  const access = useAttentionAccess();

  // An empty panel would say "Attention complete", which is false when the
  // search simply matched nothing. The board states which it is.
  if (items.length === 0 && total > 0) {
    return (
      <div style={{ fontSize: 13, color: PALETTE.muted }}>
        No open item matches this search — {total} still wait across the
        chronicle.
      </div>
    );
  }

  return (
    <div data-attention-access={access}>
      <AttentionPanel
        items={items}
        renderEpisodeRef={(item) => {
          if (!item.episode) return null;
          const room = `/chronicle/${encodeURIComponent(item.episode)}`;
          return (
            <span style={{ display: "inline-flex", gap: 12, flexWrap: "wrap" }}>
              <Link href={room}>{item.episode} →</Link>
              {/* The same room, opened on this question — the board's reader
                  should not have to find it a second time. */}
              <Link href={`${room}?attention=${encodeURIComponent(item.id)}`}>
                this question in the room →
              </Link>
            </span>
          );
        }}
        onAnswer={(item, answer) =>
          answerAttentionItem({ episode: item.episode!, id: item.id, answer })
        }
        onAnswered={() => router.refresh()}
        interaction={access === "answer" ? "answer" : "read-only"}
        labels={{
          title: "Needs your attention",
          completeTitle: "Nothing waits on you",
          openSuffix: "newest first — answer one here, or open its room",
          completeSuffix:
            "decisions recorded across the chronicle",
          readOnly:
            access === "checking" ? "Checking answer access…" : READ_ONLY_LABEL,
        }}
        theme={ATTENTION_THEME}
      />
    </div>
  );
}
