/**
 * scripts/replay-commit-mention.ts
 *
 * Replays a real GitHub push through the mention router and shows what the seat
 * would receive — WITHOUT touching tmux, the chart store, or any live session.
 * `steer()` runs with dryRun, which renders the prompt and skips both the tmux
 * dispatch and the chart draft.
 *
 * The event replayed by default is the one that went unheard on 2026-08-11:
 * a push to jgwill/binscripts whose commit message began "@stcissue".
 *
 * Usage:
 *   node_modules/.bin/ts-node --compiler-options '{"module":"commonjs"}' \
 *     scripts/replay-commit-mention.ts [--issue]
 *
 *   --issue   replay an ISSUE-borne mention instead, to prove the issue path
 *             renders exactly as it did before commit routing existed.
 */

import { STCBotDetector } from '../lib/stc-bot-detector';
import { steer, type SteerInput } from '../lib/stc/steering';

const REPLAY_ISSUE = process.argv.includes('--issue');

/** The raw GitHub `push` webhook payload, as GitHub sends it. */
const pushPayload: any = {
  ref: 'refs/heads/main',
  forced: false,
  after: '2b3091e34e6828f3690fcce14b978f3211cf7c07',
  repository: { full_name: 'jgwill/binscripts', name: 'binscripts', owner: { name: 'jgwill' } },
  pusher: { name: 'miadisabelle' },
  head_commit: {
    id: '2b3091e34e6828f3690fcce14b978f3211cf7c07',
    message: '@stcissue jgwill/Miadi variables setup and documentations with issues, inquiries etc',
    author: { name: 'miadisabelle', username: 'miadisabelle' },
    url: 'https://github.com/jgwill/binscripts/commit/2b3091e34e6828f3690fcce14b978f3211cf7c07',
    added: ['docs/variables.md'],
    modified: ['_env.sh'],
    removed: [],
  },
  commits: [
    {
      id: '2b3091e34e6828f3690fcce14b978f3211cf7c07',
      message: '@stcissue jgwill/Miadi variables setup and documentations with issues, inquiries etc',
      author: { name: 'miadisabelle', username: 'miadisabelle' },
      url: 'https://github.com/jgwill/binscripts/commit/2b3091e34e6828f3690fcce14b978f3211cf7c07',
      added: ['docs/variables.md'],
      modified: ['_env.sh'],
      removed: [],
    },
  ],
};

/** A raw GitHub `issues` payload — the surface that already worked. */
const issuePayload: any = {
  action: 'opened',
  repository: { full_name: 'jgwill/Miadi', name: 'Miadi', owner: { name: 'jgwill' } },
  issue: {
    number: 562,
    title: 'A matter raised on the issue surface',
    body: 'Hello @stcissue please look at this',
    state: 'open',
    assignees: [],
    user: { login: 'jgwill' },
  },
};

async function main() {
  const eventType = REPLAY_ISSUE ? 'issues' : 'push';
  const payload = REPLAY_ISSUE ? issuePayload : pushPayload;

  console.log('='.repeat(78));
  console.log(`REPLAY: eventType=${eventType}  repo=${payload.repository.full_name}`);
  console.log('='.repeat(78));

  // ── 1. Does the mention become a seat at all?
  const mentions = STCBotDetector.detectMentions(eventType, payload);
  console.log('\n[1] detectMentions →');
  console.log(JSON.stringify(mentions, null, 2));

  if (!mentions.length) {
    console.log('\n*** NO MENTION DETECTED — the seat would never be told. ***');
    process.exit(1);
  }

  // ── 2. What reaches the shell hooks as environment.
  const env = STCBotDetector.getHookEnv(mentions[0], payload);
  console.log('\n[2] getHookEnv → (this is what .github-hooks/lib/stc-subject.sh reads)');
  console.log(JSON.stringify(env, null, 2));

  // ── 3. What the seat actually receives, rendered.
  const m = mentions[0];
  const input: SteerInput = {
    bot: m.bot,
    repository: payload.repository.full_name,
    context: m.context,
    eventType,
    action: payload.action ?? '',
    author: m.subject?.author ?? payload.issue?.user?.login,
    mentionId: 'stc_replay_0001_' + m.bot,
    source: 'webhook',
    dryRun: true, // renders only — no tmux, no chart draft
    ...(m.subject
      ? {
          subjectKind: m.subject.kind,
          subjectId: m.subject.id,
          subjectRef: m.subject.ref,
          subjectTitle: m.subject.title,
          subjectUrl: m.subject.url,
          commentBody: m.subject.body,
        }
      : {
          issueNumber: payload.issue.number,
          issueTitle: payload.issue.title,
          commentBody: '',
        }),
  };

  const result = await steer(input);
  console.log('\n[3] steer(dryRun) →');
  console.log(`    triageKey : ${result.triageKey}`);
  console.log(`    success   : ${result.success}`);
  console.log(`    target    : ${result.target.session} (alive: ${result.target.alive})`);
  console.log(`    unresolved: ${JSON.stringify(result.unresolved)}`);
  console.log('\n--- THE MESSAGE THE SEAT RECEIVES ---');
  console.log(result.rendered);
  console.log('--- END ---');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
