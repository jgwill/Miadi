# Mission standard and draft review for the Miadi connector

Guillaume, 2026-11-05 (dictated, in order):

"the Miadi Factory Chimera connector it's actually creating missions using probably the factory runner package or something. Most often and not start a session and the quality of the mission has been drafted rarely is adequate the first time and I'm wondering if we can have a layer of prompts or workflow that could actually either review the mission or supply some potential area of enhancement to the agent that created them using the connecter. We might want to look at the episode 564 for the decision engine."

"how can we reach the client, which obviously is an agent working with a human ... How can we reach that agent with either an evaluation on the fly that the agent receives, something that tells him that there's a revision of his mission that needs to be done already, or ... can we do it automatically as well before the session that starts on the machine will actually carry on the work?"

"If we send the mission text, how could it help evaluate different aspects and help it being either automatically revised by an agent that we run locally, or something that is returned to the agent that actually created the mission with clear aspect that needs revision, because it doesn't fit some standard or something that would make it happen."

After reading a design reply he marked each part agreed and wrote: "that's great, so I guess that the new version of the connecter will offer all of that".

Evidence, in miadi-chronicle://564 mission-draft-review-261105/README.md: 11 of 18 decided missions corrected by him; Jev on text separates only delivery_named; Jev flagged a dictated mechanism the reviewer missed; a blind reviewer returned revise on 10 of 10 and 27 findings (16 drafter, 11 person, 0 worker).

Design agreed: a versioned standard of aspects S1 where the result lands (Jev plus a required field), S2 who may release/deploy/start a session (reviewer), S3 running work on the same ground (code lists it, reviewer judges), S4 a dictated mechanism (Jev), S5 the person's words quoted for any rule credited to them (only the drafter can), S6 the episode and issue that hold the work (code). The person's standing preferences belong in the standard. The standard lives in the Langfuse prompt store so it changes without a connector release. A report lists aspects with span, why, ask and settled_by, with no overall verdict, and next_action. Findings return in the answer to request_authorized_run / propose_work / revise_pending_request and on the decision card. At most two automatic rounds. A freshness gate in code before delivery. Order: A1 standard, A2 connector checks and report (next connector version), A3 local reviewer on gaia for S2 and S3, A4 a local agent that revises from facts only, after about twenty rulings.
