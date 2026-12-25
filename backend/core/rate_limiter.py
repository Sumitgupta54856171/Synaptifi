"""backend/core/rate_limiter.py - Centralized rate limiting configuration using slowapi."""

import os
import sys
from fastapi import Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

# Check if running in a test suite or disabled via env
is_testing = (
    os.getenv("TESTING", "false").lower() in ("true", "1")
    or "pytest" in sys.modules
    or os.getenv("RATE_LIMIT_ENABLED", "true").lower() in ("false", "0")
)

# Initialize Limiter using client IP
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["120/minute"],
    enabled=not is_testing,
)

# Standard rate limit thresholds
AUTH_RATE_LIMIT = "10/minute"
UPLOAD_RATE_LIMIT = "20/minute"
AI_RATE_LIMIT = "30/minute"


async def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    """Standardized JSON response for RateLimitExceeded (HTTP 429 Too Many Requests)."""
    return JSONResponse(
        status_code=429,
        content={
            "error": "Too Many Requests",
            "detail": f"Rate limit exceeded: {exc.detail}. Please slow down your requests.",
        },
        headers={"Retry-After": "60"},
    )
