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
      
      // Check if STC bot is assigned to issue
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
