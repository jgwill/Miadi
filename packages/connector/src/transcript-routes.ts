/**
 * The page and the JSON a review's transcript is followed on, without an embedded card (jgwill/Miadi#995).
 *
 * `GET /transcripts/<review id>` is a link that outlasts the conversation that made it. It reads like
 * `/records/<id>`: a person signs in with their Miadi person token (a form on the page, or a Bearer header
 * for a script) and needs Miadi's read tier. It shows what review_transcript_status shows: the state, the
 * plain summary, the job's stages, the digest and readback, the failure with who can remedy it, and the
 * retry schedule. It only reads. Acquiring a transcript is ensure_review_transcript.
 */
import express, { type Express, type Request, type Response } from "express";
import { escapeHtml } from "@miadi/node-service-kit/format";

import { page, transcriptJobIo, type ApprovalDeps } from "./approve.js";
import { MiadiUnavailable, type MiadiPerson } from "./people.js";
import { reviewIdOf } from "./reviews.js";
import { transcriptStatus, type TranscriptStatus } from "./transcript-job.js";

const row = (k: string, v: string | number | undefined | null) => (v === undefined || v === null || v === "" ? "" : `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(String(v))}</dd>`);
const link = (href: string | undefined, text: string) => (href ? `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>` : "");

export function statusHtml(s: TranscriptStatus): string {
  const r = s.job?.receipt;
  const stages = (r?.stages ?? [])
    .map((x) => `<tr><td>${escapeHtml(x.at.slice(11, 19))}</td><td>${escapeHtml(x.stage)}</td><td>${escapeHtml(x.status)}</td><td>${escapeHtml(x.detail ?? "")}</td></tr>`)
    .join("");
  return page(
    `Transcript: ${s.state}`,
    `<h1>Transcript: ${escapeHtml(s.state)}</h1>
<p>${escapeHtml(s.summary)}</p>
<dl>
${row("Review", s.review_id)}${row("Video", s.video_id)}
${row("Method", r?.method)}${row("Source", r?.source)}${row("Language", r?.language)}${row("Why this track", r?.basis)}
${row("Words", r?.words)}${row("Characters", r?.chars)}${row("Covers", r?.covers)}${row("sha256", r?.sha256)}
${row("Readback", r?.readback ? `${r.readback.ok ? "matches" : "differs"}: ${r.readback.chars} characters, sha256 ${r.readback.sha256}, checked ${r.readback.checked_at}` : undefined)}
${row("Read back now", s.verified_now ? `${s.verified_now.ok ? "matches" : "differs"}: sha256 ${s.verified_now.sha256}` : undefined)}
${row("Attempts", r?.attempts)}${row("Last attempt", r?.last_attempt_at)}${row("Next attempt", r?.next_attempt_at)}${row("Gives up", r?.give_up_at)}
${row("Review service", s.service.reachable ? (s.service.has_transcript ? "holds a transcript" : "holds no transcript") : s.service.error)}
${r?.failure ? row("Failure", r.failure.message) + row("Remedy", `${r.failure.remedy} (${r.failure.owner})`) + row("Retry", r.failure.retry) : ""}
</dl>
${stages ? `<h2>Stages</h2><table><thead><tr><th>At (UTC)</th><th>Stage</th><th>Status</th><th>Detail</th></tr></thead><tbody>${stages}</tbody></table>` : ""}
<p>${link(s.links.review, "The review")} · ${link(s.links.job, "The job record")} · <span class="muted">transcript API (token): ${escapeHtml(s.links.transcript_api)}</span></p>
<p class="muted">No decision is needed for this job. It runs under the authority that already covers processing a review.</p>`,
  );
}

const signIn = (id: string, error?: string) =>
  page(
    "Transcript status",
    `<h1>Transcript status</h1><p>${escapeHtml(id)}</p>
${error ? `<p class="err" role="alert">${escapeHtml(error)}</p>` : ""}
<form method="post"><label for="t">Your Miadi person token</label><input id="t" name="person_token" type="password" autocomplete="off" required>
<div class="row"><button class="primary" type="submit">Read</button></div></form>`,
  );

export function registerTranscriptRoutes(app: Express, deps: ApprovalDeps, publicUrl: string): void {
  const form = express.urlencoded({ extended: false, limit: "16kb" });
  const links = (id: string) => (job?: string) => ({
    status: `${publicUrl}/transcripts/${id}`,
    review: `${deps.config.reviewUrl}/review/${id}`,
    transcript_api: `${deps.config.reviewUrl}/api/reviews/${id}/transcript`,
    ...(job ? { job: `${publicUrl}/records/${encodeURIComponent(job)}` } : {}),
    decision: null as null,
  });

  /** The status as this person may read it, or the page that says why not. */
  async function read(req: Request, res: Response, token: string, wantsJson: boolean): Promise<void> {
    const id = reviewIdOf(String(req.params.id));
    if (!id) return void res.status(404).type("html").send(page("Not found", "<h1>No review with that id</h1>"));
    let person: MiadiPerson | null;
    try {
      person = await deps.identify(token);
    } catch (error) {
      if (!(error instanceof MiadiUnavailable)) throw error;
      return void (wantsJson ? res.status(503).json({ error: "unavailable", message: "Miadi could not be reached." }) : res.status(503).type("html").send(signIn(id, "Miadi could not be reached. Try again in a minute.")));
    }
    if (!person) return void (wantsJson ? res.status(401).json({ error: "unauthenticated" }) : res.status(401).type("html").send(signIn(id, "Miadi did not recognise that person token.")));
    if (person.api_tier !== "read" && person.api_tier !== "write") {
      const message = `Reading a transcript's status needs Miadi's read tier; ${person.name} has ${person.api_tier ?? "no API tier"}.`;
      return void (wantsJson ? res.status(403).json({ error: "forbidden", message }) : res.status(403).type("html").send(signIn(id, message)));
    }
    const verify = req.query.verify === "1" || req.query.verify === "true";
    const status = await transcriptStatus(transcriptJobIo(deps), { review_id: id, ...(verify ? { verify } : {}) }, links(id));
    if (wantsJson) return void res.json(status);
    res.type("html").send(statusHtml(status));
  }

  app.get("/transcripts/:id", async (req: Request, res: Response) => {
    const bearer = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization ?? ""))?.[1]?.trim();
    const wantsJson = req.query.format === "json" || String(req.headers.accept ?? "").includes("application/json");
    if (!bearer) {
      const id = reviewIdOf(String(req.params.id));
      if (!id) return void res.status(404).type("html").send(page("Not found", "<h1>No review with that id</h1>"));
      return void (wantsJson ? res.status(401).json({ error: "unauthenticated", message: "Send the Miadi person token as a Bearer header, or open this link in a browser." }) : res.type("html").send(signIn(id)));
    }
    await read(req, res, bearer, wantsJson).catch((error) => res.status(500).type("html").send(page("Error", `<h1>The status could not be read</h1><p>${escapeHtml(error instanceof Error ? error.message : String(error))}</p>`)));
  });

  app.post("/transcripts/:id", form, async (req: Request, res: Response) => {
    await read(req, res, String((req.body ?? {}).person_token ?? "").trim(), false).catch((error) => res.status(500).type("html").send(page("Error", `<h1>The status could not be read</h1><p>${escapeHtml(error instanceof Error ? error.message : String(error))}</p>`)));
  });
}
