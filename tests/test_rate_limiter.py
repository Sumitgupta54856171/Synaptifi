"""tests/test_rate_limiter.py - Verify SlowAPI rate limiting enforcement."""

import pytest
from httpx import ASGITransport, AsyncClient

from backend.main import app
from backend.core.rate_limiter import limiter


@pytest.mark.asyncio
async def test_rate_limiter_enforcement():
    """Verify that rapidly sending requests beyond the rate limit returns HTTP 429."""
    # Temporarily enable rate limiter specifically for this test
    original_enabled = limiter.enabled
    limiter.enabled = True
    try:
        # Reset limiter storage
        limiter.reset()

        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            statuses = []
            # Send 15 consecutive login attempts (AUTH_RATE_LIMIT is 10/minute)
            for _ in range(15):
                resp = await client.post(
                    "/api/auth/login",
                    json={"email": "test@nonexistent.com", "password": "wrongpassword123"},
                )
                statuses.append(resp.status_code)

            # Check that initial requests were processed (401 invalid creds) and later requests were rate limited (429)
            assert 429 in statuses, f"Expected HTTP 429 in responses, got: {statuses}"
            assert statuses[-1] == 429

            # Verify 429 payload structure
            resp_429 = await client.post(
                "/api/auth/login",
                json={"email": "test@nonexistent.com", "password": "wrongpassword123"},
            )
            assert resp_429.status_code == 429
            data = resp_429.json()
            assert data["error"] == "Too Many Requests"
            assert "Rate limit exceeded" in data["detail"]
    finally:
        limiter.enabled = original_enabled
        limiter.reset()
