/**
 * STC Bot Detection and Routing
 * Detects mentions of @stcgoal, @stcissue, @stcmastery, @stckin in GitHub events
 * Routes events to appropriate handlers
 */

export type STCBotName = 'stcgoal' | 'stcissue' | 'stcmastery' | 'stckin';

export interface STCBotMention {
  bot: STCBotName;
  context: 'issue' | 'comment' | 'pr' | 'assignment' | 'review' | 'member';
  eventType: string;
}

export class STCBotDetector {
  private static readonly STC_BOTS: readonly STCBotName[] = ['stcgoal', 'stcissue', 'stcmastery', 'stckin'];
  
  /**
   * Detect STC bot mentions in webhook payload
   */
  static detectMentions(eventType: string, payload: any): STCBotMention[] {
    const mentions: STCBotMention[] = [];
    
    // Check issue content for mentions
    if (payload.issue) {
      const issueText = `${payload.issue.title || ''} ${payload.issue.body || ''}`.toLowerCase();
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
      const prText = `${payload.pull_request.title || ''} ${payload.pull_request.body || ''}`.toLowerCase();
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
      const commentText = (payload.comment.body || '').toLowerCase();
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
    return {
      STC_BOT_NAME: mention.bot,
      STC_BOT_CONTEXT: mention.context,
      STC_MENTIONED: 'true',
    };
  }

  private static isSTCBot(login: string): login is STCBotName {
    return this.STC_BOTS.includes(login as STCBotName);
  }
}
