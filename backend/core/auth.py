"""Authentication and Token Verification for AutoCFO Backend.

Provides:
- PBKDF2-HMAC-SHA256 password hashing and verification
- HS256 JWT access token issuance and verification
- FastAPI dependency `get_current_user` and backward-compatible alias `verify_clerk_token`
- Graceful demo fallback for unauthenticated development testing
"""

import hashlib
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt

logger = logging.getLogger("autocfo.auth")

# Security bearer scheme
security = HTTPBearer(auto_error=False)

# JWT Configuration
JWT_SECRET = os.getenv(
    "JWT_SECRET",
    "autocfo-enterprise-cfo-super-secure-production-jwt-token-key-2026-v1",
)
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = int(os.getenv("ACCESS_TOKEN_EXPIRE_DAYS", "7"))

# Toggle verification strictness
AUTH_STRICT_MODE = os.getenv("AUTH_STRICT_MODE", "false").lower() in ("true", "1")


def hash_password(password: str) -> str:
    """Hash a password using PBKDF2-HMAC-SHA256 with a unique random salt."""
    salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100000,
    )
    return f"{salt}${key.hex()}"


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against its PBKDF2-HMAC-SHA256 hash."""
    try:
        salt, key = hashed_password.split("$", 1)
        test_key = hashlib.pbkdf2_hmac(
            "sha256",
            plain_password.encode("utf-8"),
            salt.encode("utf-8"),
            100000,
        )
        return secrets.compare_digest(test_key.hex(), key)
    except Exception as exc:
        logger.warning("Password verification failure: %s", exc)
        return False


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token containing user claims."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)

    to_encode.update({
        "exp": expire,
        "iat": datetime.now(timezone.utc),
    })
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """Decode and validate a JWT access token."""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.PyJWTError as exc:
        logger.warning("JWT decode error: %s", exc)
        return None


def get_user_id(current_user: Optional[Dict[str, Any]]) -> int:
    """Extract integer user_id safely from claims dict, defaulting to 1."""
    if not current_user:
        return 1
    uid = current_user.get("user_id") or current_user.get("id")
    if uid is not None:
        try:
            return int(uid)
        except (ValueError, TypeError):
            pass
    sub = current_user.get("sub")
    if sub is not None and str(sub).isdigit():
        return int(sub)
    return 1


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> Dict[str, Any]:
    """Verify incoming JWT Bearer Token and return user claims.

    Args:
        credentials: The Bearer token extracted from the Authorization header.

    Returns:
        Dict representing decoded user claims (e.g. sub, email, full_name, country, role, user_id, id).

    Raises:
        HTTPException: 401 Unauthorized if token is invalid or missing in strict mode.
    """
    # 1. If credentials missing:
    if not credentials or not credentials.credentials:
        if not AUTH_STRICT_MODE:
            return {
                "sub": "1",
                "id": 1,
                "user_id": 1,
                "email": "cfo@synaptifi.com",
                "full_name": "Chief Financial Officer",
                "country": "United States",
                "role": "cfo_admin",
                "auth_provider": "local",
                "is_demo_session": True,
            }
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials

    # 2. Decode and verify JWT
    payload = decode_access_token(token)
    if payload is None:
        if AUTH_STRICT_MODE:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired access token",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return {
            "sub": "1",
            "id": 1,
            "user_id": 1,
            "email": "cfo@synaptifi.com",
            "full_name": "Chief Financial Officer",
            "country": "United States",
            "role": "cfo_admin",
            "auth_provider": "local",
            "is_demo_session": True,
        }

    # Ensure user_id and id integer fields are populated
    uid = payload.get("user_id") or payload.get("id")
    if uid is not None:
        try:
            uid_int = int(uid)
            payload["id"] = uid_int
            payload["user_id"] = uid_int
        except (ValueError, TypeError):
            pass
    elif "sub" in payload and str(payload["sub"]).isdigit():
        uid_int = int(payload["sub"])
        payload["id"] = uid_int
        payload["user_id"] = uid_int

    return payload


# Backward-compatible alias for existing endpoints
verify_clerk_token = get_current_user
