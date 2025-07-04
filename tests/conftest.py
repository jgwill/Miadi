"""
pytest configuration for Miadi Python API tests
"""

import pytest
import httpx
import asyncio
from typing import AsyncGenerator


@pytest.fixture(scope="session")
def event_loop():
    """Create an instance of the default event loop for the test session."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest.fixture(scope="session")
async def http_client() -> AsyncGenerator[httpx.AsyncClient, None]:
    """Create an HTTP client for testing."""
    async with httpx.AsyncClient(timeout=10.0) as client:
        yield client


@pytest.fixture(scope="session")
def node_base_url() -> str:
    """Base URL for Node.js implementation."""
    return "http://localhost:3333"


@pytest.fixture(scope="session") 
def python_base_url() -> str:
    """Base URL for Python implementation."""
    return "http://localhost:8000"


@pytest.fixture(scope="session")
def test_endpoints() -> list:
    """List of endpoints to test for parity."""
    return [
        "/",
        "/api/health",
        "/api/agent-info",
        "/api/mcp/capabilities",
        "/api/github-narrative/narrative-templates",
        "/api/database-intelligence/three-ways-summary",
        "/api/spiral-agents/agents/capabilities"
    ]


@pytest.fixture(scope="session")
def basic_endpoints() -> list:
    """List of basic endpoints for sanity checks."""
    return [
        "/",
        "/api/health"
    ] 