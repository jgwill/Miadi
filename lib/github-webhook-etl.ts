/**
 * GitHub Webhook ETL Parser
 * Transforms verbose GitHub webhook data into simplified format for Spiral Agents
 * Focus on essential fields for voice conversation agents
 */

import { trace } from "@/lib/tracer"

export interface AgentFriendlyGitHubEvent {
  // Core identification
  eventType: string
  eventId: string
  timestamp: string
  
  // Repository info
  repository: {
    owner: string
    name: string
    fullName: string
    url: string
    isPrivate: boolean
    defaultBranch?: string
    description?: string
  }
  
  // Event-specific data
  issue?: {
    number: number
    title: string
    body: string
    state: 'open' | 'closed'
    labels: string[]
    assignees: string[]
    author: string
    url: string
    isPullRequest: boolean
    commentsCount: number
    reactions: {
      total: number
      thumbsUp: number
      thumbsDown: number
      heart: number
      hooray: number
      rocket: number
      eyes: number
    }
  }
  
  pullRequest?: {
    number: number
    title: string
    body: string
    state: 'open' | 'closed' | 'merged'
    labels: string[]
    assignees: string[]
    author: string
    baseBranch: string
    headBranch: string
    url: string
    isDraft: boolean
    commentsCount: number
    changedFiles: number
    additions: number
    deletions: number
    mergeable?: boolean
  }
  
  push?: {
    ref: string
    branch: string
    commits: Array<{
      id: string
      message: string
      author: string
      timestamp: string
      url: string
      added: string[]
      removed: string[]
      modified: string[]
    }>
    pusher: string
    forced: boolean
    compareUrl: string
  }
  
  comment?: {
    id: number
    body: string
    author: string
    timestamp: string
    url: string
    reactions: {
      total: number
      thumbsUp: number
      thumbsDown: number
      heart: number
      hooray: number
      rocket: number
      eyes: number
    }
  }
  
  release?: {
    tagName: string
    name: string
    body: string
    author: string
    isDraft: boolean
    isPrerelease: boolean
    url: string
    publishedAt: string
  }

  subIssues?: {
    parentIssue: {
      number: number
      title: string
      url: string
      repo: string
    }
    subIssue: {
      number: number
      title: string
      url: string
      repo: string
    }
  }

  // Action context (for events like issue.opened, pr.closed, etc.)
  action?: string

  // Webhook changes object — contains previous values for fields that changed.
  // Preserved from the raw GitHub payload so handlers can read old state
  // (e.g., .changes.milestone for demilestoned events).
  changes?: Record<string, any>

  // Top-level milestone from the raw payload. GitHub includes this on
  // `issues.demilestoned` (and `milestoned`) as the milestone being
  // left/joined — distinct from `issue.milestone` which reflects current
  // state (null after demilestone).
  milestone?: {
    number: number
    title: string
    description: string
    state: string
    due_on: string | null
    html_url: string
  }
  
  // User who triggered the event
  sender: {
    login: string
    type: 'User' | 'Bot' | 'Organization'
    url: string
  }
}

export class GitHubWebhookETL {
  /**
   * Transform GitHub webhook payload into agent-friendly format
   */
  static transform(eventType: string, payload: any): AgentFriendlyGitHubEvent {
    trace("etl.transform.start", { eventType, payloadSize: JSON.stringify(payload).length })
    const baseEvent: AgentFriendlyGitHubEvent = {
      eventType,
      eventId: `github:${eventType}:${Date.now()}`,
      timestamp: new Date().toISOString(),
      repository: this.extractRepository(payload),
      sender: this.extractSender(payload),
      action: payload.action,
      ...(payload.changes && { changes: payload.changes }),
      ...(payload.milestone && {
        milestone: {
          number: payload.milestone.number || 0,
          title: payload.milestone.title || '',
          description: payload.milestone.description || '',
          state: payload.milestone.state || 'open',
          due_on: payload.milestone.due_on || null,
          created_at: payload.milestone.created_at || null,
          html_url: payload.milestone.html_url || '',
        },
      }),
    }

    // Add event-specific data based on event type
    switch (eventType) {
      case 'issues':
      case 'issue_comment':
        const result = {
          ...baseEvent,
          issue: this.extractIssue(payload),
          ...(payload.comment && { comment: this.extractComment(payload.comment) })
        }
        trace("etl.transform.end", { eventType, issue: true, hasComment: Boolean(payload.comment) })
        return result
      
      case 'pull_request':
      case 'pull_request_review':
      case 'pull_request_review_comment':
        const result2 = {
          ...baseEvent,
          pullRequest: this.extractPullRequest(payload),
          ...(payload.comment && { comment: this.extractComment(payload.comment) })
        }
        trace("etl.transform.end", { eventType, pullRequest: true, hasComment: Boolean(payload.comment) })
        return result2
      
      case 'push':
        const result3 = {
          ...baseEvent,
          push: this.extractPush(payload)
        }
        trace("etl.transform.end", { eventType, pushCommits: result3.push?.commits?.length || 0 })
        return result3
      
      case 'release':
        const result4 = {
          ...baseEvent,
          release: this.extractRelease(payload)
        }
        trace("etl.transform.end", { eventType, release: true })
        return result4

      case 'sub_issues':
        const result5 = {
          ...baseEvent,
          subIssues: this.extractSubIssues(payload)
        }
        trace("etl.transform.end", { eventType, subIssues: true, action: payload.action })
        return result5

      default:
        trace("etl.transform.end", { eventType, defaultHandled: true })
        return baseEvent
    }
  }

  /**
   * Extract repository information
   */
  private static extractRepository(payload: any) {
    const repo = payload.repository || {}
    return {
      owner: repo.owner?.login || 'unknown',
      name: repo.name || 'unknown',
      fullName: repo.full_name || 'unknown/unknown',
      url: repo.html_url || '',
      isPrivate: repo.private || false,
      defaultBranch: repo.default_branch,
      description: repo.description || ''
    }
  }

  /**
   * Extract sender information
   */
  private static extractSender(payload: any) {
    const sender = payload.sender || {}
    return {
      login: sender.login || 'unknown',
      type: sender.type || 'User',
      url: sender.html_url || ''
    }
  }

  /**
   * Extract issue information
   */
  private static extractIssue(payload: any) {
    const issue = payload.issue || {}
    const milestone = issue.milestone ? {
      number: issue.milestone.number || 0,
      title: issue.milestone.title || '',
      description: issue.milestone.description || '',
      state: issue.milestone.state || 'open',
      due_on: issue.milestone.due_on || null,
      html_url: issue.milestone.html_url || ''
    } : null

    return {
      number: issue.number || 0,
      title: issue.title || '',
      body: issue.body || '',
      state: issue.state || 'open',
      labels: (issue.labels || []).map((label: any) => label.name || label).filter(Boolean),
      assignees: (issue.assignees || []).map((assignee: any) => assignee.login).filter(Boolean),
      // The delta of an assigned/unassigned event lives at the TOP level of the
      // payload, not inside `issue`. Without it, every STC hook's
      // `jq '.issue.assignee'` resolved to "none" — 231 stcgoal and 16 stckin
      // log lines say "none" where a login belonged, so the seat could never
      // tell who it had been handed to.
      assignee: payload.assignee?.login || null,
      author: issue.user?.login || 'unknown',
      url: issue.html_url || '',
      isPullRequest: !!issue.pull_request,
      commentsCount: issue.comments || 0,
      reactions: this.extractReactions(issue.reactions),
      milestone: milestone
    }
  }

  /**
   * Extract pull request information
   */
  private static extractPullRequest(payload: any) {
    const pr = payload.pull_request || {}
    return {
      number: pr.number || 0,
      title: pr.title || '',
      body: pr.body || '',
      state: pr.merged ? 'merged' : pr.state || 'open',
      labels: (pr.labels || []).map((label: any) => label.name || label).filter(Boolean),
      assignees: (pr.assignees || []).map((assignee: any) => assignee.login).filter(Boolean),
      author: pr.user?.login || 'unknown',
      baseBranch: pr.base?.ref || 'unknown',
      headBranch: pr.head?.ref || 'unknown',
      url: pr.html_url || '',
      isDraft: pr.draft || false,
      commentsCount: pr.comments || 0,
      changedFiles: pr.changed_files || 0,
      additions: pr.additions || 0,
      deletions: pr.deletions || 0,
      mergeable: pr.mergeable
    }
  }

  /**
   * Extract push information
   */
  private static extractPush(payload: any) {
    const commits = (payload.commits || []).map((commit: any) => ({
      id: commit.id || '',
      message: commit.message || '',
      author: commit.author?.name || commit.author?.username || 'unknown',
      timestamp: commit.timestamp || new Date().toISOString(),
      url: commit.url || '',
      added: commit.added || [],
      removed: commit.removed || [],
      modified: commit.modified || []
    }))

    return {
      ref: payload.ref || '',
      branch: payload.ref?.replace('refs/heads/', '') || '',
      commits,
      pusher: payload.pusher?.name || 'unknown',
      forced: payload.forced || false,
      compareUrl: payload.compare || ''
    }
  }

  /**
   * Extract comment information
   */
  private static extractComment(comment: any) {
    return {
      id: comment.id || 0,
      body: comment.body || '',
      author: comment.user?.login || 'unknown',
      timestamp: comment.created_at || new Date().toISOString(),
      url: comment.html_url || '',
      reactions: this.extractReactions(comment.reactions)
    }
  }

  /**
   * Extract release information
   */
  private static extractRelease(payload: any) {
    const release = payload.release || {}
    return {
      tagName: release.tag_name || '',
      name: release.name || '',
      body: release.body || '',
      author: release.author?.login || 'unknown',
      isDraft: release.draft || false,
      isPrerelease: release.prerelease || false,
      url: release.html_url || '',
      publishedAt: release.published_at || new Date().toISOString()
    }
  }

  /**
   * Extract sub-issues information
   */
  private static extractSubIssues(payload: any) {
    const parentIssue = payload.parent_issue || {}
    const subIssue = payload.sub_issue || {}

    const parentRepo = parentIssue.repository?.full_name || ''
    const subRepo = subIssue.repository?.full_name || ''

    const numberFromUrl = (url: string) => {
      const m = url.match(/\/issues\/(\d+)$/)
      return m ? parseInt(m[1], 10) : 0
    }

    const parentUrl = parentIssue.html_url || ''
    const subUrl = subIssue.html_url || ''

    return {
      parentIssue: {
        number: parentIssue.number || numberFromUrl(parentUrl),
        title: parentIssue.title || '',
        url: parentUrl,
        repo: parentRepo
      },
      subIssue: {
        number: subIssue.number || numberFromUrl(subUrl),
        title: subIssue.title || '',
        url: subUrl,
        repo: subRepo
      }
    }
  }

  /**
   * Extract reactions information
   */
  private static extractReactions(reactions: any) {
    if (!reactions) {
      return {
        total: 0,
        thumbsUp: 0,
        thumbsDown: 0,
        heart: 0,
        hooray: 0,
        rocket: 0,
        eyes: 0
      }
    }

    return {
      total: reactions.total_count || 0,
      thumbsUp: reactions['+1'] || 0,
      thumbsDown: reactions['-1'] || 0,
      heart: reactions.heart || 0,
      hooray: reactions.hooray || 0,
      rocket: reactions.rocket || 0,
      eyes: reactions.eyes || 0
    }
  }

  /**
   * Create formatted timestamp for keys (YYmmDDHHmmss format)
   */
  static createTimestamp(date?: Date): string {
    const now = date || new Date()
    const year = now.getFullYear().toString().slice(-2)
    const month = (now.getMonth() + 1).toString().padStart(2, '0')
    const day = now.getDate().toString().padStart(2, '0')
    const hour = now.getHours().toString().padStart(2, '0')
    const minute = now.getMinutes().toString().padStart(2, '0')
    const second = now.getSeconds().toString().padStart(2, '0')
    
    return `${year}${month}${day}${hour}${minute}${second}`
  }

  /**
   * Create structured key for storing processed events
   */
  static createStructuredKey(eventData: AgentFriendlyGitHubEvent): string {
    const { repository, issue, pullRequest } = eventData
    const timestamp = this.createTimestamp()
    
    let key: string
    if (issue) {
      key = `Workspace.${repository.owner}.${repository.name}:issue.${issue.number}.${timestamp}`
    } else if (pullRequest) {
      key = `Workspace.${repository.owner}.${repository.name}:pr.${pullRequest.number}.${timestamp}`
    } else {
      key = `Workspace.${repository.owner}.${repository.name}:${eventData.eventType}.${timestamp}`
    }
    trace("etl.key", { key })
    return key
  }
}
