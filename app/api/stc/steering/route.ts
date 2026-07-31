import { requireMiadiAuth } from "@/lib/api-gate"
/**
 * GET  /api/stc/steering — the editable prompt set plus target status.
 * PUT  /api/stc/steering — replace the config (validated, backed up, atomic).
 * POST /api/stc/steering — { action: 'preview' } renders a prompt without sending.
 *
 * Ref: jgwill/Miadi#549
 */

import { NextResponse } from 'next/server';

import { trace } from '@/lib/tracer';
import {
  composePrompt,
  loadSteeringConfig,
  normalizeBot,
  prepareForTmux,
  saveSteeringConfig,
  steeringStatus,
  validateSteeringConfig,
  STEER_VARIABLES,
  type SteeringConfig,
} from '@/lib/stc/steering';

/**
 * Writer gate — same shape as `app/api/stc/store-mention` and `app/api/stc/steer`:
 * enforced in production, open outside it so local development keeps working.
 *
 * Applied to PUT only. PUT replaces the prompt templates that are later typed
 * into a live tmux session, so an anonymous write here is a slower path to the
 * same injection that POST /api/stc/steer offers directly. GET and the
 * preview-only POST render without dispatching or persisting, and expose
 * nothing GET does not already return.
 *
 * Ref: jgwill/Miadi#556
 */
function isAuthorizedWriter(request: Request): boolean {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : undefined;
  return Boolean(
    token && (token === process.env.ITERAX_TOKEN_WRITER || token === process.env.THREEWAY_TOKEN),
  );
}

export async function GET(request: Request) {
  const denied = requireMiadiAuth(request);
  if (denied) return denied;
  try {
    const config = loadSteeringConfig();
    const status = await steeringStatus();
    return NextResponse.json({
      success: true,
      config,
      status,
      variables: [...STEER_VARIABLES],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    trace('stc.steering.get.error', { message });
    return NextResponse.json({ error: 'Load Failed', message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  if (!isAuthorizedWriter(request)) {
    if (process.env.NODE_ENV === 'production') {
      trace('stc.steering.unauthorized', { method: 'PUT' });
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Writer token required to replace the steering config' },
        { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } },
      );
    }
    console.warn('[stc/steering] unauthenticated config write accepted (NODE_ENV != production)');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Bad Request', message: 'body must be valid JSON' },
      { status: 400 },
    );
  }

  const candidate = (body as { config?: unknown })?.config ?? body;
  const problems = validateSteeringConfig(candidate);
  if (problems.length) {
    return NextResponse.json(
      { error: 'Invalid Config', message: problems.join('; '), problems },
      { status: 400 },
    );
  }

  try {
    const { backup } = saveSteeringConfig(candidate as SteeringConfig);
    trace('stc.steering.saved', { backup });
    return NextResponse.json({
      success: true,
      message: 'Steering config saved',
      backup,
      config: loadSteeringConfig(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    trace('stc.steering.put.error', { message });
    return NextResponse.json({ error: 'Save Failed', message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Bad Request', message: 'body must be valid JSON' },
      { status: 400 },
    );
  }

  if (body.action !== 'preview') {
    return NextResponse.json(
      { error: 'Bad Request', message: 'action must be "preview" — use POST /api/stc/steer to dispatch' },
      { status: 400 },
    );
  }

  const bot = normalizeBot(String(body.bot ?? ''));
  if (!bot) {
    return NextResponse.json(
      { error: 'Bad Request', message: `unknown bot "${body.bot}" — expected stc, stcgoal, stcissue, stcmastery, or stckin` },
      { status: 400 },
    );
  }

  try {
    // Preview against the posted draft when one is supplied, so the console can
    // render an unsaved edit; otherwise against what is on disk.
    let config = loadSteeringConfig();
    if (body.config) {
      const problems = validateSteeringConfig(body.config);
      if (problems.length) {
        return NextResponse.json(
          { error: 'Invalid Config', message: problems.join('; '), problems },
          { status: 400 },
        );
      }
      config = body.config as SteeringConfig;
    }

    const { rendered, unresolved, vars } = composePrompt(config, bot, {
      bot,
      repository: body.repository || 'jgwill/dummass',
      issueNumber: body.issueNumber ?? 29,
      issueTitle: body.issueTitle || 'dummy',
      commentBody: body.commentBody || `@${bot} sample text for preview`,
      author: body.author || 'jgwill',
      eventType: body.eventType || 'issue_comment',
      action: body.action_ || 'created',
      source: 'preview',
    });
    const { sendText, warnings } = prepareForTmux(rendered, config.target);

    return NextResponse.json({
      success: true,
      bot,
      rendered,
      sendText,
      chars: sendText.length,
      maxChars: config.target.maxChars,
      triageKey: vars.triageKey,
      workspacePath: vars.workspacePath,
      workspaceExists: vars.workspaceExists,
      // The composed, honest sentence — including the case where nothing was
      // resolved and therefore nothing was checked. The UI must render this
      // rather than inferring "missing" from workspaceExists !== 'true'.
      workspaceClause: vars.workspaceClause,
      unresolved,
      warnings,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    trace('stc.steering.preview.error', { message, bot });
    return NextResponse.json({ error: 'Preview Failed', message }, { status: 500 });
  }
}
