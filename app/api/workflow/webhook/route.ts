import { githubWebhookSignedWith } from "@/lib/github-signature";
// This is the ONE endpoint GitHub calls for ALL events
// It's like the central nervous system of your GitHub integration

import { Redis } from "@upstash/redis"
import { GitHubWebhookETL } from "@/lib/github-webhook-etl"
import { GitHubWebhookHooks } from "@/lib/github-webhook-hooks"
import { STCBotDetector, claimCommitDelivery } from "@/lib/stc-bot-detector"
import { scanThread, watchThread } from "@/lib/github-reactions-store"
import { recordGitHubFact } from "@/lib/github-facts"
import { trace } from "@/lib/tracer"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// Validate GitHub webhook signature - this is the handshake that proves
// the message truly came from GitHub and not an impostor

// POST endpoint to handle GitHub webhooks - the single entry point for all GitHub events
export async function POST(request: Request) {
  try {
    trace("webhook.received", { event: request.headers.get("x-github-event"), delivery: request.headers.get("x-github-delivery"), method: request.method })
    // First, verify this is truly from GitHub
    const signedWith = await githubWebhookSignedWith(request)
    if (!signedWith) {
      // Who called without our signature: the address and the client, never the body.
      trace("webhook.refused", {
        event: request.headers.get("x-github-event"),
        delivery: request.headers.get("x-github-delivery"),
        from: request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for"),
        client: request.headers.get("user-agent")?.slice(0, 120) ?? null,
        signature: request.headers.has("x-hub-signature-256") ? "wrong" : "none",
      })
      return new Response(
        JSON.stringify({
          error: "Unauthorized",
          message: "Invalid GitHub webhook signature",
        }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    trace("webhook.signed", { delivery: request.headers.get("x-github-delivery"), secret: signedWith, hook: request.headers.get("x-github-hook-id") })

    // Parse the request body - handle both JSON and form-urlencoded formats
    let body: any
    const contentType = request.headers.get("content-type") || ""

    if (contentType.includes("application/x-www-form-urlencoded")) {
      // Parse form-urlencoded data and extract the payload field
      const text = await request.text()
      const params = new URLSearchParams(text)
      const payloadStr = params.get("payload")
      if (!payloadStr) {
        throw new Error("No payload field found in form data")
      }
      body = JSON.parse(payloadStr)
    } else {
      // Parse as JSON (default GitHub webhook format)
      body = await request.json()
    }

    // Payloads can contain private repository/community data; log metadata only.

    trace("webhook.body.parsed", { eventType: request.headers.get("x-github-event"), size: JSON.stringify(body).length })

    // Get the GitHub event type from the headers
    const eventType = request.headers.get("x-github-event")

    // A pull request is kept as a fact and handed to the companions' seats that asked (jgwill/Miadi#1461).
    // Before Redis, so that a fact is kept when Redis does not answer. It never throws.
    const fact = await recordGitHubFact(request.headers, body)
    if (fact.state !== "none") trace("webhook.fact", fact)

    // Define hookEnv at an appropriate scope
    // Each hook script records the delivery that started it (.github-hooks/lib/run-record.sh).
    let hookEnv: { [key: string]: string } = { WEBHOOK_DELIVERY: request.headers.get("x-github-delivery") ?? "" };

    // --- START: Installation Registry Logic ---

    if (eventType === 'installation') {
      const action = body.action; // created, deleted, suspend, unsuspend, new_permissions_accepted
      const installation = body.installation;
      const installationId = installation?.id;
      const accountLogin = installation?.account?.login || 'unknown';
      const accountType = installation?.account?.type || 'unknown';
      const sender = body.sender?.login || 'unknown';
      const ts = new Date().toISOString();

      console.log(`Processing installation event: ${action} for ${accountLogin} (${installationId})`);

      const pipeline = redis.pipeline();

      if (action === 'created') {
        pipeline.hset(`installations:registry:${installationId}`, {
          account_login: accountLogin,
          account_type: accountType,
          status: 'active',
          installed_at: ts,
          installed_by: sender,
          updated_at: ts,
        });
        pipeline.sadd('installations:active', String(installationId));

        // Index repos granted access
        const repos = body.repositories || [];
        for (const repo of repos) {
          pipeline.sadd(`installations:repos:${installationId}`, repo.full_name);
          pipeline.set(`installations:by_repo:${repo.full_name}`, String(installationId));
        }
      }

      if (action === 'deleted') {
        pipeline.hset(`installations:registry:${installationId}`, {
          status: 'deleted',
          updated_at: ts,
          deleted_at: ts,
        });
        pipeline.srem('installations:active', String(installationId));
      }

      if (action === 'suspend') {
        pipeline.hset(`installations:registry:${installationId}`, {
          status: 'suspended',
          updated_at: ts,
        });
        pipeline.srem('installations:active', String(installationId));
      }

      if (action === 'unsuspend') {
        pipeline.hset(`installations:registry:${installationId}`, {
          status: 'active',
          updated_at: ts,
        });
        pipeline.sadd('installations:active', String(installationId));
      }

      if (action === 'new_permissions_accepted') {
        pipeline.hset(`installations:registry:${installationId}`, {
          updated_at: ts,
        });
      }

      // Event log (capped at 500 entries)
      pipeline.lpush('installations:events', JSON.stringify({
        action, installation_id: installationId, account: accountLogin,
        account_type: accountType, timestamp: ts, sender,
      }));
      pipeline.ltrim('installations:events', 0, 499);

      await pipeline.exec();

      hookEnv = {
        ...hookEnv,
        WEBHOOK_INSTALLATION_ID: String(installationId),
        WEBHOOK_ACCOUNT_LOGIN: accountLogin,
        WEBHOOK_ACCOUNT_TYPE: accountType,
        WEBHOOK_SENDER: sender,
      };
    }

    // --- START: Installation Repositories Logic ---

    if (eventType === 'installation_repositories') {
      const action = body.action; // added, removed
      const installationId = body.installation?.id;
      const pipeline = redis.pipeline();

      if (action === 'added' && body.repositories_added) {
        for (const repo of body.repositories_added) {
          pipeline.sadd(`installations:repos:${installationId}`, repo.full_name);
          pipeline.set(`installations:by_repo:${repo.full_name}`, String(installationId));
        }
      }

      if (action === 'removed' && body.repositories_removed) {
        for (const repo of body.repositories_removed) {
          pipeline.srem(`installations:repos:${installationId}`, repo.full_name);
          pipeline.del(`installations:by_repo:${repo.full_name}`);
        }
      }

      pipeline.hset(`installations:registry:${installationId}`, {
        updated_at: new Date().toISOString(),
      });

      await pipeline.exec();
    }

    // --- END: Installation Registry Logic ---

    // --- START: New Label Inventory Logic ---

    if (eventType === 'label') {
      const action = body.action; // created, edited, deleted
      const label = body.label;
      const repository = body.repository.full_name;
      const [owner, repo] = repository.split('/');
      const sender = body.sender?.login || 'unknown';
      const timestamp = new Date().toISOString();

      console.log(`Processing label event: ${action} for ${owner}/${repo} - ${label.name}`);
      // Prepare label definition
      const labelDef = {
        name: label.name,
        description: label.description || null,
        color: label.color,
        created_at: action === 'created' ? timestamp : undefined,
        created_by: action === 'created' ? sender : undefined,
        updated_at: action === 'edited' ? timestamp : undefined,
        status: action === 'deleted' ? 'deleted' : 'active',
      };

      // Redis operations (atomic)
      const pipeline = redis.pipeline();

      if (action === 'created') {
        const labelDefString = JSON.stringify(labelDef);
        pipeline.hset(`labels:registry:${owner}:${repo}`, label.name, labelDefString);
        pipeline.sadd(`labels:index:${label.name}`, repository);
      }

      if (action === 'edited') {
        const previousName = body.changes?.name?.from;
        if (previousName) {
          // Handle rename
          pipeline.hdel(`labels:registry:${owner}:${repo}`, previousName);
          pipeline.srem(`labels:index:${previousName}`, repository);
          pipeline.lpush(`labels:renames:${owner}:${repo}`, JSON.stringify({
            old_name: previousName,
            new_name: label.name,
            renamed_at: timestamp,
            renamed_by: sender
          }));
        }
        pipeline.hset(`labels:registry:${owner}:${repo}`, label.name, JSON.stringify(labelDef));
        pipeline.sadd(`labels:index:${label.name}`, repository);
      }

      if (action === 'deleted') {
        const existing = await redis.hget(`labels:registry:${owner}:${repo}`, label.name);
        if (existing) {
          const updated = { ...JSON.parse(existing), status: 'deleted', updated_at: timestamp };
          pipeline.hset(`labels:registry:${owner}:${repo}`, label.name, JSON.stringify(updated));
        }
        pipeline.srem(`labels:index:${label.name}`, repository);
      }

      await pipeline.exec();

      // Set environment for hook
      hookEnv = {
        ...hookEnv,
        WEBHOOK_LABEL_NAME: label.name,
        WEBHOOK_LABEL_DESCRIPTION: label.description || '',
        WEBHOOK_LABEL_COLOR: label.color,
        WEBHOOK_LABEL_PREVIOUS_NAME: body.changes?.name?.from || '',
        WEBHOOK_SENDER: sender,
      };
    }

    // Also handle issues.labeled and issues.unlabeled
    if (eventType === 'issues' && ['labeled', 'unlabeled'].includes(body.action)) {
      const label = body.label;
      const issue = body.issue;
      const repository = body.repository.full_name;
      const [owner, repo] = repository.split('/');
      const sender = body.sender?.login || 'unknown';
      const timestamp = new Date().toISOString();

      const applicationEvent = {
        label: label.name,
        issue_number: issue.number,
        issue_title: issue.title,
        action: body.action,
        applied_at: timestamp,
        applied_by: sender,
        repository
      };

      const pipeline = redis.pipeline();
      pipeline.lpush(`labels:applied:${owner}:${repo}`, JSON.stringify(applicationEvent));

      if (body.action === 'labeled') {
        pipeline.incr(`labels:usage:${owner}:${repo}:${label.name}`);
      } else {
        pipeline.decr(`labels:usage:${owner}:${repo}:${label.name}`);
      }

      await pipeline.exec();

      // Set environment for hook
      hookEnv = {
        ...hookEnv,
        WEBHOOK_LABEL_NAME: label.name,
        WEBHOOK_SENDER: sender,
      };
    }

    // --- END: New Label Inventory Logic ---

    // Store the webhook event in Redis - this creates a memory trace
    // that your agents can discover and process
    const timestamp = GitHubWebhookETL.createTimestamp()
    const eventId = `github:webhook:${timestamp}`
    
    // Get TTL from environment variable (default 1 week)
    const webhookTTL = parseInt(process.env.EH_WEBHOOK_GITHUB_TTL || '604800')
    
    // Store raw webhook data with TTL
    await redis.set(eventId, {
      type: eventType,
      payload: body,
      timestamp: new Date().toISOString(),
    }, { ex: webhookTTL })
    trace("webhook.raw.stored", { eventId, ttl: webhookTTL })

    // Transform webhook data using ETL parser
    trace("webhook.etl.start", { eventType })
    const agentFriendlyData = GitHubWebhookETL.transform(eventType || "unknown", body)
    const structuredKey = GitHubWebhookETL.createStructuredKey(agentFriendlyData)

    const storyTTL = parseInt(process.env.EH_STORY_TTL || "2592000") // 30 days default

    // PUSH EVENT FAN-OUT
    trace("webhook.etl.fanout_check", { eventType: agentFriendlyData.eventType })
    if (agentFriendlyData.eventType === "push" && agentFriendlyData.push?.commits) {
      const { commits, ...pushMeta } = agentFriendlyData.push

      // Store summary without heavy commits array
      await redis.set(
        structuredKey,
        JSON.stringify({
          originalEventId: eventId,
          agentData: { ...agentFriendlyData, push: { ...pushMeta, totalCommits: commits.length } },
          processedAt: timestamp,
          workflow: "webhook-etl",
        }),
        { ex: storyTTL },
      )

      // Store each commit in its own sub-key
      await Promise.all(
        commits.map((commit: any, idx: number) => {
          const commitKey = `${structuredKey}:commit.${idx}`
          return redis.set(
            commitKey,
            JSON.stringify({
              originalEventId: eventId,
              agentData: {
                ...agentFriendlyData,
                push: { ...pushMeta, commit },
              },
              processedAt: timestamp,
              workflow: "webhook-etl",
            }),
            { ex: storyTTL },
          )
        }),
      )
    } else if (agentFriendlyData.eventType === "issue_comment" && agentFriendlyData.comment) {
      const { comment, ...summaryData } = agentFriendlyData

      // Store lightweight summary (without full comment body)
      await redis.set(
        structuredKey,
        JSON.stringify({
          originalEventId: eventId,
          agentData: summaryData,
          processedAt: timestamp,
          workflow: "webhook-etl",
        }),
        { ex: storyTTL },
      )

      // Store full comment under sub-key (single)
      const commentKey = `${structuredKey}:comment`
      await redis.set(
        commentKey,
        JSON.stringify({
          originalEventId: eventId,
          agentData: { ...summaryData, comment },
          processedAt: timestamp,
          workflow: "webhook-etl",
        }),
        { ex: storyTTL },
      )
    } else {
      // Default behaviour – store whole agent-friendly payload
      await redis.set(
        structuredKey,
        JSON.stringify({
          originalEventId: eventId,
          agentData: agentFriendlyData,
          processedAt: timestamp,
          workflow: "webhook-etl",
        }),
        { ex: storyTTL },
      )
    }

    // Now we can notify any agents that care about this event type
    // This is where your agent notification system would hook in

    // For example, you might have a Redis pub/sub channel for each event type
    // await redis.publish(`github:events:${eventType}`, JSON.stringify({
    //   eventId,
    //   type: eventType,
    //   payload: body
    // }))

    // Or you might store it in a queue for agents to process
    await redis.lpush("github:events:queue", eventId)
    trace("webhook.queue.pushed", { eventId })

    // Note: Workflow engine integration removed to prevent duplicate keys
    // The new ETL parser above now handles all event processing and creates
    // clean agent-friendly data in the structured key format

    // --- START: STC Bot Detection and Routing ---
    const stcMentions = STCBotDetector.detectMentions(eventType || "unknown", body);
    if (stcMentions.length > 0) {
      trace("stc.bots.detected", { mentions: stcMentions });
      
      // Execute STC bot handlers for each detected mention
      stcMentions.forEach(mention => {
        // A commit-borne mention is claimed before it is dispatched. GitHub
        // retries deliveries and a human can re-send one from the repository
        // settings page days later; the debounce downstream is a 120-second
        // window, which is not an answer to "have we already handed this exact
        // commit to this seat". The claim is atomic, so a redelivery — however
        // much later — stops here instead of waking the seat twice.
        if (mention.context === 'commit' && mention.subject) {
          const repoFullName = body.repository?.full_name || agentFriendlyData.repository.fullName;
          if (!claimCommitDelivery(repoFullName, mention.subject.ref, mention.bot)) {
            trace("stc.bot.commit.already_delivered", {
              bot: mention.bot,
              repository: repoFullName,
              ref: mention.subject.ref,
            });
            return;
          }
        }

        const stcEnv = {
          ...hookEnv,
          ...STCBotDetector.getHookEnv(mention, body),
        };

        // Execute specific STC bot handler
        GitHubWebhookHooks.executeHooks(
          mention.bot, // Use bot name as event type (e.g., "stcgoal")
          eventId,
          structuredKey,
          agentFriendlyData,
          stcEnv
        ).catch(error => {
          trace("stc.bot.handler.error", { bot: mention.bot, error: String(error) });
        });
      });
    }
    // --- END: STC Bot Detection and Routing ---

    // --- START: Reaction capture ---
    // GitHub sends no event for a reaction (jgwill/Miadi#688). Every issue or
    // comment event marks its thread as active, which puts it on the poll list,
    // and reads its reactions now. New ones run .github-hooks/reaction.
    const reactionIssue = body.issue?.number
    const reactionRepo = body.repository?.full_name
    if ((eventType === "issues" || eventType === "issue_comment") && reactionIssue && reactionRepo
      && !(eventType === "issues" && body.action === "deleted")) {
      const [owner, repo] = String(reactionRepo).split("/")
      const thread = { owner, repo, issue: Number(reactionIssue) }
      watchThread(thread)
        .then(() => scanThread(thread))
        .catch(error => trace("reactions.scan.error", { repository: reactionRepo, issue: reactionIssue, error: String(error) }))
    }
    // --- END: Reaction capture ---

    // Execute local hooks (non-blocking)
    GitHubWebhookHooks.executeHooks(
      eventType || "unknown",
      eventId,
      structuredKey,
      agentFriendlyData,
      hookEnv // Pass the hookEnv object here
    ).then(hookResults => {
      trace("webhook.hooks.executed", {
        eventType,
        hooksRun: hookResults.length,
        successful: hookResults.filter(r => r.success).length,
        failed: hookResults.filter(r => !r.success).length,
      })
    }).catch(error => {
      trace("webhook.hooks.error", { error: String(error) })
    })

    // Return success response
    const resBody = {
      message: "GitHub webhook received and stored",
      eventType,
      eventId,
      structuredKey,
      agentDataCreated: true,
      ...(fact.state !== "none" ? { fact } : {}),
      timestamp: new Date().toISOString(),
    }
    trace("webhook.response", resBody)
    return new Response(
      JSON.stringify(resBody),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error processing GitHub webhook:", error)
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while processing the GitHub webhook",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
