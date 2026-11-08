## Context

- The wheel's memory answers one question at a time. `AskInput` (`src/memory/src/index.ts:297`) carries a `question` and an optional `prompt` (jgwill/medicine-wheel#171). Nothing carries the earlier questions and answers of a conversation, so a reply such as "revise what you just wrote" reaches the memory with no context.
- Honcho's dialectic (`miadisabelle/mia-honcho` `src/schemas/api.py:772`, `DialecticOptions`) has no history field. Its query accepts 10,000 characters, while the wheel's ask door accepts a 20,000-character prompt (`app/api/memory/ask/route.ts:22`). Only the provider knows its own limit. Honcho itself needs no change: its dialectic tools only read (`src/utils/agent_tools.py:861`), so a question sent to it is not kept.
- Nothing keeps what was asked and answered. Miadi asks from three surfaces (a ceremony room, its home page, the Author's Desk), and agents ask through the MCP tool `memory_ask`. Each answer is gone once its page is left.
- Only beats, ceremonies and diary entries are projected into Honcho (`lib/honcho-projection.ts`). A record of another kind stays out of the memory unless someone chooses to send it.
- The store adds a record kind by the same pattern each time: an interface section in `src/storage-provider/src/interface.ts`, shared semantics in their own file (`capture-records.ts`), a JSONL file in `jsonl.ts` and a table in `neon.ts`.

## Desired State

- `@medicine-wheel/memory` defines a memory conversation: who holds it (a person or an agent, by wheel id), where it was opened (a ceremony, an episode, or nowhere in particular), where it is shared (one ceremony, or nowhere), its title, and its turns. A turn names who asked, the question, the prompt the host wrapped it in, how far it reached, and the answer with its sources as wheel records.
- A reply asks the memory with the earlier turns. The provider fits them within its own limit: the latest answer is always sent whole, older turns are shortened and then left out, and the memory is told how many were left out.
- The store keeps conversations in their own file (`memory-conversations.jsonl`) and table, and never projects them into the memory.
- "Ask again" adds a turn marked `retry_of` the latest question: both answers are kept, and the newest one continues the conversation.
- The wheel answers `/api/memory/conversations` (start or reply, list with search, read, rename, share or unshare, delete), `@medicine-wheel/client` offers `wheel().memory.conversations`, and the MCP server offers the same to agents. `/api/memory/ask` also takes `earlier` turns from a host that keeps its own.
- The host still decides who may reach which ceremonies and who may read a conversation. The wheel records what was asked within the scope the host gave.
- A conversation view in `@medicine-wheel/ui-components` draws a conversation the same way in every host. The host passes in what is its own: voice, links, markdown.

## Action Steps

- [ ] Conversation contract and the fold of earlier turns in `@medicine-wheel/memory`, with tests
- [ ] The Honcho provider fits earlier turns within 10,000 characters
- [ ] The records match on a reply reads the conversation's first question as well
- [ ] The Honcho message search uses the person's words, not the host's whole prompt
- [ ] Store: `memory-conversations.jsonl` and the `memory_conversations` table, with tests
- [ ] Doors `/api/memory/conversations` and `/api/memory/conversations/[id]`
- [ ] `wheel().memory.conversations` in `@medicine-wheel/client`
- [ ] MCP tools for agents
- [ ] Conversation view in `@medicine-wheel/ui-components`
- [ ] Release, registry check, ilex wheel upgraded
- [ ] Miadi consumes it (jgwill/Miadi#690)

## Structural Tension

A person who receives a good answer from the circles' memory cannot reply to it, and loses it when they leave the page. The wheel holds the memory and every host asks through it, so the wheel is where a conversation with the memory can exist once and be read the same way everywhere.

## Related

- jgwill/medicine-wheel#149 (every memory question goes through the wheel)
- jgwill/medicine-wheel#171 (`AskInput.prompt`)
- jgwill/Miadi#690 (a person in a talking circle asks its memory)
- jgwill/Miadi#884 (home asks every circle's memory, prompt in Langfuse)
- jgwill/Miadi#780 (Author's Desk)
- The conversation that decided this: `jgwill/Miadi` `.mia/memory-conversations-261107/conversation.md`
