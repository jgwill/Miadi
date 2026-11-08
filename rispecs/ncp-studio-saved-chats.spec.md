# Saved chats in the Story Studio

**Status:** plan, not built. Guillaume asked for it on 2026-11-08 while moving the studio's model calls to the LLM gateway.

## Desired outcome

A person opens a story in the studio and finds the chats held about that story, each with a name. They reopen one, read it, and continue it. Each chat has one identifier, and that same identifier is the session at the tracing provider, so a chat and its traces are found from each other without a lookup table.

## Current reality

- A conversation lives in React state, in `useAgentConversation` (`app/ncp/components/agent-panel.tsx`). It survives the mobile sheet closing and is gone on reload.
- The whole history is sent with every turn, through two doors: the server action `askAgent` and `POST /api/ncp/agent`. Both end in `takeTurn` (`app/ncp/lib/agent-turn.ts`).
- Since the gateway change, each conversation has a `sessionId` of the form `ncp-studio-<uuid>`, made in the browser on the first question. `takeTurn` validates it and sends it as `langfuse-session-id`. It is not stored anywhere yet.
- A story's store (`StoryStore` in `packages/ncp-story-studio/src/store/index.ts`, with `json.ts` and `neon.ts` behind it) holds projects and has no notion of a chat.

## The record

```ts
interface StoryChat {
  id: string            // the sessionId, unchanged: the provider's session id
  project_id: string
  name: string
  created_at: string
  updated_at: string
  created_by?: string   // the person, when the door knows one
  turns: Array<{
    role: "user" | "agent"
    content: string
    segments?: MessageSegment[]
    provenance?: AgentAnswer["provenance"]  // keeps each turn's trace address
    at: string
  }>
}
```

The id is the join. No second identifier is created, so the tracing address of a session is `miadi-tracing:eng/session/<id>` for any chat.

## Phases

### Phase 1: a chat persists

`StoryStore` gains `listChats(projectId)`, `getChat(projectId, chatId)`, `saveChat(chat)` and `removeChat(projectId, chatId)`, in both the JSON and Neon stores. `takeTurn`'s doors save the turn after a live answer. The server reads the history from the stored chat, so the browser stops being its source.

### Phase 2: a chat has a place in the panel

The agent panel lists the story's chats, opens one, starts a new one and renames one. A new chat takes its first question as its name until a person gives it another.

### Phase 3: from a chat to its record

The panel opens a chat's session address and each turn's trace address.

## Open

| code | question |
|---|---|
| Q1 | Is a chat private to the person who started it, or readable by everyone who can read the story? |
| Q2 | Does a dry run belong in a saved chat? |
| Q3 | Should a person with a specific role supply their own Langfuse user id? Deferred by Guillaume to a later phase. It needs `langfuse-user-id`, which only a service account key honors, and the factory now uses one. |
