import { requireApiAccess } from "@/lib/api-access"
/**
 * GET /api/hooks/list
 * List installed GitHub webhook hooks
 */

import { NextResponse } from 'next/server';
import { GitHubWebhookHooks } from '@/lib/github-webhook-hooks';

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const hooks = await GitHubWebhookHooks.listHooks();
    const hooksDir = GitHubWebhookHooks.getHooksDirectory();

    return NextResponse.json({
      hooksDirectory: hooksDir,
      installedHooks: hooks,
      count: hooks.length,
      description: 'Hooks are executed when matching GitHub webhook events are received',
    });
  } catch (error) {
    console.error('Error listing hooks:', error);
    return NextResponse.json(
      { error: 'Failed to list hooks' },
      { status: 500 }
    );
  }
}
