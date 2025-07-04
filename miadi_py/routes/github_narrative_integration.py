from fastapi import APIRouter, Request, HTTPException
from datetime import datetime
from typing import Dict, List, Optional, Any
from ..utils import redis, validate_token

router = APIRouter()

class GitHubNarrativeIntegrator:
    """Integrates GitHub activity with narrative performance system"""
    
    def __init__(self):
        self.narrative_templates = {
            'issue_opened': {
                'title': 'New Challenge Emerges',
                'template': '''# Issue Discovery Narrative

## Breath
A new challenge has emerged in the {repository} workspace.
Take a moment to center yourself and prepare for analysis.

## Voice  
Issue #{issue_number}: "{title}"
{description}

[agent: Focus on understanding the core problem]

This issue represents an opportunity for growth and collaboration.

## Visual Presence
**Status**: {state}
**Labels**: {labels}
**Assignees**: {assignees}

The workspace awaits your thoughtful engagement.
''',
                'mode': 'emotional_storytelling',
                'agent_context': 'issue_triage'
            },
            
            'pull_request_opened': {
                'title': 'Code Evolution Journey',
                'template': '''# Pull Request Narrative

## Breath
New code flows into the repository like water finding its path.
Breathe deeply and prepare to review this contribution.

## Voice
Pull Request #{pr_number}: "{title}"
{description}

[agent: Analyze code changes and provide thoughtful feedback]

**Changes Summary**:
- Files changed: {changed_files}
- Additions: +{additions}
- Deletions: -{deletions}

## Visual Presence
From `{base_branch}` to `{head_branch}`
**Status**: {state}
**Draft**: {is_draft}

The code awaits your wisdom and guidance.
''',
                'mode': 'technical_epic',
                'agent_context': 'code_review'
            },
            
            'push': {
                'title': 'Repository Evolution',
                'template': '''# Push Activity Narrative

## Breath
The repository pulses with new energy.
{total_commits} commits have landed on {branch}.

## Voice
Recent development activity:
{commit_summary}

[agent: Track development momentum and patterns]

## Visual Presence
**Branch**: {branch}
**Commits**: {total_commits}
**Activity Level**: {activity_level}

The codebase continues its evolutionary journey.
''',
                'mode': 'technical_epic',
                'agent_context': 'development_tracking'
            },
            
            'release': {
                'title': 'Milestone Achievement',
                'template': '''# Release Celebration Narrative

## Breath
A significant milestone has been reached.
Pause and acknowledge this achievement.

## Voice
🎉 Release: {name} ({tag_name})
{description}

[agent: Celebrate achievements and plan next steps]

This release represents the culmination of collaborative effort.

## Visual Presence
**Type**: {release_type}
**Assets**: {asset_count}
**Published**: {published_at}

The project reaches new heights.
''',
                'mode': 'emotional_storytelling',
                'agent_context': 'milestone_celebration'
            }
        }
    
    async def process_github_event_for_narrative(self, event_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Process GitHub event and create narrative performance if applicable"""
        event_type = event_data.get('eventType')
        
        # Map GitHub events to narrative templates
        narrative_mapping = {
            'issues': 'issue_opened',
            'pull_request': 'pull_request_opened',
            'push': 'push',
            'release': 'release'
        }
        
        template_key = narrative_mapping.get(event_type)
        if not template_key or template_key not in self.narrative_templates:
            return None
        
        template_info = self.narrative_templates[template_key]
        
        # Generate narrative content
        narrative_content = await self._generate_narrative_content(event_data, template_info)
        
        if not narrative_content:
            return None
        
        # Create narrative performance session
        session_data = await self._create_narrative_session(
            narrative_content, 
            template_info, 
            event_data
        )
        
        return session_data
    
    async def _generate_narrative_content(self, event_data: Dict[str, Any], template_info: Dict[str, Any]) -> str:
        """Generate narrative content from GitHub event data"""
        template = template_info['template']
        event_type = event_data.get('eventType')
        
        try:
            if event_type == 'issues':
                issue = event_data.get('issue', {})
                repository = event_data.get('repository', {})
                
                content = template.format(
                    repository=repository.get('name', 'unknown'),
                    issue_number=issue.get('number', '?'),
                    title=issue.get('title', 'Untitled Issue'),
                    description=issue.get('body', 'No description provided.')[:300] + ('...' if len(issue.get('body', '')) > 300 else ''),
                    state=issue.get('state', 'unknown'),
                    labels=', '.join(issue.get('labels', [])) or 'None',
                    assignees=', '.join(issue.get('assignees', [])) or 'Unassigned'
                )
                
            elif event_type == 'pull_request':
                pr = event_data.get('pullRequest', {})
                repository = event_data.get('repository', {})
                
                content = template.format(
                    repository=repository.get('name', 'unknown'),
                    pr_number=pr.get('number', '?'),
                    title=pr.get('title', 'Untitled PR'),
                    description=pr.get('body', 'No description provided.')[:300] + ('...' if len(pr.get('body', '')) > 300 else ''),
                    changed_files=pr.get('changedFiles', 0),
                    additions=pr.get('additions', 0),
                    deletions=pr.get('deletions', 0),
                    base_branch=pr.get('baseBranch', 'main'),
                    head_branch=pr.get('headBranch', 'feature'),
                    state=pr.get('state', 'unknown'),
                    is_draft='Yes' if pr.get('draft') else 'No'
                )
                
            elif event_type == 'push':
                commits = event_data.get('commits', [])
                repository = event_data.get('repository', {})
                
                commit_summary = '\n'.join([
                    f"• {commit.get('message', 'No message')[:60]}..."
                    for commit in commits[:3]
                ]) or 'No commit details available'
                
                activity_level = 'High' if len(commits) > 5 else 'Medium' if len(commits) > 2 else 'Low'
                
                content = template.format(
                    total_commits=event_data.get('totalCommits', len(commits)),
                    branch=event_data.get('branch', 'main'),
                    commit_summary=commit_summary,
                    activity_level=activity_level
                )
                
            elif event_type == 'release':
                release = event_data.get('release', {})
                
                release_type = 'Pre-release' if release.get('prerelease') else 'Stable Release'
                
                content = template.format(
                    name=release.get('name', 'Unnamed Release'),
                    tag_name=release.get('tagName', 'v0.0.0'),
                    description=release.get('body', 'No release notes provided.')[:400] + ('...' if len(release.get('body', '')) > 400 else ''),
                    release_type=release_type,
                    asset_count=release.get('assets', 0),
                    published_at=release.get('publishedAt', 'Unknown')
                )
                
            else:
                return None
                
            return content
            
        except Exception as e:
            print(f"Error generating narrative content: {e}")
            return None
    
    async def _create_narrative_session(self, content: str, template_info: Dict[str, Any], event_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a narrative performance session for the GitHub event"""
        # Store narrative content in Redis
        narrative_key = f"github_narrative_{int(datetime.now().timestamp() * 1000)}"
        await redis.set(narrative_key, content, ex=3600 * 24)  # 24 hours
        
        # Create session data
        session_data = {
            'narrativeKey': narrative_key,
            'mode': template_info['mode'],
            'personaContext': template_info['agent_context'],
            'agentClarity': 90,  # High clarity for GitHub-generated narratives
            'contextualGuidance': 85,
            'githubIntegration': {
                'sourceEvent': event_data.get('eventType'),
                'repository': event_data.get('repository', {}).get('fullName'),
                'eventId': event_data.get('deliveryId'),
                'timestamp': event_data.get('timestamp')
            }
        }
        
        return session_data
    
    async def get_repository_narrative_summary(self, repository: str, days: int = 7) -> Dict[str, Any]:
        """Generate a narrative summary of repository activity over time"""
        # Get recent repository events
        pattern = f"Workspace.{repository.replace('/', '.')}:*"
        scan_result = await redis.keys(pattern)
        
        if not scan_result:
            return {'summary': 'No recent activity found', 'events': []}
        
        # Analyze events
        event_analysis = {
            'total_events': len(scan_result),
            'event_types': {},
            'activity_timeline': [],
            'key_highlights': []
        }
        
        # Sample some events for analysis
        sample_events = scan_result[:20]  # Get first 20 events
        
        for event_key in sample_events:
            event_data = await redis.get(event_key)
            if event_data:
                event_type = event_data.get('eventType', 'unknown')
                event_analysis['event_types'][event_type] = event_analysis['event_types'].get(event_type, 0) + 1
                
                # Add to timeline
                event_analysis['activity_timeline'].append({
                    'type': event_type,
                    'summary': event_data.get('summary', 'No summary'),
                    'timestamp': event_data.get('timestamp')
                })
        
        # Generate narrative summary
        narrative_summary = self._generate_repository_summary_narrative(repository, event_analysis)
        
        return {
            'repository': repository,
            'period': f'{days} days',
            'summary': narrative_summary,
            'events': event_analysis,
            'generated_at': datetime.now().isoformat()
        }
    
    def _generate_repository_summary_narrative(self, repository: str, analysis: Dict[str, Any]) -> str:
        """Generate a narrative summary of repository activity"""
        total_events = analysis['total_events']
        event_types = analysis['event_types']
        
        # Determine activity level
        activity_level = 'High' if total_events > 20 else 'Medium' if total_events > 10 else 'Low'
        
        # Most common event type
        most_common_event = max(event_types.items(), key=lambda x: x[1]) if event_types else ('unknown', 0)
        
        narrative = f"""# {repository} Repository Activity Summary

## Breath
The {repository} repository shows {activity_level.lower()} activity levels.
{total_events} events have occurred in the recent period.

## Voice
Primary activity focus: {most_common_event[0]} ({most_common_event[1]} events)

Event breakdown:
"""
        
        for event_type, count in sorted(event_types.items(), key=lambda x: x[1], reverse=True):
            narrative += f"• {event_type}: {count} events\n"
        
        narrative += f"""
[agent: Monitor repository trends and engagement patterns]

## Visual Presence
Activity Level: {activity_level}
Total Events: {total_events}
Monitoring Status: Active

The repository maintains its evolutionary momentum.
"""
        
        return narrative

# Initialize integrator
github_narrative_integrator = GitHubNarrativeIntegrator()

@router.post("/process-event")
async def process_github_event_for_narrative(request: Request, payload: dict):
    """Process GitHub event and create narrative performance if applicable"""
    validate_token(request, require_writer=True)
    
    try:
        session_data = await github_narrative_integrator.process_github_event_for_narrative(payload)
        
        if not session_data:
            return {
                'message': 'Event not suitable for narrative generation',
                'eventType': payload.get('eventType'),
                'processed': False
            }
        
        # Create the actual narrative performance session
        from .narrative_performance import create_performance_session
        
        # This would ideally call the narrative performance API
        return {
            'message': 'GitHub event processed into narrative performance',
            'eventType': payload.get('eventType'),
            'sessionData': session_data,
            'processed': True,
            'narrative_ready': True
        }
        
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error processing GitHub event: {str(error)}")

@router.get("/repository/{owner}/{repo}/summary")
async def get_repository_narrative_summary(request: Request, owner: str, repo: str, days: int = 7):
    """Get narrative summary of repository activity"""
    validate_token(request)
    
    try:
        repository = f"{owner}/{repo}"
        summary = await github_narrative_integrator.get_repository_narrative_summary(repository, days)
        
        return {
            'message': 'Repository narrative summary generated',
            'summary': summary
        }
        
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Error generating repository summary: {str(error)}")

@router.get("/narrative-templates")
async def get_narrative_templates(request: Request):
    """Get available narrative templates for GitHub events"""
    # No authentication required for template discovery
    
    templates_info = {}
    for template_key, template_data in github_narrative_integrator.narrative_templates.items():
        templates_info[template_key] = {
            'title': template_data['title'],
            'mode': template_data['mode'],
            'agent_context': template_data['agent_context'],
            'description': f"Narrative template for {template_key.replace('_', ' ')} events"
        }
    
    return {
        'message': 'GitHub narrative templates',
        'templates': templates_info,
        'total_templates': len(templates_info)
    }