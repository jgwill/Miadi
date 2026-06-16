"""
pytest configuration for Miadi Python API tests
"""

import os

import pytest
import httpx
import asyncio
from typing import AsyncGenerator


@pytest.fixture(scope="function")
async def http_client() -> AsyncGenerator[httpx.AsyncClient, None]:
    """Create an HTTP client for testing."""
    async with httpx.AsyncClient(timeout=10.0) as client:
        yield client


@pytest.fixture(scope="session")
def node_base_url() -> str:
    """Base URL for Node.js implementation."""
    return os.environ.get("NODE_BASE_URL", "http://localhost:3335")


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
