# Memory conversations: the conversation that decided them (2026-11-07)

Session `t8-memory-honcho-chat-history-261107` (Claude Code, Opus 5.5, gaia, mia).
Guillaume's messages are verbatim (voice dictation). Mia's replies are the decision parts, verbatim.

## 1. Guillaume

> @app/ is in relation to the medicine-wheel chat/honcho that consumes /workspace/repos/miadisabelle/mia-honcho/ from our tailscale... I will watch I queried it inside of one of the ceremony which queried all of the talking Circle and I got a very good result and I want to know if it's possible to have a chat history so there would be a way to actually have a couple of discussion with the agent not just asking one question and we have one answer so we would be capable of actually replying to the agent and have a chat history

## 2. Mia (findings F1 to F5, plan A1 to A6, R1, O1, O2, D1)

- F1. Honcho's dialectic is one query in, one answer out. `DialecticOptions` (mia-honcho `src/schemas/api.py:772`) has no history field. Its only history is one session's own messages (`src/dialectic/core.py:179`), skipped when the ask spans many sessions.
- F2. `AskInput.prompt` (medicine-wheel `src/memory/src/index.ts:305`) is sent to Honcho as the query (line 440), up to 10,000 characters.
- F3. `app/api/ceremony/[id]/memory/route.ts` sends the bare question. Only the home door (`app/api/circles/memory/route.ts`, jgwill/Miadi#884) wraps it in the `circle-memory-ask` template.
- F4. The wheel matches its own records on `question` only; a short follow-up matches poorly.
- F5. Langfuse traces accept `sessionId`.
- A1-A6: doors accept earlier turns, `{{conversation}}` in the template, ceremony door uses the template, the panels show the thread and a reply box, each turn traced with sessionId, tests + UI gate + prod build.
- R1. A wrong answer can feed the next.
- O1 browser tab + Langfuse session; O2 a wheel record in the ceremony, which the memory would recall. D1: where conversations are kept.

## 3. Guillaume

> Obviously, it implies that we would be capable of managing multiple chat inside of a ceremony, maybe. Or it would be by user or by ceremony. You could create a chat with the memory when you are inside of a ceremony and choose the scope. Like, is this chat in my user storage or is it in the ceremony storage? So everybody could actually chat on it. But I don't know, it would separate that into phases, but obviously, the question here is we want to build up something that would enable at least the refinement. I'm asking a question, I'm having an output, this is great. I want to reply to the memory to have another message being replied. And right now, it doesn't get saved, We ask, we get an answer, and after that, we don't have any access on the user interface. Maybe these data are saved somewhere, but there is no connection to actually see which question the memory was asked and have a little bit of history about that, So it sounds like you're telling me that there's some tracing that happens. This is great. And when you're talking about the risk of one wrong answer can feed the next, I'm not so sure about that risk. So maybe based on what I said here, you could rephrase it if that's relevant. And you're talking where the conversations are kept. When you say in the browser tab, it doesn't make sense. In LangFuse session, it makes sense. And obviously, it's not a matter of having the memory reuse the chat that we had. It's just to have a chat history and a way to manage them. Pretty much like if we were chatting with one of our agents, basically. And this option where we could recall chat that we had within the memory itself, I'm not sure about it. And for where the conversations are kept, my God, you're the specialist on analyzing and making this happen as simply as possible and as complete as possible at the same time.

(mid-turn) > Okay, and I'm not saying that you should put anything inside of the medicine wheel, but I know that this chat and memory thing, we're consuming a medicine wheel package that comes from that. So I'm thinking that we need to think of what goes in the medicine wheel and what does not, maybe.

(mid-turn) > But please think carefully here. I don't want to be pleased. I just want a great design that is valid, reusable, and shareable.

## 4. Mia

- F6. Three Miadi surfaces ask the memory (ceremony room, home, Author's Desk) and agents ask through the wheel's MCP `memory_ask`. Conversations kept in Miadi are invisible to agents and the desk.
- F7. Only beats, ceremonies and diary entries are projected into Honcho (medicine-wheel `lib/honcho-projection.ts`). The wheel already keeps memory output (`memory_conclude` → knowledge nodes, `metadata.kind: memory_projection`).
- F8. The wheel accepts a 20,000-character prompt (`app/api/memory/ask/route.ts:22`), Honcho takes 10,000. The provider knows its limit, so fitting turns in belongs in `@medicine-wheel/honcho`.
- D2. The wheel keeps conversations with its memory: `@medicine-wheel/memory` defines a conversation (holder, shared in a ceremony or nowhere, turns with asker, question, reach, answer, sources as wheel records), its own store file, never projected; API + MCP + `wheel().memory` gain start, reply, list, read, delete; a reply sends earlier turns and the provider fits them.
- D3. Miadi keeps access (`lib/ceremony-access.ts`), the prompt (Langfuse `circle-memory-ask`), and a Langfuse session per conversation. Langfuse is cloud.langfuse.com.
- D4. A shared conversation reaches only its own ceremony.
- R1, O1, O2 withdrawn. Phases A7 wheel, A8 Miadi ceremony + home, A9 sharing, A10 desk + agents.
- The Miadi-only prompt change was reverted; seed diff `.mia/memory-conversations-261107/seed-conversation-block.patch`.

## 5. Guillaume

> I just saw the Author's desk (ecrire.sanctuaireagentique.com) And I haven't thought about that when I made my inquiry here, because basically creators that query the circle in the context of their creative process, the chat history and the way it's dealt with could be completely different.
>
> A shared conversation reaches only its own ceremony. You're saying otherwise a turn ask with all my circle. You're implying it's a turn to ask, which I don't think it is. So I don't know what you mean by that point D4 here, but I followed the part where you say a personal conversation can use any reach. But I mean, we can actually share a conversation that we had from a ceremony where we queried all the circles because we had a question for that ceremony that might have a relation with all of the other circles. So basically, we might want to share the conversation, but I'm a little confused on that point.
>
> D3, you're talking about keep access, the prompt and the trace. I guess that I'm not sure. There are things that make sense in what you talking about your decision point. What I would add on is from my feeling is there might be a permission about accessing. Now I'm confused a little bit here, but it feels like there is no real decision in what you're talking about there.
>
> D2 about the medicine wheel keeps conversation with its memory. You're talking about storing inside of the medicine wheel, which makes sense. There's the part where you say are never sent to Ancho, but we're querying Ancho, so there's something here that contradicts itself. But basically, definitely, there seems to be some upstream work on the medicine wheel for sure.
>
> Also for the user design, I would try to use some icons and make sure to refine and do something great about, you know, get inspired. There's so much chat conversation on the web and things. I mean, I want an incredible experience when we are there. And obviously, you know, the fact that we're capable of having a conversation like that, it's going to imply reusable components that we want to package and reuse everywhere and not duplicate the work.
>
> You're talking about the Orcho's desk. I think I talked about it before, but a little later in your message. Yes, it uses memory ask, and you're saying it works with the same conversation. I don't know that much what you're talking about, but for sure we want a memory there, and we want to be capable of having probably many conversation and be capable of doing something great and amazing there.
>
> All right, so consider what I just gave you, and I try to come back immediately with what would need my actual attention before you start into action, packaging, publishing, validating, and all these things.

## 6. Mia

- D2 corrected: Honcho reads the question and earlier turns each time it answers and keeps none of it (its dialectic tools only read, mia-honcho `src/utils/agent_tools.py:861`). Conversations are never added to Honcho's sessions, which are what it learns from.
- D3 withdrawn. Permissions: reading a shared conversation follows the read rule of the place it is shared in; replying needs `ask_memory`; sharing, unsharing, deleting are the holder's. No new permission.
- D4 withdrawn ("a turn" = one question and its answer).
- Q1. A conversation that reached all my circles, shared in a ceremony: readers see every question and answer; a quote from a circle they do not sit in shows only that circle's name; before sharing, the holder sees the circles the answers drew on. The answer text still summarises those circles.
- Q2. The desk today keeps nothing the memory answers unless the author cites a ceremony on a card (`app/api/ncp/desk/[episode]/memory/route.ts`, jgwill/Miadi#780). Recommendation: the desk keeps the author's conversations, private to them, attached to the episode; citing on a card stays the way an answer enters the writing.
- Q3. Open the upstream work: issue in jgwill/medicine-wheel, a new record kind in the wheel's store, a suite release, ilex upgraded.
- A11. One chat component in `@medicine-wheel/ui-components`, used by the ceremony room, home, the desk and the wheel's own app; Record and Hear (`@miadi/capture-ui`) passed in, since the wheel never imports `@miadi`.
- A12. Conversation list (search, rename, delete); thread with a docked composer (Enter sends, Record); streaming answer; source chips that open; Copy, Hear, Ask again; Langfuse session link for admins; full screen on a phone; every action an icon. Streaming needs the wheel's ask to stream.

## 7. Guillaume

> Q1. Go with your recommendations.
>
> Q2. Go with your recommendation.
>
> Q3. Obviously, you open the upstream work. You work on the wheel, you publish new packages, you verify, you install them in the factory. You make this working, you test, and if you need to patch and publish again the medicine wheel, you do that.
>
> And the whole user experience that you're designing and what you are giving in terms of actions makes sense. You could start your work and maybe have a sub-agent review our whole conversation and planning, so it could give you some insight. We might have forgot little things, and as you progress, you're going to get the result from that sub-agent. So it's going to help you adjust and get something even more precise in terms of what we would do, decide, and make happen. And at key steps later on, you could also use sub-agents to revise and review your work to make it even better.
