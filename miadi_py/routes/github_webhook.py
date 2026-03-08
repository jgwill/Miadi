from fastapi import APIRouter, Request, HTTPException, Header
from datetime import datetime
import hashlib
import hmac
import json
import time
import os
from typing import Optional
from ..utils import redis, validate_token

router = APIRouter()

class GitHubWebhookETL:
    """Enhanced GitHub Webhook ETL for agent-friendly data transformation"""
    
    @staticmethod
    def transform(webhook_data: dict) -> dict:
        """Transform GitHub webhook payload into agent-friendly format"""
        try:
            event_type = webhook_data.get('event_type', 'unknown')
            payload = webhook_data.get('payload', {})
            
            # Extract common fields
            repository = payload.get('repository', {})
            sender = payload.get('sender', {})
            
            base_data = {
                'eventType': event_type,
                'repository': {
                    'name': repository.get('name'),
                    'fullName': repository.get('full_name'),
                    'owner': repository.get('owner', {}).get('login'),
                    'private': repository.get('private', False),
                    'url': repository.get('html_url')
                },
                'sender': {
                    'username': sender.get('login'),
                    'avatarUrl': sender.get('avatar_url'),
                    'url': sender.get('html_url')
                },
                'timestamp': datetime.utcnow().isoformat(),
                'webhookId': webhook_data.get('webhook_id'),
                'agentFriendly': True
            }
            
            # Event-specific transformations
            if event_type == 'push':
                return GitHubWebhookETL._transform_push_event(payload, base_data)
            elif event_type == 'issues':
                return GitHubWebhookETL._transform_issues_event(payload, base_data)
            elif event_type == 'pull_request':
                return GitHubWebhookETL._transform_pull_request_event(payload, base_data)
            elif event_type == 'issue_comment':
                return GitHubWebhookETL._transform_comment_event(payload, base_data)
            elif event_type == 'release':
                return GitHubWebhookETL._transform_release_event(payload, base_data)
            else:
                return GitHubWebhookETL._transform_generic_event(payload, base_data)
                
        except Exception as error:
            return {
                'eventType': 'transformation_error',
                'error': str(error),
                'timestamp': datetime.utcnow().isoformat(),
                'originalData': webhook_data
            }
    
    @staticmethod
    def _transform_push_event(payload: dict, base_data: dict) -> dict:
        """Transform push event for agent consumption"""
        commits = payload.get('commits', [])
        
        base_data.update({
            'action': 'push',
            'branch': payload.get('ref', '').replace('refs/heads/', ''),
            'commits': [{
                'id': commit.get('id', '')[:8],  # Short SHA
                'message': commit.get('message', '').split('\n')[0][:100],  # First line, truncated
                'author': commit.get('author', {}).get('name'),
                'url': commit.get('url'),
                'added': len(commit.get('added', [])),
                'modified': len(commit.get('modified', [])),
                'removed': len(commit.get('removed', []))
            } for commit in commits[:5]],  # Limit to 5 most recent
            'totalCommits': len(commits),
            'summary': GitHubWebhookETL._create_push_summary(commits)
        })
        
        return base_data
    
    @staticmethod
    def _transform_issues_event(payload: dict, base_data: dict) -> dict:
        """Transform issues event for agent consumption"""
        issue = payload.get('issue', {})
        action = payload.get('action')
        
        base_data.update({
            'action': action,
            'issue': {
                'number': issue.get('number'),
                'title': issue.get('title'),
                'body': (issue.get('body') or '')[:500],  # Truncate body
                'state': issue.get('state'),
                'labels': [label.get('name') for label in issue.get('labels', [])],
                'assignees': [assignee.get('login') for assignee in issue.get('assignees', [])],
                'url': issue.get('html_url'),
                'createdAt': issue.get('created_at'),
                'updatedAt': issue.get('updated_at')
            },
            'summary': f"Issue #{issue.get('number')} {action}: {issue.get('title')}"
        })
        
        return base_data
    
    @staticmethod
    def _transform_pull_request_event(payload: dict, base_data: dict) -> dict:
        """Transform pull request event for agent consumption"""
        pr = payload.get('pull_request', {})
        action = payload.get('action')
        
        base_data.update({
            'action': action,
            'pullRequest': {
                'number': pr.get('number'),
                'title': pr.get('title'),
                'body': (pr.get('body') or '')[:500],  # Truncate body
                'state': pr.get('state'),
                'draft': pr.get('draft', False),
                'mergeable': pr.get('mergeable'),
                'baseBranch': pr.get('base', {}).get('ref'),
                'headBranch': pr.get('head', {}).get('ref'),
                'url': pr.get('html_url'),
                'createdAt': pr.get('created_at'),
                'updatedAt': pr.get('updated_at'),
                'changedFiles': pr.get('changed_files', 0),
                'additions': pr.get('additions', 0),
                'deletions': pr.get('deletions', 0)
            },
            'summary': f"PR #{pr.get('number')} {action}: {pr.get('title')}"
        })
        
        return base_data
    
    @staticmethod
    def _transform_comment_event(payload: dict, base_data: dict) -> dict:
        """Transform comment event for agent consumption"""
        comment = payload.get('comment', {})
        issue = payload.get('issue', {})
        action = payload.get('action')
        
        base_data.update({
            'action': action,
            'comment': {
                'id': comment.get('id'),
                'body': (comment.get('body') or '')[:300],  # Truncate comment
                'author': comment.get('user', {}).get('login'),
                'url': comment.get('html_url'),
                'createdAt': comment.get('created_at'),
                'updatedAt': comment.get('updated_at')
            },
            'issue': {
                'number': issue.get('number'),
                'title': issue.get('title'),
                'url': issue.get('html_url')
            },
            'summary': f"Comment {action} on issue #{issue.get('number')}"
        })
        
        return base_data
    
    @staticmethod
    def _transform_release_event(payload: dict, base_data: dict) -> dict:
        """Transform release event for agent consumption"""
        release = payload.get('release', {})
        action = payload.get('action')
        
        base_data.update({
            'action': action,
            'release': {
                'name': release.get('name'),
                'tagName': release.get('tag_name'),
                'body': (release.get('body') or '')[:500],  # Truncate body
                'draft': release.get('draft', False),
                'prerelease': release.get('prerelease', False),
                'url': release.get('html_url'),
                'publishedAt': release.get('published_at'),
                'assets': len(release.get('assets', []))
            },
            'summary': f"Release {action}: {release.get('name')} ({release.get('tag_name')})"
        })
        
        return base_data
    
    @staticmethod
    def _transform_generic_event(payload: dict, base_data: dict) -> dict:
        """Transform generic event for agent consumption"""
        action = payload.get('action', 'unknown')
        
        base_data.update({
            'action': action,
            'summary': f"GitHub {base_data['eventType']} event: {action}",
            'payloadKeys': list(payload.keys())[:10]  # Show available keys
        })
        
        return base_data
    
    @staticmethod
    def _create_push_summary(commits: list) -> str:
        """Create human-readable summary of push event"""
        if not commits:
            return "Empty push"
        
        commit_count = len(commits)
        
        if commit_count == 1:
            return f"1 commit: {commits[0].get('message', '').split(newline)[0][:50]}"
        else:
            return f"{commit_count} commits pushed"
    
    @staticmethod
    def generate_key(webhook_data: dict) -> str:
        """Generate Redis key for agent-friendly data"""
        try:
            payload = webhook_data.get('payload', {})
            repository = payload.get('repository', {})
            event_type = webhook_data.get('event_type', 'unknown')
            
            owner = repository.get('owner', {}).get('login', 'unknown')
            repo_name = repository.get('name', 'unknown')
            timestamp = int(time.time())
            
            # Event-specific key generation
            if event_type == 'issues':
                issue_number = payload.get('issue', {}).get('number', 'unknown')
                return f"Workspace.{owner}.{repo_name}:issue.{issue_number}.{timestamp}"
            elif event_type == 'pull_request':
                pr_number = payload.get('pull_request', {}).get('number', 'unknown')
                return f"Workspace.{owner}.{repo_name}:pr.{pr_number}.{timestamp}"
            elif event_type == 'push':
                branch = payload.get('ref', 'refs/heads/main').replace('refs/heads/', '')
                return f"Workspace.{owner}.{repo_name}:push.{branch}.{timestamp}"
            elif event_type == 'release':
                tag = payload.get('release', {}).get('tag_name', 'unknown')
                return f"Workspace.{owner}.{repo_name}:release.{tag}.{timestamp}"
            else:
                return f"Workspace.{owner}.{repo_name}:{event_type}.{timestamp}"
                
        except Exception:
            return f"Workspace.unknown.unknown:error.{int(time.time())}"

@router.post("")
async def handle_github_webhook(
    request: Request,
    x_github_event: str = Header(..., alias="X-GitHub-Event"),
    x_github_delivery: str = Header(..., alias="X-GitHub-Delivery"),
    x_hub_signature_256: Optional[str] = Header(None, alias="X-Hub-Signature-256")
):
    """Enhanced GitHub webhook handler with agent-friendly processing"""
    try:
        # Get raw body for signature verification
        body = await request.body()
        
        # Verify webhook signature
        if not _verify_webhook_signature(body, x_hub_signature_256):
            raise HTTPException(status_code=401, detail="Invalid webhook signature")
        
        # Parse JSON payload
        try:
            payload = json.loads(body.decode('utf-8'))
        except (json.JSONDecodeError, UnicodeDecodeError) as error:
            raise HTTPException(status_code=400, detail=f"Invalid JSON payload: {str(error)}")
        
        # Create webhook data structure
        webhook_data = {
            'event_type': x_github_event,
            'delivery_id': x_github_delivery,
            'payload': payload,
            'webhook_id': f"gh_{x_github_delivery}_{int(time.time())}",
            'received_at': datetime.utcnow().isoformat()
        }
        
        # Store raw webhook data with TTL
        raw_ttl = int(os.getenv('EH_WEBHOOK_GITHUB_TTL', '604800'))  # 1 week default
        raw_key = f"github:webhook:{int(time.time() * 1000)}"
        
        await redis.set(raw_key, webhook_data, ex=raw_ttl)
        
        # Transform to agent-friendly format
        agent_data = GitHubWebhookETL.transform(webhook_data)
        
        # Generate structured key for agent consumption
        agent_key = GitHubWebhookETL.generate_key(webhook_data)
        
        # Store agent-friendly data with longer TTL
        story_ttl = int(os.getenv('EH_STORY_TTL', '2592000'))  # 30 days default
        await redis.set(agent_key, agent_data, ex=story_ttl)
        
        # Add to event queue for agent processing
        queue_item = {
            'eventType': x_github_event,
            'deliveryId': x_github_delivery,
            'agentKey': agent_key,
            'rawKey': raw_key,
            'timestamp': datetime.utcnow().isoformat(),
            'repository': agent_data.get('repository', {}),
            'summary': agent_data.get('summary', 'GitHub event')
        }
        
        await redis.lpush('github:events:queue', queue_item)
        
        # Limit queue size (keep last 1000 events)
        await redis.ltrim('github:events:queue', 0, 999)
        
        return {
            'message': 'GitHub webhook processed successfully with agent enhancements',
            'eventType': x_github_event,
            'deliveryId': x_github_delivery,
            'agentKey': agent_key,
            'rawKey': raw_key,
            'agentFriendly': True,
            'summary': agent_data.get('summary'),
            'processing': {
                'webhookReceived': webhook_data['received_at'],
                'agentDataGenerated': True,
                'queuedForAgents': True
            }
        }
        
    except HTTPException:
        raise
    except Exception as error:
        # Log error but don't expose internals
        print(f"GitHub webhook processing error: {str(error)}")
        raise HTTPException(status_code=500, detail="Internal webhook processing error")

def _verify_webhook_signature(body: bytes, signature: Optional[str]) -> bool:
    """Verify GitHub webhook signature with enhanced security"""
    if not signature:
        # If no signature provided, check if webhook secret is configured
        webhook_secret = os.getenv('GITHUB_WEBHOOK_SECRET')
        if webhook_secret:
            return False  # Signature required when secret is configured
        else:
            return True  # Allow unsigned requests when no secret configured
    
    webhook_secret = os.getenv('GITHUB_WEBHOOK_SECRET')
    if not webhook_secret:
        return False  # Signature provided but no secret configured
    
    # Extract signature hash
    if not signature.startswith('sha256='):
        return False
    
    signature_hash = signature[7:]  # Remove 'sha256=' prefix
    
    # Calculate expected signature
    expected = hmac.new(
        webhook_secret.encode('utf-8'),
        body,
        hashlib.sha256
    ).hexdigest()
    
    # Secure comparison to prevent timing attacks
    return hmac.compare_digest(signature_hash, expected)
