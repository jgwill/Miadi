"""
Test basic functionality of the Python API implementation
"""

import pytest
import httpx
import time


class TestBasicFunctionality:
    """Test suite for basic API functionality."""

    @pytest.mark.asyncio
    async def test_server_is_running(self, http_client: httpx.AsyncClient, python_base_url: str):
        """Test that the Python server is running and responsive."""
        response = await http_client.get(f"{python_base_url}/api/health")
        assert response.status_code == 200
        
        data = response.json()
        assert data["status"] == "healthy"
        assert "timestamp" in data

    @pytest.mark.asyncio
    async def test_root_endpoint(self, http_client: httpx.AsyncClient, python_base_url: str):
        """Test the root endpoint returns API information."""
        response = await http_client.get(f"{python_base_url}/")
        assert response.status_code == 200
        
        data = response.json()
        assert "message" in data
        assert "version" in data
        assert "features" in data
        assert isinstance(data["features"], dict)

    @pytest.mark.asyncio
    async def test_api_endpoints_return_200(
        self, http_client: httpx.AsyncClient, python_base_url: str, basic_endpoints: list
    ):
        """Test that basic API endpoints return 200 status."""
        for endpoint in basic_endpoints:
            response = await http_client.get(f"{python_base_url}{endpoint}")
            assert response.status_code == 200, f"Endpoint {endpoint} returned {response.status_code}"

    @pytest.mark.asyncio
    async def test_agent_info_endpoint(self, http_client: httpx.AsyncClient, python_base_url: str):
        """Test the agent-info endpoint."""
        response = await http_client.get(f"{python_base_url}/api/agent-info")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, dict)

    @pytest.mark.asyncio
    async def test_mcp_capabilities_endpoint(self, http_client: httpx.AsyncClient, python_base_url: str):
        """Test the MCP capabilities endpoint."""
        response = await http_client.get(f"{python_base_url}/api/mcp/capabilities")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, dict)

    @pytest.mark.asyncio
    async def test_response_times(self, http_client: httpx.AsyncClient, python_base_url: str):
        """Test that API responses are within acceptable time limits."""
        endpoint = "/api/health"
        response_times = []
        
        # Test 5 requests to get average response time
        for _ in range(5):
            start_time = time.time()
            response = await http_client.get(f"{python_base_url}{endpoint}")
            end_time = time.time()
            
            assert response.status_code == 200
            response_times.append((end_time - start_time) * 1000)  # Convert to milliseconds
        
        avg_response_time = sum(response_times) / len(response_times)
        
        # Response should be under 1000ms on average
        assert avg_response_time < 1000, f"Average response time {avg_response_time:.1f}ms is too slow"

    @pytest.mark.asyncio
    async def test_json_response_format(self, http_client: httpx.AsyncClient, python_base_url: str):
        """Test that all API endpoints return valid JSON."""
        test_endpoints = [
            "/api/health",
            "/api/agent-info",
            "/api/mcp/capabilities"
        ]
        
        for endpoint in test_endpoints:
            response = await http_client.get(f"{python_base_url}{endpoint}")
            assert response.status_code == 200
            
            # Should be valid JSON
            try:
                data = response.json()
                assert isinstance(data, (dict, list)), f"{endpoint} should return JSON object or array"
            except Exception as e:
                pytest.fail(f"{endpoint} returned invalid JSON: {e}")

    @pytest.mark.asyncio
    async def test_error_handling(self, http_client: httpx.AsyncClient, python_base_url: str):
        """Test error handling for non-existent endpoints."""
        response = await http_client.get(f"{python_base_url}/api/non-existent-endpoint")
        
        # Should return 404 for non-existent endpoints
        assert response.status_code == 404
