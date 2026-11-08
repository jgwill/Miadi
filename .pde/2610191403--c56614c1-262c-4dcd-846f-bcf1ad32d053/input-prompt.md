# Input: review-261019 — Tide Cockpit UI spec from screenwalk review miadi-review:a425d070-fc40-43a1-8a26-024a290e8c95 (v2)

Guillaume, 2026-10-19, session `review-261019-a425d070-fc40-43a1-8a26-024a290e8c95`, applicable to jgwill/Miadi.

<draft>
Specification for UI changes:

1. Top bar optimisation (yellow/blue areas):
   - Current state: buttons for copy pane, copy session, attach, switch, select pane, dialogue, refresh, close, pane numbers, unknown element (possibly team indicator).
   - Action: consume team definitions from orchestration kit in factory; if unavailable, package and publish for consumption; enable session classification by team; maintain audits/logs; aim for adequate nomenclature.
   - Expectations: integrate team data; add full-screen toggle; simplify refresh icon; reduce space via button consolidation; ensure reusability.

2. Agent panel (green/red areas – Mia's companion):
   - Current state: full-width bar with "archive existing session", "Open Mia for episode".
   - Action: collapse by default; show agent glyphs (e.g., Mia's brain) on top; use .agents folder in home; upgrade factory data folder (personas, capabilities, glyphs); create reusable components; support multiple agents.
   - Expectations: save space; enable session opening via glyphs; integrate across factory.

3. Chat/bottom component:
   - Current state: send key to terminal (remove); text box; send button; send Enter after content; annotate last reply; status info; fetch again.
   - Action: remove send key; make text box expand; fix chat at bottom in full screen; move send button left; replace send Enter after content with send Enter (conditional on factory permission); place fetch again and annotate below send Enter; integrate annotate nicely; add side thread for marks (Slack-like); add thumbs up/down on annotation parts; enable collapse via icon (not hamburger) to enlarge chat.
   - Expectations: mimic chat window; ensure full-screen annotation experience; foster reusability; allow annotation from beyond cockpit; support multi-user marks and reactions.
</draft>

The draft was produced by sending the screenwalk transcript to an LLM with this prompt:
"This is a transcript it's a team of agent responsible for actually working on the user experience and the user interface I need all of the key points of the actual action stuff that they need to take on the systems which will be a statement of probably where we are what we wanna do and what are we expecting for each of the changes so basically it's pretty much like we are drafting a specifications for some changes on the year interface on the platform that we are actually creating"

Guillaume's message (verbatim, dictated):

What I would do with you is actually going through things. There's one part where I recorded myself doing the screen walk and actually describing what I want to change inside of the infrastructure, not inside of the infrastructure, inside of the application to have a better experience. And there's the second aspect where I took the actual transcript of the screen walk review and I actually sent it with a prompt for creating the specification draft that I just gave you.

So what I know, it could help. It might be completed. I don't even remember. But there are parts of this work which is going to help orchestrate and go through the workflow and revise it and make it work. And it's also, you know, there's a clear relationship with this type of review, you know, that is really like, I'm capturing my screen. I go through the user interface that we currently have, and I'm describing all of the changes that I will want to have. And there's the interesting aspect to say, okay, I'm passing this type of review, because basically we haven't really, I don't know if it's a type where we call that, but it's a categorization of, basically it defines, I know exactly where I'm going with this, it defines in which actual workflow that review is going to be passed through. And there are other ones that are actually obvious and others that needs more work. Therefore, this one is pretty obvious. There's really a need inside of the infrastructure for major enhancement and upgrade and maintenance and work with the adequate teams of agents to actually orchestrate and make this happen, which basically is something that I'm dropping you this on, so that you could advance and come back with actual result of implementation and everything that you did and that you envision that we will reach in terms of results. I'm expecting that you are going to apply these work to achieve what it would imply for this type of review, as well as in the future, we might want to have recommendations for both the review services to be upgraded or processed according to the type of review. You know, basically when we do some editing of the review, there's one part that says that it's ready for the deep diver, but there might be a little bit more control for who has the power to actually do some editing inside of the review. So it would call some workflow endpoints inside of the factory to actually trigger some work with the adequate agent that exists, or if it doesn't exist, it would be created. So do we need an endpoint to actually trigger some processing from or directions from the review services for some categorized workflow that are obvious, such as this one? I think we do. Therefore, I think you'll be able to act accordingly. And creating a prototype workflow endpoint to receive webhooks from the review services, as well as creating the prompt that we would send to the review services Vercel agent, would be also something acceptable in this complex mission that I'm giving you. But I'm pretty confident that you will make it happen until what we desire is achieved.

Source review: https://miadi-review-service.vercel.app/review/a425d070-fc40-43a1-8a26-024a290e8c95 (video https://youtu.be/8C08qABRkhQ, "MiadiRun-2610160920-tide-package-UI-Enhancements-Review-Revision").
