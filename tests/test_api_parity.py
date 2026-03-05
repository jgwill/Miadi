"""
Test API parity between Node.js and Python implementations
"""

import pytest
import httpx


class TestApiParity:
    """Test suite for API parity between Node.js and Python implementations."""

    @pytest.mark.asyncio
    async def test_health_endpoints_parity(
        self, http_client: httpx.AsyncClient, node_base_url: str, python_base_url: str
    ):
        """Test that both health endpoints return the same structure."""
        endpoint = "/api/health"
        
        # Make requests to both implementations
        node_response = await http_client.get(f"{node_base_url}{endpoint}")
        python_response = await http_client.get(f"{python_base_url}{endpoint}")
        
        # Both should return 200
        assert node_response.status_code == 200, f"Node.js health returned {node_response.status_code}"
        assert python_response.status_code == 200, f"Python health returned {python_response.status_code}"
        
        # Both should return JSON with status field
        node_data = node_response.json()
        python_data = python_response.json()
        
        assert "status" in node_data, "Node.js health response missing 'status' field"
        assert "status" in python_data, "Python health response missing 'status' field"

    @pytest.mark.asyncio
    async def test_root_endpoints_parity(
        self, http_client: httpx.AsyncClient, node_base_url: str, python_base_url: str
    ):
        """Test that both root endpoints return 200."""
        endpoint = "/"
        
        # Make requests to both implementations
        node_response = await http_client.get(f"{node_base_url}{endpoint}")
        python_response = await http_client.get(f"{python_base_url}{endpoint}")
        
        # Both should return 200
        assert node_response.status_code == 200, f"Node.js root returned {node_response.status_code}"
        assert python_response.status_code == 200, f"Python root returned {python_response.status_code}"

    @pytest.mark.asyncio
    async def test_all_endpoints_parity(
        self, http_client: httpx.AsyncClient, node_base_url: str, python_base_url: str, test_endpoints: list
    ):
        """Test that all specified endpoints have parity between implementations."""
        failed_endpoints = []
        
        for endpoint in test_endpoints:
            try:
                # Make requests to both implementations
                node_response = await http_client.get(f"{node_base_url}{endpoint}")
                python_response = await http_client.get(f"{python_base_url}{endpoint}")
                
                # Check if both return the same status code
                if node_response.status_code != python_response.status_code:
                    failed_endpoints.append({
                        "endpoint": endpoint,
                        "node_status": node_response.status_code,
                        "python_status": python_response.status_code,
                        "error": "Status code mismatch"
                    })
                # Both should return 200 for parity
                elif node_response.status_code != 200 or python_response.status_code != 200:
                    failed_endpoints.append({
                        "endpoint": endpoint,
                        "node_status": node_response.status_code,
                        "python_status": python_response.status_code,
                        "error": "Non-200 status code"
                    })
                    
            except Exception as e:
                failed_endpoints.append({
                    "endpoint": endpoint,
                    "node_status": "ERROR",
                    "python_status": "ERROR", 
                    "error": str(e)
                })
        
        # Assert no endpoints failed
        if failed_endpoints:
            error_msg = "Parity issues found:\n"
            for failed in failed_endpoints:
                error_msg += f"  - {failed['endpoint']}: Node.js {failed['node_status']} vs Python {failed['python_status']} ({failed['error']})\n"
            pytest.fail(error_msg)

    @pytest.mark.asyncio
    async def test_response_structure_consistency(
        self, http_client: httpx.AsyncClient, python_base_url: str
    ):
        """Test that Python API responses have consistent structure."""
        endpoints_to_check = [
            "/api/health",
            "/api/agent-info",
            "/api/mcp/capabilities"
        ]
        
        for endpoint in endpoints_to_check:
            response = await http_client.get(f"{python_base_url}{endpoint}")
            
            # Should return valid JSON
            assert response.status_code == 200, f"{endpoint} returned {response.status_code}"
            
            try:
                data = response.json()
                assert isinstance(data, dict), f"{endpoint} should return a JSON object"
            except Exception as e:
                pytest.fail(f"{endpoint} returned invalid JSON: {e}")

    @pytest.mark.asyncio
    async def test_cors_headers(
        self, http_client: httpx.AsyncClient, python_base_url: str
    ):
        """Test that CORS headers are properly set."""
        response = await http_client.get(f"{python_base_url}/api/health")
        
        assert response.status_code == 200
        
        # Check for CORS headers
        headers = response.headers
        assert "access-control-allow-origin" in headers or "Access-Control-Allow-Origin" in headers, \
            "CORS headers should be present"
