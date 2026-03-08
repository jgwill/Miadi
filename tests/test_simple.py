"""
Simple test suite that verifies basic functionality
"""

import requests
import pytest


class TestSimple:
    """Simple test suite using synchronous requests."""

    def test_python_health_endpoint(self):
        """Test that the Python health endpoint is working."""
        response = requests.get("http://localhost:8000/api/health", timeout=5)
        assert response.status_code == 200
        
        data = response.json()
        assert data["status"] == "healthy"
        assert "timestamp" in data

    def test_python_root_endpoint(self):
        """Test that the Python root endpoint is working."""
        response = requests.get("http://localhost:8000/", timeout=5)
        assert response.status_code == 200
        
        data = response.json()
        assert "message" in data
        assert "version" in data

    def test_basic_endpoints(self):
        """Test basic endpoints return 200."""
        endpoints = [
            "/",
            "/api/health",
            "/api/agent-info",
            "/api/mcp/capabilities"
        ]
        
        for endpoint in endpoints:
            response = requests.get(f"http://localhost:8000{endpoint}", timeout=5)
            assert response.status_code == 200, f"Endpoint {endpoint} returned {response.status_code}"

    def test_json_response_format(self):
        """Test that endpoints return valid JSON."""
        response = requests.get("http://localhost:8000/api/health", timeout=5)
        assert response.status_code == 200
        
        # Should be valid JSON
        data = response.json()
        assert isinstance(data, dict)

    def test_404_handling(self):
        """Test that non-existent endpoints return 404."""
        response = requests.get("http://localhost:8000/api/non-existent", timeout=5)
        assert response.status_code == 404
