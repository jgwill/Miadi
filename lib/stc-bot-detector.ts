/**
 * STC Bot Detection and Routing
 * Detects mentions of @stcgoal, @stcissue, @stcmastery, @stckin in GitHub events
 * Routes events to appropriate handlers
 *
 * `@stcissue` IS A SEAT NAME. "issue" there means *something at stake* — a
 * matter, a concern — the way "the issue is X" means "the thing that matters is
 * X". It has never meant github.com/<owner>/<repo>/issues/<N>. A seat receives a
 * MATTER from a SURFACE; a GitHub issue is ONE surface, not the archetype. The
 * `subject` on a mention below is what carries the matter, and it has a KIND.
 */

import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';

export type STCBotName = 'stcgoal' | 'stcissue' | 'stcmastery' | 'stckin';

/** Whatever surface carried the matter to a seat. */
export interface STCSubject {
  /** What kind of thing this is. Never assume 'issue'. */
  kind: 'issue' | 'pull_request' | 'commit' | 'comment' | 'member';
  /** Identity within the surface: an issue number, a short sha. */
  id: string;
  /** Canonical identity: the issue number, the full 40-char sha. */
  ref: string;
  title: string;
  /** What was said, plus the structural context a triage actually needs. */
  body: string;
  url: string;
  author: string;
  branch?: string;
}

export interface STCBotMention {
  bot: STCBotName;
  context: 'issue' | 'comment' | 'pr' | 'assignment' | 'review' | 'member' | 'commit';
  eventType: string;
  /** Present when the detector could describe the surface. Absent on the
   *  issue/PR/comment/member paths, which are unchanged and keep deriving their
   *  values from the payload downstream — see .github-hooks/lib/stc-subject.sh. */
  subject?: STCSubject;
}

export class STCBotDetector {
  private static readonly STC_BOTS: readonly STCBotName[] = ['stcgoal', 'stcissue', 'stcmastery', 'stckin'];

  /** The platform's own commits carry this prefix: `.github-hooks/stc` builds
   *  `[coaia] @${BOT_NAME} Issue #${N} - ${EVENT_TYPE}` and
   *  `lib/stc/chart-commit.ts` commits and pushes it. Those commit messages
   *  contain `@stcissue`, so without this the platform steers itself, writes
   *  another chart, commits again, and pushes again. Matched on the MARKER and
   *  on AUTHOR IDENTITY — never by looking for `@stc*` in the content, which
   *  would also silence the humans this feature exists for. */
  private static readonly PLATFORM_COMMIT_MARKER = /^\s*\[coaia\]/i;

  private static platformAuthors(): string[] {
    return (process.env.STC_PLATFORM_COMMIT_AUTHORS ?? 'coaia,stcbot,miadi-bot,github-actions[bot]')
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);
  }

  /**
   * A mention inside code or a quote is being QUOTED, not ADDRESSED.
   *
   * Paid for within minutes of shipping the commit path, 2026-08-11. This seat
   * opened jgwill/Miadi#599 — the PR describing the commit-mention fix — whose
   * body quotes William's words and the triggering commit message. It contains
   * `@stcissue` three times, every one inside an inline code span. The platform
   * routed the PR back to the seat as a fresh matter. The seat steered itself.
   *
   * The commit path already had a guard (platform author + `[coaia]` marker),
   * and the surface that actually bit was the PR path — which was already wired,
   * and therefore never questioned. Guarding the new road while the old one has
   * no rail is the shape of this mistake, not a detail of it.
   *
   * Author identity cannot be the discriminator here: William opens PRs, and so
   * do the seats, and both may legitimately address a seat. Quotation can be.
   * Anything a person wrapped in backticks, a fence, or a `>` is being reported
   * — the same reasoning that already skips `>` lines on commit bodies.
   */
  private static stripQuoted(text: string): string {
    return text
      .replace(/```[\s\S]*?```/g, ' ')   // fenced blocks
      .replace(/~~~[\s\S]*?~~~/g, ' ')
      .replace(/`[^`\n]*`/g, ' ')        // inline code spans — what caught #599
      .replace(/^\s*>.*$/gm, ' ');       // quoted lines
  }

  /**
   * Detect STC bot mentions in webhook payload
   */
  static detectMentions(eventType: string, payload: any): STCBotMention[] {
    const mentions: STCBotMention[] = [];
    
    // Check issue content for mentions
    if (payload.issue) {
      const issueText = this.stripQuoted(`${payload.issue.title || ''} ${payload.issue.body || ''}`).toLowerCase();
        this.STC_BOTS.forEach(bot => {
          if (issueText.includes(`@${bot}`)) {
            mentions.push({
              bot,
              context: 'issue',
              eventType,
            });
        }
      });
      
      // Check if STC bot is assigned to issue.
      //
      // This reads the assignee SET, so it is sticky: once an STC bot is on an
      // issue, every later `issues` event — and every `issue_comment`, whose
      // payload also carries issue.assignees — re-fires it. That is deliberate
      // for now (a seat should keep seeing an issue it holds), but it means
      // this branch is membership, not an event.
      const assignees = payload.issue.assignees || [];
        assignees.forEach((assignee: any) => {
          const login = assignee.login?.toLowerCase();
          if (login && this.isSTCBot(login)) {
            mentions.push({
              bot: login,
              context: 'assignment',
              eventType,
            });
        }
      });

      // The discrete assignment event. `payload.assignee` is the delta — who
      // was just added or removed — and it is the only place `unassigned` is
      // observable at all. Emitting it separately gives assignment parity with
      // a comment: a thing that happened at a moment, not a state that keeps
      // being true. Deduplicated against the set scan above.
      const action = (payload.action || '').toLowerCase();
      if (action === 'assigned' || action === 'unassigned') {
        const delta = payload.assignee?.login?.toLowerCase();
        if (delta && this.isSTCBot(delta)) {
          const alreadySeen = mentions.some(
            (m) => m.bot === delta && m.context === 'assignment',
          );
          if (!alreadySeen || action === 'unassigned') {
            mentions.push({
              bot: delta,
              context: 'assignment',
              eventType,
            });
          }
        }
      }
    }
    
    // Check PR content for mentions
    if (payload.pull_request) {
      const prText = this.stripQuoted(`${payload.pull_request.title || ''} ${payload.pull_request.body || ''}`).toLowerCase();
      this.STC_BOTS.forEach(bot => {
        if (prText.includes(`@${bot}`)) {
          mentions.push({
            bot,
            context: 'pr',
            eventType,
          });
        }
      });
      
      // Check if STC bot is assigned as reviewer
      const reviewers = payload.pull_request.requested_reviewers || [];
      reviewers.forEach((reviewer: any) => {
        const login = reviewer.login?.toLowerCase();
        if (login && this.isSTCBot(login)) {
          mentions.push({
            bot: login,
            context: 'review',
            eventType,
          });
        }
      });
    }
    
    // Check comment content for mentions
    if (payload.comment) {
      const commentText = this.stripQuoted(payload.comment.body || '').toLowerCase();
      this.STC_BOTS.forEach(bot => {
        if (commentText.includes(`@${bot}`)) {
          mentions.push({
            bot,
            context: 'comment',
            eventType,
          });
        }
      });
    }
    
    // ── A COMMIT MESSAGE IS A SURFACE ──────────────────────────────────────
    //
    // On 2026-08-11 a push to jgwill/binscripts carried the commit message
    //   "@stcissue jgwill/Miadi variables setup and documentations with issues,
    //    inquiries etc"
    // Every layer fired and fired correctly — the push hook ran, the
    // three-perspective analysis ran, a story beat was created, a Redis key was
    // written. The seat was never told, because THIS function only ever looked
    // at payload.issue / payload.pull_request / payload.comment / payload.member,
    // and a push payload has none of them. The mention had nowhere to become a
    // seat, so it did not.
    //
    // HEAD COMMIT ONLY, deliberately. A push carries a whole branch — a merge
    // can bring fifty commits, several of them written weeks ago and already
    // answered. One push is one act of saying something; it is said once.
    if (eventType === 'push' && payload.head_commit) {
      const commit = payload.head_commit;
      const rawMessage: string = commit.message || '';

      // A forced push rewrites history and re-delivers messages that were
      // already read. `forced` is already extracted in github-webhook-etl.ts.
      const forced = payload.forced === true;

      // Lines a human quoted rather than wrote. `> @stcissue said ...` is a
      // citation, not a summons.
      const authored = rawMessage
        .split('\n')
        .filter((line) => !/^\s*>/.test(line))
        .join('\n');

      // Machine-authored or history-shuffling messages carry no new matter.
      const isRevert = /^\s*Revert\s+"/.test(authored);
      const isMerge = /^\s*Merge\s+(branch|pull request|remote)/i.test(authored);

      const commitAuthor = (
        commit.author?.username || commit.author?.name || payload.pusher?.name || 'unknown'
      );
      const isPlatformAuthored =
        this.PLATFORM_COMMIT_MARKER.test(authored) ||
        this.platformAuthors().includes(String(commitAuthor).toLowerCase());

      if (!forced && !isRevert && !isMerge && !isPlatformAuthored && authored.trim()) {
        const sha: string = commit.id || payload.after || '';
        const shortSha = sha.slice(0, 7);
        const repoFullName: string = payload.repository?.full_name || '';
        const branch: string = (payload.ref || '').replace('refs/heads/', '');
        const pusher: string = payload.pusher?.name || 'unknown';
        const files: string[] = [
          ...(commit.added || []),
          ...(commit.modified || []),
          ...(commit.removed || []),
        ];
        const url: string =
          commit.url || (repoFullName && sha ? `https://github.com/${repoFullName}/commit/${sha}` : '');
        const headline = authored.split('\n')[0].slice(0, 200);

        // What the seat receives. A triage needs the diff surface and the place
        // to stand, not just the prose — so the body carries repository, branch,
        // both shas, the pusher, the files touched, and the workspace path.
        // There is deliberately NO synthesised issue number: a commit is not an
        // issue with a missing number, and inventing one is the whole error.
        const body = [
          authored.trim(),
          '',
          `— commit ${shortSha} (${sha}) on branch ${branch || '(unknown)'} of ${repoFullName || '(unknown repo)'}`,
          `— pushed by ${pusher}, authored by ${commitAuthor}`,
          `— files (${files.length}): ${files.length ? files.join(', ').slice(0, 400) : 'none reported'}`,
          `— workspace: ${repoFullName ? `/workspace/repos/${repoFullName}` : '(unknown)'}`,
          url ? `— ${url}` : '',
        ]
          .filter((l) => l !== '')
          .join('\n');

        // Every registered seat, from the same list the branches above use —
        // never a hardcoded stcissue. Word-bounded so @stcissue does not fire on
        // @stcissuebot; a commit message is prose typed by a human.
        this.STC_BOTS.forEach((bot) => {
          const mentioned = new RegExp(`@${bot}(?![a-z0-9_-])`, 'i').test(authored);
          if (!mentioned) return;
          mentions.push({
            bot,
            context: 'commit',
            eventType,
            subject: {
              kind: 'commit',
              id: shortSha,
              ref: sha,
              title: headline,
              body,
              url,
              author: String(commitAuthor),
              branch,
            },
          });
        });
      }
    }

    // Check member/collaborator events
    if (eventType === 'member' && payload.member) {
      const login = payload.member.login?.toLowerCase();
      if (login && this.isSTCBot(login)) {
        mentions.push({
          bot: login,
          context: 'member',
          eventType,
        });
      }
    }
    
    return mentions;
  }
  
  /**
   * Get environment variables for STC bot hook execution
   */
  static getHookEnv(mention: STCBotMention, payload: any): { [key: string]: string } {
    const env: { [key: string]: string } = {
      STC_BOT_NAME: mention.bot,
      STC_BOT_CONTEXT: mention.context,
      STC_MENTIONED: 'true',
    };

    // Carry the subject to the shell hooks. They PREFER these and fall back to
    // their existing jq when absent, so the issue / comment / PR / member paths
    // — which set nothing here — behave byte-identically to before.
    // See .github-hooks/lib/stc-subject.sh.
    if (mention.subject) {
      const s = mention.subject;
      env.STC_SUBJECT_KIND = s.kind;
      env.STC_SUBJECT_ID = s.id;
      env.STC_SUBJECT_REF = s.ref;
      env.STC_SUBJECT_TITLE = s.title;
      env.STC_SUBJECT_BODY = s.body;
      env.STC_SUBJECT_URL = s.url;
      env.STC_SUBJECT_AUTHOR = s.author;
      if (s.branch) env.STC_SUBJECT_BRANCH = s.branch;
    }

    return env;
  }

  private static isSTCBot(login: string): login is STCBotName {
    return this.STC_BOTS.includes(login as STCBotName);
  }
}

/**
 * IDEMPOTENCE for commit-borne mentions.
 *
 * Identity is (repository, commit sha, seat) — all three immutable, so a
 * redelivery is recognisable forever rather than for a window. GitHub retries
 * failed deliveries, and a webhook can be re-sent by hand from the repository
 * settings page days later.
 *
 * The two guards that already exist are WINDOWS, not identities, and neither
 * survives a redelivery an hour later:
 *   - scripts/mino-bimaadizi-daa-stc.sh — 30 seconds
 *   - lib/stc/steering.ts recentlyDispatched — STC_DISPATCH_DEBOUNCE_MS, 120s
 * They exist to coalesce one act that fans out into several events. This is a
 * different question: has this exact commit already been handed to this seat.
 *
 * mkdirSync is the claim because it is atomic — two concurrent deliveries of the
 * same push cannot both succeed, so the seat is steered once and only once.
 * Returns true when the caller OWNS the delivery and should proceed.
 *
 * Failure to claim (an unwritable directory) returns TRUE — a seat that hears a
 * matter twice has lost a turn; a seat that never hears it has lost the matter.
 */
export function claimCommitDelivery(repository: string, ref: string, bot: string): boolean {
  try {
    const dir =
      process.env.STC_COMMIT_LEDGER_DIR || path.join(process.cwd(), '.stc', 'commit-mention-ledger');
    fs.mkdirSync(dir, { recursive: true });

    const id = createHash('sha1').update(`${repository}|${ref}|${bot}`).digest('hex').slice(0, 40);
    try {
      fs.mkdirSync(path.join(/*turbopackIgnore: true*/ dir, id));
    } catch (error: any) {
      if (error?.code === 'EEXIST') return false;
      throw error;
    }
    try {
      fs.writeFileSync(
        path.join(dir, id, 'meta'),
        `repo=${repository}\nref=${ref}\nseat=${bot}\nat=${new Date().toISOString()}\n`,
        'utf-8',
      );
    } catch {
      // The note is a convenience; the claim is the directory.
    }
    return true;
  } catch {
    return true;
  }
}
