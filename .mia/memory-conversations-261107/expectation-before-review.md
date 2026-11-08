# What I expect the review to raise (written before it runs, 2026-11-07, Opus 5.5)

1. Whose reach applies when a second person replies in a shared conversation (theirs, per turn), and that quotes must be filtered per reader at read time, not at share time.
2. Deleting a conversation leaves its Langfuse traces; the confirm must say so, or traces must be removable.
3. "Ask again": does it replace the answer or keep both versions.
4. The records match on short follow-ups (F4) is not designed in the wheel yet.
5. The saved Langfuse template v1 does not mention earlier turns; the wheel prepends them, so an admin cannot place them.
6. Streaming needs a streaming door end to end (Honcho → wheel → Miadi route → browser), and a timeout story.
7. Agents as holders: an agent asking through MCP `memory_ask` would hold conversations too; listing must not mix them into a person's list.
8. A holder who loses access to the ceremony of a shared conversation.
9. Two hosts (the wheel's MCP and Miadi) writing the same conversation at once: the jsonl store's lock.
10. The desk: how a conversation attaches to an episode and how an answer becomes a card citation.
