#!/usr/bin/env python3
"""
Quick Feature Parity Check
Focused test of key endpoints to identify discrepancies
"""

import asyncio
import aiohttp
import os

class QuickParityChecker:
    def __init__(
        self,
        nodejs_base=os.getenv("NODE_BASE_URL", "http://localhost:3335"),
        python_base=os.getenv("PYTHON_BASE_URL", "http://localhost:8000"),
    ):
        self.nodejs_base = nodejs_base
        self.python_base = python_base
        self.auth_token = os.getenv('ITERAX_TOKEN_WRITER', 'test-token')
        
    async def check_parity(self):
        """Check key endpoints for parity issues"""
        print("🔍 Quick Feature Parity Check")
        print("-" * 40)
        
        # Key endpoints to test
        tests = [
            ("GET", "/api/health", None),
            ("GET", "/", None),
            ("GET", "/api/agent-info", None),
            ("GET", "/api/mcp/capabilities", None),
            ("GET", "/api/github-narrative/narrative-templates", None),
            ("GET", "/api/database-intelligence/three-ways-summary", None),
            ("GET", "/api/spiral-agents/agents/capabilities", None),
        ]
        
        parity_issues = []
        
        for method, endpoint, data in tests:
            nodejs_result = await self.test_endpoint(self.nodejs_base, method, endpoint, data)
            python_result = await self.test_endpoint(self.python_base, method, endpoint, data)
            
            nodejs_status = nodejs_result.get('status') if nodejs_result else 'ERROR'
            python_status = python_result.get('status') if python_result else 'ERROR'
            
            if nodejs_status == python_status:
                status_icon = "✅"
            else:
                status_icon = "❌"
                parity_issues.append({
                    'endpoint': endpoint,
                    'nodejs': nodejs_status,
                    'python': python_status
                })
            
            print(f"  {status_icon} {method} {endpoint} - Node.js: {nodejs_status}, Python: {python_status}")
        
        print(f"\n📊 Parity Summary:")
        print(f"  Total Tests: {len(tests)}")
        print(f"  Issues Found: {len(parity_issues)}")
        print(f"  Parity Level: {((len(tests) - len(parity_issues)) / len(tests) * 100):.1f}%")
        
        if parity_issues:
            print(f"\n❌ Parity Issues:")
            for issue in parity_issues:
                print(f"    {issue['endpoint']}: Node.js {issue['nodejs']} vs Python {issue['python']}")
        else:
            print(f"\n✅ Perfect parity achieved!")
    
    async def test_endpoint(self, base_url, method, endpoint, data):
        """Test a single endpoint"""
        try:
            headers = {"Authorization": f"Bearer {self.auth_token}", "Content-Type": "application/json"}
            url = f"{base_url}{endpoint}"
            
            async with aiohttp.ClientSession() as session:
                if method == "GET":
                    async with session.get(url, headers=headers) as resp:
                        return {'status': resp.status, 'data': await resp.json() if resp.content_type == 'application/json' else None}
                elif method == "POST":
                    async with session.post(url, headers=headers, json=data) as resp:
                        return {'status': resp.status, 'data': await resp.json() if resp.content_type == 'application/json' else None}
                        
        except Exception as e:
            return {'status': 'ERROR', 'error': str(e)}

async def main():
    checker = QuickParityChecker()
    await checker.check_parity()

if __name__ == "__main__":
    asyncio.run(main())
