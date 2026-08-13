import { requireMiadiAuth } from "@/lib/api-gate"
/**
 * POST /api/stc/steer — the single funnel.
 *
 * Content received by any means lands here and is steered to the agent in the
 * configured tmux session. Accepts either the camelCase SteerInput shape or the
 * snake_case mention shape that .github-hooks/stc already builds, so the webhook
 * can post its existing payload unchanged.
 *
 * GET /api/stc/steer — target liveness, config summary, recent dispatches.
 *
 * Ref: jgwill/Miadi#549
 */

import { NextResponse } from 'next/server';

import { trace } from '@/lib/tracer';
import { steer, steeringStatus, normalizeBot, type SteerInput } from '@/lib/stc/steering';
import { isWriterToken } from "@/lib/api-tokens"

/**
 * Writer gate. Enforced in EVERY environment — missing/invalid token answers
 * 401 whatever NODE_ENV says (jgwill/Miadi#607 finding 2; this used to follow
 * the webhook-route pattern of "enforced in production, open outside it", and
 * that openness was the finding). Accepts the same tokens as `lib/auth-utils.ts`.
 *
 * This is the sharpest edge in the STC surface: POST here types text into a live
 * tmux session and presses Enter, and several seats on this host run with
 * confirmation bypassed. The port is published through an ngrok tunnel, so an
 * ungated POST is remote code execution by way of an agent's keyboard.
 *
 * The gate runs before the body is read, and applies to dry runs too — the
 * checked property must not depend on attacker-supplied input.
 *
 * The live caller is `.github-hooks/stc`, which sends `MIADI_API_TOKEN_WRITER`.
 *
 * Ref: jgwill/Miadi#556
 */
function isAuthorizedWriter(request: Request): boolean {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : undefined;
  return Boolean(
    token && (isWriterToken(token)),
  );
}

function pick<T>(...values: (T | undefined | null)[]): T | undefined {
  for (const v of values) {
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}

/** Map either payload dialect onto SteerInput. */
function toSteerInput(body: Record<string, any>): SteerInput {
  return {
    bot: String(pick(body.bot, body.stcBotName, body.bot_name) ?? ''),
    repository: pick<string>(body.repository, body.repo_full_name, body.repository?.fullName),
    issueNumber: pick(body.issueNumber, body.issue_number),
    issueTitle: pick<string>(body.issueTitle, body.issue_title),
    issueUrl: pick<string>(body.issueUrl, body.issue_url),
    prNumber: pick(body.prNumber, body.pr_number),
    // THE SUBJECT — what surface carried this matter. Accepted in both dialects
    // like everything else here, so `.github-hooks/stc` can post its existing
    // snake_case payload with the new fields appended.
    subjectKind: pick<string>(body.subjectKind, body.subject_kind),
    subjectId: pick<string>(body.subjectId, body.subject_id),
    subjectRef: pick<string>(body.subjectRef, body.subject_ref),
    subjectTitle: pick<string>(body.subjectTitle, body.subject_title),
    subjectUrl: pick<string>(body.subjectUrl, body.subject_url),
    commentBody: pick<string>(body.commentBody, body.comment_body),
    author: pick<string>(body.author, body.comment_author, body.sender),
    eventType: pick<string>(body.eventType, body.event_type),
    action: pick<string>(body.action, body.webhook_action),
    context: pick<string>(body.context),
    mentionId: pick<string>(body.mentionId, body.mention_id, body.id),
    chartId: pick<string>(body.chartId, body.chart_id),
    class: pick<string>(body.class, body.workClass, body.work_class),
    seat: pick<string>(body.seat),
    dryRun: typeof body.dryRun === 'boolean' ? body.dryRun : undefined,
    source: pick<string>(body.source) ?? 'api',
  };
}

export async function POST(request: Request) {
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  if (!isAuthorizedWriter(request)) {
    // FAIL CLOSED IN EVERY ENVIRONMENT — jgwill/Miadi#607 finding 2. This
    // branch used to warn-and-serve when NODE_ENV != production; an ungated
    // POST here is remote code execution by way of an agent's keyboard, and
    // NODE_ENV describes a build, not a boundary. The ONLY exception is an
    // explicit local-dev bypass behind MIADI_STEER_DEV_BYPASS=1, which nothing
    // sets by default — the default is closed — and which production ignores
    // entirely.
    const devBypass =
      process.env.NODE_ENV !== 'production' && process.env.MIADI_STEER_DEV_BYPASS === '1';
    if (!devBypass) {
      trace('stc.steer.unauthorized', { source: 'http' });
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Writer token required to steer a session' },
        { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } },
      );
    }
    console.warn('[stc/steer] unauthenticated dispatch accepted — MIADI_STEER_DEV_BYPASS=1 (non-production only)');
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Bad Request', message: 'body must be valid JSON' },
      { status: 400 },
    );
  }

  const input = toSteerInput(body);

  if (!input.bot) {
    return NextResponse.json(
      { error: 'Bad Request', message: 'bot is required (stc, stcgoal, stcissue, stcmastery, or stckin)' },
      { status: 400 },
    );
  }
  if (!normalizeBot(input.bot)) {
    return NextResponse.json(
      { error: 'Bad Request', message: `unknown bot "${input.bot}" — expected stc, stcgoal, stcissue, stcmastery, or stckin` },
      { status: 400 },
    );
  }

  // `repository` is deliberately NOT required, and a missing one is deliberately
  // not a 400. Seat-to-seat steering — one seat handing work to another — has no
  // originating repository at all, and that is the caller this route most needs
  // to keep serving. `bot` is validated here because a steer with no valid bot
  // has no template and therefore nowhere to go; a steer with no repository has
  // somewhere to go and simply less to say when it gets there.
  //
  // The defect this replaced was never the missing field. It was that
  // buildVariables filled the hole with "unknown/unknown", concatenated that into
  // /workspace/repos/unknown/unknown, stat'd it, and handed the receiving agent
  // "(exists: false)" — a false statement about the filesystem, manufactured out
  // of an absence, which the agent then repeated as its own finding. Rejecting the
  // request would have hidden that bug behind a 400 while leaving the invention in
  // place for every other caller that does send a repository-shaped value.
  // See the ABSENT sentinel in lib/stc/steering.ts.

  try {
    const result = await steer(input);
    trace('stc.steer.dispatch', {
      dispatchId: result.dispatchId,
      bot: result.bot,
      repository: input.repository ?? null,
      source: result.source,
      dryRun: result.dryRun,
      dispatched: result.dispatched,
      session: result.target.session,
      alive: result.target.alive,
      triageKey: result.triageKey,
      chars: result.sentText?.length ?? 0,
      error: result.error ?? null,
    });

    // A refused dispatch is a real answer, not a server fault: 409 so a caller
    // can tell "we could not send" apart from "we crashed".
    const status = result.success ? 200 : 409;
    return NextResponse.json(result, { status });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    trace('stc.steer.error', { message, bot: input.bot });
    return NextResponse.json({ error: 'Steer Failed', message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const denied = requireMiadiAuth(request);
  if (denied) return denied;
  try {
    const status = await steeringStatus();
    return NextResponse.json({ success: true, ...status });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    trace('stc.steer.status.error', { message });
    return NextResponse.json({ error: 'Status Failed', message }, { status: 500 });
  }
}
