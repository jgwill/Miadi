/**
 * scripts/replay-commit-mention-guards.ts
 *
 * Proves the guards around commit-borne mention routing, without touching tmux,
 * the chart store, or any live session.
 *
 *   node_modules/.bin/ts-node --compiler-options '{"module":"commonjs"}' \
 *     scripts/replay-commit-mention-guards.ts
 */

import { STCBotDetector, claimCommitDelivery } from '../lib/stc-bot-detector';
import { subjectDiscriminator, buildTriageKey } from '../lib/stc/steering';

const SHA = '2b3091e34e6828f3690fcce14b978f3211cf7c07';

function push(message: string, extra: any = {}): any {
  return {
    ref: 'refs/heads/main',
    forced: false,
    repository: { full_name: 'jgwill/binscripts' },
    pusher: { name: 'miadisabelle' },
    head_commit: {
      id: SHA,
      message,
      author: { name: 'miadisabelle', username: 'miadisabelle' },
      url: `https://github.com/jgwill/binscripts/commit/${SHA}`,
      added: [],
      modified: ['_env.sh'],
      removed: [],
      ...(extra.commit || {}),
    },
    ...extra.top,
  };
}

let failures = 0;
function check(label: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

const n = (p: any) => STCBotDetector.detectMentions('push', p).length;
const bots = (p: any) => STCBotDetector.detectMentions('push', p).map((m) => m.bot).sort();

console.log('\n── WHAT ROUTES ────────────────────────────────────────────────');
check('plain @stcissue in a commit message routes', n(push('@stcissue look at this')), 1);
check('every registered seat matches, not just stcissue',
  bots(push('@stcgoal and @stckin and @stcmastery and @stcissue')),
  ['stcgoal', 'stcissue', 'stckin', 'stcmastery']);
check('mention on a later line of the message still routes', n(push('fix thing\n\n@stcissue please see')), 1);

console.log('\n── WHAT DOES NOT ROUTE ────────────────────────────────────────');
check('no mention → nothing', n(push('ordinary commit, no seat named')), 0);
check('@stcissuebot does not fire @stcissue (word boundary)', n(push('ping @stcissuebot')), 0);
check('a QUOTED line is a citation, not a summons', n(push('recap\n> @stcissue said earlier')), 0);
check('forced push (history rewritten, messages re-delivered)',
  n(push('@stcissue hello', { top: { forced: true } })), 0);
check('Revert commit', n(push('Revert "@stcissue hello"')), 0);
check('Merge branch', n(push('Merge branch main into feature @stcissue')), 0);
check('Merge pull request', n(push('Merge pull request #12 from x @stcissue')), 0);
check('THE SELF-MENTION LOOP: platform [coaia] commit is excluded',
  n(push('[coaia] @stcissue issue #7 - issues.opened')), 0);
check('platform author identity is excluded even without the marker',
  n(push('@stcissue hello', { commit: { author: { name: 'coaia', username: 'coaia' } } })), 0);
check('a non-push event with a head_commit is not scanned',
  STCBotDetector.detectMentions('pull_request', push('@stcissue hello')).length, 0);

console.log('\n── IDEMPOTENCE (repository, sha, seat) ────────────────────────');
const stamp = `replay-${Date.now()}`;
check('first delivery is claimed', claimCommitDelivery('jgwill/binscripts', stamp, 'stcissue'), true);
check('SAME push redelivered → refused', claimCommitDelivery('jgwill/binscripts', stamp, 'stcissue'), false);
check('third delivery → still refused', claimCommitDelivery('jgwill/binscripts', stamp, 'stcissue'), false);
check('a DIFFERENT seat on the same commit is its own delivery',
  claimCommitDelivery('jgwill/binscripts', stamp, 'stcgoal'), true);
check('a different commit is its own delivery',
  claimCommitDelivery('jgwill/binscripts', stamp + 'x', 'stcissue'), true);

console.log('\n── THE TYPED DISCRIMINATOR ────────────────────────────────────');
check('an issue keeps its BARE NUMBER — no key is rewritten',
  subjectDiscriminator('issue', '562', 'fallback'), '562');
check('a legacy caller with no kind is read as an issue',
  subjectDiscriminator(undefined, '562', 'fallback'), '562');
check('a PR is no longer indistinguishable from the issue of the same number',
  subjectDiscriminator('pull_request', '7', 'fallback'), 'pr-7');
check('issue 7 and PR 7 no longer collide',
  subjectDiscriminator('issue', '7', 'f') !== subjectDiscriminator('pull_request', '7', 'f'), true);
check('a commit is typed and stable across redeliveries',
  subjectDiscriminator('commit', '2b3091e', 'fallback'), 'commit-2b3091e');
check('no identity at all → the caller fallback', subjectDiscriminator('', '', 'mention-id'), 'mention-id');

console.log('\n── TRIAGE KEYS ────────────────────────────────────────────────');
const issueKey = buildTriageKey('stc:triage', 'jgwill/Miadi', 'stcissue', subjectDiscriminator('issue', '562', 'x'));
const commitKey = buildTriageKey('stc:triage', 'jgwill/binscripts', 'stcissue', subjectDiscriminator('commit', '2b3091e', 'x'));
check('existing issue key shape is untouched', issueKey, 'stc:triage:jgwill-Miadi:stcissue:562');
console.log(`      commit key → ${commitKey}`);

console.log(`\n${failures === 0 ? 'ALL GUARDS PASS' : `${failures} FAILURE(S)`}\n`);
process.exit(failures === 0 ? 0 : 1);
