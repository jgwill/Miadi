# Honcho and Medicine-Wheel Memory Integration Schema 260903

>By the Miadi-Chronicle and Medicine-Wheel development team
>https://youtu.be/oXR0dO8cNc0


## Intent

Would lead to implementing inside the repo jgwill/medicine-wheel an integration to 'honcho' and if whatever is needed on the repo miadisabelle/mia-honcho as well

## Discussion

### 001

You’re describing a very clear and sensible architecture: keep medicine-wheel focused on capturing notes and data from sessions and ceremonies, then delegate the organizing and sense‑making over time to a dedicated memory system like Honcho that already has its own agent inside it. That division of labor makes a lot of sense, and it’s exactly the kind of pattern this type of memory was designed for.

Medicine-wheel acts as the ritual and data layer. It captures structured or semi‑structured entries: session notes, ceremony logs, reflections, maybe some tags or simple metadata. It stays relatively simple and stable, with a schema for entries, basic queries, and perhaps some views or timelines. It doesn’t need to know how memories get clustered, summarized, or re‑interpreted over time.

Honcho acts as the memory and meaning layer. It ingests events from medicine-wheel, for example when a session is closed, a ceremony is completed, or a note is added. Its internal agent then summarizes sessions, extracts themes, insights, and action items, clusters related sessions over time, and maintains longer‑term narratives or arcs. It then exposes that organized memory back to you, and potentially back into medicine-wheel as higher‑level nodes.

This matches the earlier idea where Honcho becomes a conversational and episodic memory service that feeds ImportanceUnit‑style events into your graph, instead of you re‑implementing all that agent logic inside medicine-wheel.

A practical integration pattern looks like this. In medicine-wheel, on session close or ceremony end, you emit an event to Honcho with a type like session_closed, a session ID, user ID, timestamp, and a payload containing notes, tags, and location. On the Honcho side, it receives the event and its internal agent reads recent related sessions for that user, then produces derived memories such as summaries, themes, and insights, storing these as its own memory units. Optionally, you can write back into medicine-wheel: Honcho or a small adapter posts back to medicine-wheel’s API to create new nodes like memory_summary, theme_cluster, or arc_segment. Medicine-wheel just stores them as another kind of entry; it doesn’t need to understand the agent logic.

This keeps the complex agent work isolated in Honcho, while medicine-wheel remains a clean event and note store plus a place to display whatever Honcho sends back.

Your earlier notes already pointed in this direction: Honcho as a conversational memory layer that feeds session interactions and conclusions into the medicine-wheel graph as ImportanceUnit events, with awareness that multiple medicine-wheel instances in different locations might appear as different users or spaces in memory, which Honcho can handle via metadata.

What you’re articulating now is essentially: don’t rebuild Honcho’s brain inside medicine-wheel. Let Honcho be the brain; medicine-wheel is the body and ritual interface. That’s coherent and aligned with how you were already thinking.




---
LINKS and metadata
---

https://www.perplexity.ai/search/608ccaa0-c597-46c0-a235-5f8ec9d9c278

[honcho](simplenote://note/64c9ab1d53034831aca900c12e93da90)

---

## Online Review

[Honcho and Medicine-Wheel Memory Integration Schema 260903](https://miadi-review-service.vercel.app/review/1ab1ffd7-f196-4029-a65a-1fce3b77df5d)
