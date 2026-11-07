---
name: miadi-review-internal-usage
description: >
  Step 3 of 3 in the Miadi review process. Exists because the purpose of reviewing a
  video is to learn what it could change in how Miadi is built, and for whom. Takes a
  review already published by miadi-review (step 1) and grounded by
  miadi-review-academic-fields (step 2). Adds Related Review (at most 55 words),
  Internal Usage proposals tied to named teams and real packages, Definitions where
  a term means something different in Miadi, and Inquiries a person can submit to the
  factory, before Sources. Use when asked how a video
  could enhance our systems, which review relates to which, where an idea could apply
  internally, or what a term means for us. Not for creating or fact-checking reviews
  (steps 1 and 2).
argument-hint: "<review ID or public review URL>"
user-invokable: true
disable-model-invocation: false
metadata:
  author: Miadi
  version: "0.2.0"
  issue: jgwill/Miadi#692
  companion: miadi-review-academic-fields
---

# Miadi Review — Internal Usage

The purpose is to find out what a reviewed video could change in how Miadi is built, and for whom. The output is three sections at the end of the review, just before `## Sources`. Use `miadi-review` for reading and importing, and `miadi-review-academic-fields` for everything above them.

Worked example: `b02ec47d` v5 and `80f50d5b` v4, 2026-09-28. They are two videos about the same tool, and each links to the other.

## Where this skill fits

| Step | Skill | Does | Adds to the review |
|---|---|---|---|
| 1 | `miadi-review` | create, import, read, version, delete; the client every step uses | the review itself |
| 2 | `miadi-review-academic-fields` | correct the generated text, ground it in research | Academic Fields, Sources |
| 3 | `miadi-review-internal-usage` | relate it to other reviews and to our teams and packages | Related Review, Internal Usage, Definitions |

Steps 2 and 3 exist because the point of a review is to learn what a video could change in how Miadi is built, and for whom, and the service's generated text is too weak on its own to support that. **You are in step 3.**

Start with `miadi-review status <id>`. When it shows the step 2 sections are missing, and its headings confirm they are, do step 2 first.

## 1. Related Review

**Finding candidates**
- Run `search` on the review's subject, tools, author and key terms.
- The service gives every keyword match the same score (0.5), so it cannot rank them. Rank them yourself, by comparing the reviews pair by pair: their core aspect, their aspects, their results.
- **The same tool or subject beats the same channel.** Two videos about the same tool, one inside an agent harness and one over data, relate more strongly than two videos from one author.

**Writing it**
```markdown
## Related Review

**[<Title>](https://miadi-review-service.vercel.app/review/<uuid>)** — <Channel>

<Why they relate: what each video does with the shared idea, and what they show together.>
```
- **At most 55 words**, counting the link line. Count them with a script.
- When the relation goes both ways, publish the mirror section on the other review as well.

## 2. Internal Usage

Every proposal must name a **real team** and a **real package or practice**. Check both before writing.

**Teams**
- Read `jgwill/miadi-orchestration-kit` → `teams/README.md`, **the issue its first commit cites**, and the team's own proposal pages.
- A README can generalize something the issue contradicts. On 2026-09-28 the README suggested every team makes packages, while issue #59 says the witness team builds nothing.

**Packages**
- Confirm the package exists and does what you claim. Check its `package.json` description and the source (for example, `@miadi/hooks-core` names `tool.before` and `context.pre_compact` in `src/events.ts`).
- If no team owns the package, say so.

**Look for what already decides**
- Before proposing a model or classifier, look for an existing record, lookup or rule that already decides the case. T1's restore relaunches only what a binding line names. That is a lookup, so a classifier adds nothing there except in the one case the record cannot cover.
- Proposing a model where a record already decides is the most common overreach.

**Writing it**
- Open with: *"A proposal, not something Miadi does today."*
- Write one bullet per team or package: `**<Team or package>.** <what the video's idea would do there, and its limit>`.
- Include at least one application to the review service itself when one exists. For example, pairwise comparison of reviews could propose Related Review links for a person to confirm.

## 3. Definitions

Add a definition wherever a term means one thing in the video and another in Miadi, or wherever the review could be read as claiming more than it does.

- **Team.** In the videos: agents handing one ticket down a pipeline. In Miadi: a standing team with a human lead and an agent lead, one desired outcome at one level. Building teams make packages and practices; the witness team builds nothing and hears their work for William first (`miadi-orchestration-kit#59`).
- **System 1.** A metaphor for fast judgement, not a claim of determinism.
- **Internal Usage.** It proposes; it does not report.

Reuse existing definitions word for word when they still hold. Change them only when the source they cite has changed.

## 4. Inquiries

Assume the summary, the aspects, the academic survey and the internal usage read better than the work really is. This section says where, and gives a person what they can submit to the factory. Worked examples: `4057c580` v4 and `538734f6` v4, 2026-11-07.

```markdown
## Inquiries

### Where this reads better than it is
<bullets, each naming a claim above and what it rests on>

### Questions to take further
#### RQ1. <one question>
- **Why here:** <what happened in this session that raises it>
- **Starts from:** <existing miadi-foundation: packets or an episode's packet>
- **Would support:** <owner/repo#n or a named practice>
- **Deep Research:** <a prompt a person can paste, ending "Cite primary sources.">
- **Would land as:** <a new foundation on miadi-chronicle://N, or an addition to a named one>

### How to submit one
<open_inquiry, Deep Research, save_research, request_inquiry_episode, then a seat shapes the foundation and chronicle_episode_foundation holds it>
```

- Each question comes from something that happened, never from the topic in general.
- Name the reviewer's own position when it reviews its own session.
- Check that every foundation, episode and issue you name exists. A question states no finding, and cites nothing it has not read.
- It goes after Internal Usage and Definitions, and before `## Sources`. Nothing in it has been submitted until a person submits it.

William, 2026-11-07: "we can start by assuming that the content of the summary, all of the aspect, the academic survey, and all of these things, it's going to claim and it's going to look like better than it really is", and "it would give the user what they could actually submit the factory, for example, to do a deep search and add deep research foundation as a foundation to the actual episode where the review is actually used to support future implementation".

## Before and after publishing

- **Grounding pass.** Re-read every sentence that names a team, package, issue or number, and point each one to where you read it. Remove anything you cannot point to.
- **When the human asks you not to please them,** list your own earlier errors first. For example: "fits exactly" was an overstatement; the definition left out the witness team.
- **Publishing.** Relations are one version. Use the publish discipline in `miadi-review-academic-fields`: dry run, one import, read-back.
- **Report.** Give the Related links both ways, each proposal with its team and package, and what could not be checked (for example, the chronicle wheel is reachable only over the tunnel on ilex).
