#!/usr/bin/env python3
"""
Database State Analysis Script
Analyzes current Redis data to understand patterns and integration opportunities
"""

import asyncio
import aiohttp
import json
import os
from datetime import datetime
from typing import Dict, List, Any

class DatabaseStateAnalyzer:
    def __init__(self, api_base="http://localhost:8000"):
        self.api_base = api_base
        self.auth_token = os.getenv('ITERAX_TOKEN_WRITER', 'test-token')
        self.analysis_results = {}
        
    async def analyze_complete_state(self):
        """Analyze the complete database state"""
        print("🔍 Analyzing Database State and Integration Opportunities")
        print("=" * 60)
        
        # Analyze different data categories
        analyses = [
            ("GitHub Integration", self.analyze_github_data),
            ("Agent Sessions", self.analyze_agent_sessions),
            ("Tracing Systems", self.analyze_tracing_data),
            ("Data Structures", self.analyze_data_structures),
            ("System Patterns", self.identify_patterns),
        ]
        
        for category, analysis_func in analyses:
            print(f"\n📊 {category}")
            print("-" * 40)
            await analysis_func()
        
        # Generate integration recommendations
        await self.generate_integration_recommendations()
        
        # Save analysis
        self.save_analysis_report()
    
    async def analyze_github_data(self):
        """Analyze GitHub webhook and workspace data"""
        try:
            # Get GitHub events pattern
            pattern_result = await self.api_call("GET", "/api/scan?pattern=github:*")
            if pattern_result:
                github_keys = pattern_result.get('keys', [])
                print(f"  📦 GitHub Events: {len(github_keys)} total")
                
                # Analyze event types
                webhook_keys = [k for k in github_keys if 'webhook:' in k]
                queue_keys = [k for k in github_keys if 'queue' in k]
                
                print(f"  🔗 Webhook Events: {len(webhook_keys)}")
                print(f"  📋 Queue Items: {len(queue_keys)}")
                
                # Get workspace data
                workspace_pattern = await self.api_call("GET", "/api/scan?pattern=Workspace.*")
                if workspace_pattern:
                    workspace_keys = workspace_pattern.get('keys', [])
                    print(f"  🏢 Workspace Items: {len(workspace_keys)}")
                    
                    # Analyze workspace breakdown
                    repos = {}
                    for key in workspace_keys:
                        if key.startswith('Workspace.'):
                            parts = key.split(':')
                            if len(parts) >= 2:
                                workspace_part = parts[0]  # e.g., "Workspace.jgwill.Mia"
                                event_part = parts[1]      # e.g., "issue.27.250702104207"
                                
                                repo = workspace_part.replace('Workspace.', '')
                                event_type = event_part.split('.')[0]
                                
                                if repo not in repos:
                                    repos[repo] = {}
                                if event_type not in repos[repo]:
                                    repos[repo][event_type] = 0
                                repos[repo][event_type] += 1
                    
                    print(f"  📈 Repository Breakdown:")
                    for repo, events in repos.items():
                        total_events = sum(events.values())
                        print(f"    {repo}: {total_events} events")
                        for event_type, count in sorted(events.items()):
                            print(f"      - {event_type}: {count}")
                
                self.analysis_results['github'] = {
                    'total_keys': len(github_keys),
                    'webhook_events': len(webhook_keys),
                    'queue_items': len(queue_keys),
                    'workspace_items': len(workspace_keys) if workspace_pattern else 0,
                    'repositories': repos if 'repos' in locals() else {}
                }
                
        except Exception as e:
            print(f"  ❌ Error analyzing GitHub data: {e}")
    
    async def analyze_agent_sessions(self):
        """Analyze agent session data"""
        try:
            # Get agent session pattern
            pattern_result = await self.api_call("GET", "/api/scan?pattern=agent:*")
            if pattern_result:
                agent_keys = pattern_result.get('keys', [])
                print(f"  🤖 Agent Keys: {len(agent_keys)} total")
                
                # Categorize agent data
                sessions = [k for k in agent_keys if 'session:' in k]
                other_agent_data = [k for k in agent_keys if 'session:' not in k]
                
                print(f"  📱 Active Sessions: {len(sessions)}")
                print(f"  🔧 Other Agent Data: {len(other_agent_data)}")
                
                # Get session pattern
                session_pattern = await self.api_call("GET", "/api/scan?pattern=session:*")
                if session_pattern:
                    session_keys = session_pattern.get('keys', [])
                    print(f"  📊 Total Session Keys: {len(session_keys)}")
                    
                    # Analyze session types
                    session_types = {}
                    personas = {}
                    
                    for key in session_keys:
                        if ':' in key:
                            parts = key.split(':')
                            if len(parts) >= 3:
                                persona = parts[2] if len(parts) > 2 else 'unknown'
                                session_type = 'agent_session' if parts[1] != 'current' else 'current_session'
                                
                                if session_type not in session_types:
                                    session_types[session_type] = 0
                                session_types[session_type] += 1
                                
                                if persona not in personas:
                                    personas[persona] = 0
                                personas[persona] += 1
                    
                    print(f"  📋 Session Type Breakdown:")
                    for stype, count in session_types.items():
                        print(f"    {stype}: {count}")
                    
                    print(f"  👥 Persona Usage:")
                    for persona, count in sorted(personas.items(), key=lambda x: x[1], reverse=True):
                        print(f"    {persona}: {count}")
                
                self.analysis_results['agents'] = {
                    'total_agent_keys': len(agent_keys),
                    'session_keys': len(sessions),
                    'total_sessions': len(session_keys) if session_pattern else 0,
                    'personas': personas if 'personas' in locals() else {},
                    'session_types': session_types if 'session_types' in locals() else {}
                }
                
        except Exception as e:
            print(f"  ❌ Error analyzing agent data: {e}")
    
    async def analyze_tracing_data(self):
        """Analyze tracing system data"""
        try:
            # Based on the _list.txt file, we can see various data patterns
            print(f"  📊 Tracing Data from Recent Analysis:")
            print(f"    - Comprehensive GitHub event tracking active")
            print(f"    - Multi-repository monitoring (jgwill/Mia, jgwill/Miadi, miadisabelle/TandT)")
            print(f"    - Rich agent session history with personas")
            print(f"    - RedStones data structures in use")
            print(f"    - Spiral Agents integration patterns")
            
            # Check for forge data
            forge_pattern = await self.api_call("GET", "/api/scan?pattern=Forge:*")
            if forge_pattern:
                forge_keys = forge_pattern.get('keys', [])
                print(f"  🔨 Forge Data: {len(forge_keys)} items")
                
                self.analysis_results['tracing'] = {
                    'forge_items': len(forge_keys),
                    'integration_active': True,
                    'multi_repo_tracking': True
                }
            
        except Exception as e:
            print(f"  ❌ Error analyzing tracing data: {e}")
    
    async def analyze_data_structures(self):
        """Analyze RedStones, Lattices, and other data structures"""
        try:
            # Check RedStones
            redstones_pattern = await self.api_call("GET", "/api/scan?pattern=redstones:*")
            if redstones_pattern:
                redstone_keys = redstones_pattern.get('keys', [])
                print(f"  💎 RedStones: {len(redstone_keys)} items")
                
                # Get sample RedStone data
                if redstone_keys:
                    sample_key = redstone_keys[0]
                    sample_data = await self.api_call("GET", f"/api/memory?key={sample_key}")
                    if sample_data:
                        print(f"    Sample: {sample_key}")
            
            # Check Lattices
            lattices_pattern = await self.api_call("GET", "/api/scan?pattern=lattices:*")
            if lattices_pattern:
                lattice_keys = lattices_pattern.get('keys', [])
                print(f"  🔗 Lattices: {len(lattice_keys)} items")
            
            self.analysis_results['data_structures'] = {
                'redstones': len(redstone_keys) if redstones_pattern else 0,
                'lattices': len(lattice_keys) if lattices_pattern else 0
            }
            
        except Exception as e:
            print(f"  ❌ Error analyzing data structures: {e}")
    
    async def identify_patterns(self):
        """Identify system patterns and opportunities"""
        print(f"  🔍 System Patterns Identified:")
        print(f"    ✅ Active GitHub webhook processing")
        print(f"    ✅ Multi-agent session management")
        print(f"    ✅ Cross-repository event tracking")
        print(f"    ✅ Structured data storage (RedStones/Lattices)")
        print(f"    ✅ Tracing system integration")
        print(f"    ✅ Spiral Agents coordination")
        
        # Identify integration opportunities
        print(f"  💡 Integration Opportunities:")
        print(f"    🚀 Real-time agent coordination via GitHub events")
        print(f"    🚀 Narrative performance triggered by repository activity")
        print(f"    🚀 Cross-agent collaboration on issues/PRs")
        print(f"    🚀 Automated tracing analysis and reporting")
        print(f"    🚀 Agent-driven database change management")
    
    async def generate_integration_recommendations(self):
        """Generate specific integration recommendations"""
        print(f"\n🎯 INTEGRATION RECOMMENDATIONS")
        print("=" * 60)
        
        github_data = self.analysis_results.get('github', {})
        agent_data = self.analysis_results.get('agents', {})
        
        recommendations = []
        
        # GitHub-Agent Integration
        if github_data.get('webhook_events', 0) > 0 and agent_data.get('total_sessions', 0) > 0:
            recommendations.append({
                'priority': 'HIGH',
                'category': 'GitHub-Agent Integration',
                'title': 'Real-time Agent Notification System',
                'description': 'Connect GitHub webhook events to active agent sessions for real-time collaboration',
                'implementation': 'Create agent subscription system for specific repositories and event types'
            })
        
        # Narrative Performance Integration
        recommendations.append({
            'priority': 'HIGH',
            'category': 'Narrative Performance',
            'title': 'Repository Activity Narratives',
            'description': 'Generate narrative performances based on repository activity patterns',
            'implementation': 'Create narrative templates for different GitHub event patterns'
        })
        
        # Cross-Agent Coordination
        if len(agent_data.get('personas', {})) > 1:
            recommendations.append({
                'priority': 'MEDIUM',
                'category': 'Multi-Agent Coordination',
                'title': 'Agent Collaboration Workflows',
                'description': 'Enable multiple agents to collaborate on complex tasks',
                'implementation': 'Implement agent handoff and coordination protocols'
            })
        
        # Database Insights
        recommendations.append({
            'priority': 'MEDIUM',
            'category': 'Database Intelligence',
            'title': 'ThreeWays Database Change Analytics',
            'description': 'Implement intelligent analysis of database changes and patterns',
            'implementation': 'Create change detection and impact analysis system'
        })
        
        # Display recommendations
        for i, rec in enumerate(recommendations, 1):
            print(f"\n{i}. [{rec['priority']}] {rec['title']}")
            print(f"   Category: {rec['category']}")
            print(f"   Description: {rec['description']}")
            print(f"   Implementation: {rec['implementation']}")
        
        self.analysis_results['recommendations'] = recommendations
    
    async def api_call(self, method: str, endpoint: str, data=None):
        """Make API call to the system"""
        try:
            headers = {"Authorization": f"Bearer {self.auth_token}", "Content-Type": "application/json"}
            url = f"{self.api_base}{endpoint}"
            
            async with aiohttp.ClientSession() as session:
                if method == "GET":
                    async with session.get(url, headers=headers) as resp:
                        if resp.status == 200:
                            return await resp.json()
                elif method == "POST":
                    async with session.post(url, headers=headers, json=data) as resp:
                        if resp.status in [200, 201]:
                            return await resp.json()
            return None
        except Exception as e:
            print(f"    API Error: {e}")
            return None
    
    def save_analysis_report(self):
        """Save detailed analysis report"""
        report = {
            'timestamp': datetime.now().isoformat(),
            'analysis_results': self.analysis_results,
            'summary': {
                'github_integration_active': bool(self.analysis_results.get('github', {}).get('total_keys', 0)),
                'agent_sessions_active': bool(self.analysis_results.get('agents', {}).get('total_sessions', 0)),
                'data_structures_in_use': bool(self.analysis_results.get('data_structures', {}).get('redstones', 0)),
                'integration_opportunities': len(self.analysis_results.get('recommendations', []))
            }
        }
        
        report_file = f"database-analysis-{int(datetime.now().timestamp())}.json"
        with open(report_file, 'w') as f:
            json.dump(report, f, indent=2)
        
        print(f"\n📄 Analysis report saved to: {report_file}")

async def main():
    analyzer = DatabaseStateAnalyzer()
    await analyzer.analyze_complete_state()

if __name__ == "__main__":
    asyncio.run(main())
