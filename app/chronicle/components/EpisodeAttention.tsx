"use client";

/**
 * Chronicle host adapter for the reusable @miadi/attention-ui component.
 *
 * The package owns interaction and presentation. This adapter alone knows the
 * Miadi route, credential carrier, router refresh, and Chronicle palette.
 * Another host can supply a different onAnswer callback without copying the
 * component. Refs: jgwill/Miadi#631, jgwill/Miadi#635.
 */

import { AttentionPanel } from "@miadi/attention-ui";
import "@miadi/attention-ui/styles.css";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import type { AttentionItem } from "../lib/attention";
import {
  ATTENTION_THEME,
  READ_ONLY_LABEL,
  answerAttentionItem,
  useAttentionAccess,
} from "../lib/attentionHost";

export function EpisodeAttention({
  episode,
  items,
  parseError,
  focusId,
}: {
  episode: string;
  items: AttentionItem[];
  parseError?: string;
  /** Arriving from the chronicle board: the question this visit is about. */
  focusId?: string;
}) {
  const router = useRouter();
  const access = useAttentionAccess();
  // The room already names its episode. Keep that identity in the HTTP adapter,
  // but omit the repeated folder slug from each visual row—especially on phones.
  const roomItems = useMemo(
    () => items.map(({ episode: _room, ...item }) => item),
    [items],
  );

  // The panel already opened it; bring it into view under the room masthead.
  useEffect(() => {
    if (!focusId) return;
    const row = document.querySelector(`[data-attention-id="${CSS.escape(focusId)}"]`);
    row?.scrollIntoView({ block: "center" });
  }, [focusId]);

  // The room owns the episode identity; the row only has to name the item.
  const answer = (item: { id: string }, text: string) =>
    answerAttentionItem({ episode, id: item.id, answer: text });

  return (
    <div data-attention-access={access} style={{ marginTop: 18 }}>
      <AttentionPanel
        items={roomItems}
        initialOpenId={focusId}
        parseError={parseError}
        onAnswer={answer}
        onAnswered={() => router.refresh()}
        interaction={access === "answer" ? "answer" : "read-only"}
        labels={{
          readOnly:
            access === "checking" ? "Checking answer access…" : READ_ONLY_LABEL,
        }}
        theme={ATTENTION_THEME}
      />
    </div>
  );
}
