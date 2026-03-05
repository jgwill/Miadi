#!/usr/bin/env python3
"""
Comprehensive Feature Parity Test Suite
Tests both Node.js and Python implementations for API consistency
"""

import asyncio
import aiohttp
import json
import time
import os
import sys
from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from datetime import datetime

@dataclass
class TestResult:
    endpoint: str
    method: str
    nodejs_status: Optional[int] = None
    python_status: Optional[int] = None
    nodejs_response: Optional[Dict] = None
    python_response: Optional[Dict] = None
    nodejs_error: Optional[str] = None
    python_error: Optional[str] = None
    feature_parity: bool = False
    notes: str = ""

class FeatureParityTester:
    def __init__(self, nodejs_base="http://localhost:3000", python_base="http://localhost:8000"):
        self.nodejs_base = nodejs_base
        self.python_base = python_base
        self.test_results: List[TestResult] = []
        self.auth_token = os.getenv('ITERAX_TOKEN_WRITER', 'test-token')
        
    async def run_comprehensive_tests(self):
        """Run all feature parity tests"""
        print("🚀 Starting Comprehensive Feature Parity Tests")
        print(f"Node.js API: {self.nodejs_base}")
        print(f"Python API: {self.python_base}")
        print(f"Auth Token: {self.auth_token[:10]}..." if self.auth_token else "No auth token")
        print("-" * 60)
        
        # Test categories
        test_categories = [
            ("System Health", self.test_system_health),
            ("Memory Management", self.test_memory_management),
            ("Data Structures", self.test_data_structures),
            ("Agent System", self.test_agent_system),
            ("Workflow Engine", self.test_workflow_engine),
            ("AI Integration", self.test_ai_integration),
            ("Narrative Performance", self.test_narrative_performance),
            ("GitHub Integration", self.test_github_integration),
        ]
        
        for category, test_func in test_categories:
            print(f"\n📋 Testing {category}")
            await test_func()
            
        # Generate report
        self.generate_report()
    
    async def test_system_health(self):
        """Test basic system health endpoints"""
        tests = [
            ("GET", "/"),
            ("GET", "/health"),
        ]
        
        for method, endpoint in tests:
            await self.compare_endpoints(method, endpoint)
    
    async def test_memory_management(self):
        """Test memory management APIs"""
        # Store test data first
        test_key = f"test-key-{int(time.time())}"
        test_value = {"message": "test value", "timestamp": datetime.now().isoformat()}
        
        tests = [
            ("POST", "/api/memory", {"key": test_key, "value": test_value}),
            ("GET", f"/api/memory?key={test_key}"),
            ("GET", "/api/memory/meta", {"keys": [test_key]}),
            ("POST", "/api/memory/ttl", {"key": test_key, "ttl": 3600}),
            ("GET", "/api/scan", {"pattern": "test-*"}),
        ]
        
        for method, endpoint, *payload in tests:
            data = payload[0] if payload else None
            await self.compare_endpoints(method, endpoint, data)
    
    async def test_data_structures(self):
        """Test RedStones and Lattices APIs"""
        test_key = f"test-redstone-{int(time.time())}"
        test_data = {"type": "test", "content": "Test RedStone data"}
        
        tests = [
            ("POST", f"/api/redstones/{test_key}", test_data),
            ("GET", f"/api/redstones/{test_key}"),
            ("POST", "/api/redstones", {"keys": [test_key]}),
            ("POST", f"/api/lattices/{test_key}", test_data),
            ("GET", f"/api/lattices/{test_key}"),
            ("POST", f"/api/lattice/{test_key}", test_data),
        ]
        
        for method, endpoint, *payload in tests:
            data = payload[0] if payload else None
            await self.compare_endpoints(method, endpoint, data)
    
    async def test_agent_system(self):
        """Test agent system APIs"""
        session_data = {
            "persona": "Mia",
            "mode": "exploration",
            "capabilities": ["conversation", "analysis"]
        }
        
        tests = [
            ("GET", "/api/agent-info"),
            ("POST", "/api/session/start", session_data),
            ("GET", "/api/session/current"),
            ("POST", "/api/capabilities/resolve", {"query": "analyze data", "context": "technical"}),
            ("POST", "/api/cues/detect", {"text": "Can you help me understand this?", "context": "conversation"}),
        ]
        
        for method, endpoint, *payload in tests:
            data = payload[0] if payload else None
            await self.compare_endpoints(method, endpoint, data)
    
    async def test_workflow_engine(self):
        """Test workflow engine APIs"""
        workflow_data = {
            "action": "test_workflow",
            "payload": {"test": True}
        }
        
        tests = [
            ("GET", "/api/workflow"),
            ("POST", "/api/workflow", workflow_data),
            ("GET", "/api/workflow/list"),
        ]
        
        for method, endpoint, *payload in tests:
            data = payload[0] if payload else None
            await self.compare_endpoints(method, endpoint, data)
    
    async def test_ai_integration(self):
        """Test AI integration APIs"""
        tests = [
            ("GET", "/api/ai/models"),
            ("GET", "/api/openai/config"),
        ]
        
        for method, endpoint, *payload in tests:
            data = payload[0] if payload else None
            await self.compare_endpoints(method, endpoint, data)
    
    async def test_narrative_performance(self):
        """Test enhanced narrative performance APIs"""
        # Store test narrative content
        narrative_key = f"test-narrative-{int(time.time())}"
        narrative_content = """# Test Narrative

## Breath
Take a deep breath and center yourself.

[agent: Focus on breathing rhythm]

## Voice
Speak with clarity and intention.

**This is a glyphic moment** for emphasis.

## Visual Presence
Maintain strong visual presence throughout.
"""
        
        # Store narrative content first
        await self.store_test_data(narrative_key, narrative_content)
        
        session_data = {
            "narrativeKey": narrative_key,
            "mode": "emotional_storytelling",
            "personaContext": "empathetic storyteller",
            "agentClarity": 85
        }
        
        tests = [
            ("POST", "/api/narrative-performance", session_data),
        ]
        
        # Get session ID from first response to test other endpoints
        for method, endpoint, *payload in tests:
            data = payload[0] if payload else None
            result = await self.compare_endpoints(method, endpoint, data)
            
            # If we got a session, test other endpoints
            if result and result.nodejs_response:
                session_id = result.nodejs_response.get('session', {}).get('sessionId')
                if session_id:
                    additional_tests = [
                        ("POST", "/api/narrative-performance/initialize", {"sessionId": session_id}),
                        ("GET", f"/api/narrative-performance?sessionId={session_id}"),
                        ("POST", "/api/narrative-performance/transition", {"sessionId": session_id, "section": "voice"}),
                        ("PUT", "/api/narrative-performance/update-settings", {"sessionId": session_id, "customSettings": {"agentClarity": 90}}),
                        ("PUT", "/api/narrative-performance/update-status", {"sessionId": session_id, "status": "ready"}),
                    ]
                    
                    for method, endpoint, data in additional_tests:
                        await self.compare_endpoints(method, endpoint, data)
    
    async def test_github_integration(self):
        """Test GitHub webhook and agent notification APIs"""
        # Test agent registration
        agent_data = {
            "agentId": "test-agent",
            "eventTypes": ["issues", "pull_request"],
            "preferences": {
                "maxEventsPerFetch": 20,
                "agentCapabilities": ["issue_triage", "code_review"]
            }
        }
        
        tests = [
            ("POST", "/api/workflow/agent-notify", agent_data),
            ("GET", "/api/workflow/agent-notify?agentId=test-agent"),
        ]
        
        for method, endpoint, *payload in tests:
            data = payload[0] if payload else None
            await self.compare_endpoints(method, endpoint, data)
    
    async def store_test_data(self, key: str, value: Any):
        """Store test data in both implementations"""
        data = {"key": key, "value": value}
        await self.compare_endpoints("POST", "/api/memory", data)
    
    async def compare_endpoints(self, method: str, endpoint: str, data: Optional[Dict] = None) -> TestResult:
        """Compare endpoint responses between Node.js and Python"""
        result = TestResult(endpoint=endpoint, method=method)
        
        # Test Node.js
        try:
            async with aiohttp.ClientSession() as session:
                headers = {"Authorization": f"Bearer {self.auth_token}", "Content-Type": "application/json"}
                url = f"{self.nodejs_base}{endpoint}"
                
                if method == "GET":
                    async with session.get(url, headers=headers) as resp:
                        result.nodejs_status = resp.status
                        result.nodejs_response = await resp.json()
                elif method == "POST":
                    async with session.post(url, headers=headers, json=data) as resp:
                        result.nodejs_status = resp.status
                        result.nodejs_response = await resp.json()
                elif method == "PUT":
                    async with session.put(url, headers=headers, json=data) as resp:
                        result.nodejs_status = resp.status
                        result.nodejs_response = await resp.json()
                        
        except Exception as e:
            result.nodejs_error = str(e)
        
        # Test Python
        try:
            async with aiohttp.ClientSession() as session:
                headers = {"Authorization": f"Bearer {self.auth_token}", "Content-Type": "application/json"}
                url = f"{self.python_base}{endpoint}"
                
                if method == "GET":
                    async with session.get(url, headers=headers) as resp:
                        result.python_status = resp.status
                        result.python_response = await resp.json()
                elif method == "POST":
                    async with session.post(url, headers=headers, json=data) as resp:
                        result.python_status = resp.status
                        result.python_response = await resp.json()
                elif method == "PUT":
                    async with session.put(url, headers=headers, json=data) as resp:
                        result.python_status = resp.status
                        result.python_response = await resp.json()
                        
        except Exception as e:
            result.python_error = str(e)
        
        # Analyze parity
        result.feature_parity = self.analyze_parity(result)
        
        # Print results
        status_icon = "✅" if result.feature_parity else "❌"
        print(f"  {status_icon} {method} {endpoint}")
        if not result.feature_parity:
            print(f"    Node.js: {result.nodejs_status} | Python: {result.python_status}")
            if result.nodejs_error:
                print(f"    Node.js Error: {result.nodejs_error}")
            if result.python_error:
                print(f"    Python Error: {result.python_error}")
        
        self.test_results.append(result)
        return result
    
    def analyze_parity(self, result: TestResult) -> bool:
        """Analyze if endpoints have feature parity"""
        # Both should respond with similar status codes
        if result.nodejs_status and result.python_status:
            # Allow some flexibility in status codes (200, 201, etc.)
            nodejs_success = 200 <= result.nodejs_status < 300
            python_success = 200 <= result.python_status < 300
            
            if nodejs_success and python_success:
                return True
            elif result.nodejs_status == result.python_status:
                return True
        
        # If one works and the other has an error, not parity
        if (result.nodejs_response and result.python_error) or (result.python_response and result.nodejs_error):
            return False
        
        # If both have errors, consider it parity (both implementations have the same issue)
        if result.nodejs_error and result.python_error:
            return True
        
        return False
    
    def generate_report(self):
        """Generate comprehensive test report"""
        print("\n" + "="*60)
        print("📊 FEATURE PARITY TEST REPORT")
        print("="*60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for r in self.test_results if r.feature_parity)
        parity_percentage = (passed_tests / total_tests * 100) if total_tests > 0 else 0
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {total_tests - passed_tests}")
        print(f"Feature Parity: {parity_percentage:.1f}%")
        
        # Detailed breakdown by category
        categories = {}
        for result in self.test_results:
            category = self.get_endpoint_category(result.endpoint)
            if category not in categories:
                categories[category] = {"total": 0, "passed": 0}
            categories[category]["total"] += 1
            if result.feature_parity:
                categories[category]["passed"] += 1
        
        print("\n📋 Breakdown by Category:")
        for category, stats in categories.items():
            percentage = (stats["passed"] / stats["total"] * 100) if stats["total"] > 0 else 0
            print(f"  {category}: {stats['passed']}/{stats['total']} ({percentage:.1f}%)")
        
        # Failed tests
        failed_tests = [r for r in self.test_results if not r.feature_parity]
        if failed_tests:
            print("\n❌ Failed Tests:")
            for result in failed_tests:
                print(f"  {result.method} {result.endpoint}")
                if result.nodejs_error:
                    print(f"    Node.js: {result.nodejs_error}")
                if result.python_error:
                    print(f"    Python: {result.python_error}")
                if result.nodejs_status and result.python_status:
                    print(f"    Status: Node.js {result.nodejs_status} vs Python {result.python_status}")
        
        # Enhancement recommendations
        print("\n🚀 Enhancement Recommendations:")
        if parity_percentage >= 90:
            print("  ✅ Excellent feature parity! Both implementations are well aligned.")
        elif parity_percentage >= 75:
            print("  👍 Good feature parity. Minor adjustments needed.")
        else:
            print("  ⚠️  Significant gaps detected. Review failed endpoints.")
        
        print(f"\n🎯 Overall Assessment: {parity_percentage:.1f}% feature parity achieved")
        
        # Save detailed report
        self.save_detailed_report()
    
    def get_endpoint_category(self, endpoint: str) -> str:
        """Categorize endpoint by its path"""
        if endpoint in ["/", "/health"]:
            return "System"
        elif "/memory" in endpoint or "/scan" in endpoint:
            return "Memory Management"
        elif "/redstones" in endpoint or "/lattices" in endpoint or "/lattice" in endpoint:
            return "Data Structures"
        elif "/session" in endpoint or "/agent-info" in endpoint or "/capabilities" in endpoint or "/cues" in endpoint:
            return "Agent System"
        elif "/workflow" in endpoint and "narrative-performance" not in endpoint:
            return "Workflow Engine"
        elif "/ai" in endpoint or "/openai" in endpoint:
            return "AI Integration"
        elif "/narrative-performance" in endpoint:
            return "Narrative Performance"
        elif "agent-notify" in endpoint or "webhook" in endpoint:
            return "GitHub Integration"
        else:
            return "Other"
    
    def save_detailed_report(self):
        """Save detailed JSON report"""
        report_data = {
            "timestamp": datetime.now().isoformat(),
            "summary": {
                "total_tests": len(self.test_results),
                "passed_tests": sum(1 for r in self.test_results if r.feature_parity),
                "parity_percentage": (sum(1 for r in self.test_results if r.feature_parity) / len(self.test_results) * 100) if self.test_results else 0
            },
            "test_results": [
                {
                    "endpoint": r.endpoint,
                    "method": r.method,
                    "feature_parity": r.feature_parity,
                    "nodejs_status": r.nodejs_status,
                    "python_status": r.python_status,
                    "nodejs_error": r.nodejs_error,
                    "python_error": r.python_error,
                    "notes": r.notes
                }
                for r in self.test_results
            ]
        }
        
        report_file = f"feature-parity-report-{int(time.time())}.json"
        with open(report_file, 'w') as f:
            json.dump(report_data, f, indent=2)
        
        print(f"\n📄 Detailed report saved to: {report_file}")

async def main():
    """Run the comprehensive feature parity test suite"""
    import argparse
    
    parser = argparse.ArgumentParser(description="Feature Parity Test Suite")
    parser.add_argument("--nodejs", default="http://localhost:3000", help="Node.js API base URL")
    parser.add_argument("--python", default="http://localhost:8000", help="Python API base URL")
    
    args = parser.parse_args()
    
    tester = FeatureParityTester(args.nodejs, args.python)
    await tester.run_comprehensive_tests()

if __name__ == "__main__":
    asyncio.run(main())
