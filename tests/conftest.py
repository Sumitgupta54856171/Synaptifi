"""Root pytest configuration and database safety isolation for AutoCFO."""

import os
import sys
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

# 1. Enforce test environment flags BEFORE any application module is imported
os.environ["TESTING"] = "true"

base_db_url = os.environ.get("DATABASE_URL", "postgresql+asyncpg://postgres:Ashish12345687@localhost:5432/autocfo")
if "autocfo" in base_db_url and not base_db_url.endswith("autocfo_test"):
    test_db_url = base_db_url.rsplit("/", 1)[0] + "/autocfo_test"
else:
    test_db_url = base_db_url

os.environ["DATABASE_URL"] = test_db_url
os.environ["TEST_DATABASE_URL"] = test_db_url

import pytest
from backend.db.database import DATABASE_URL, engine

@pytest.fixture(scope="session", autouse=True)
def verify_test_database_safety():
    """Fail-safe check: Abort test suite immediately if connected to production 'autocfo'."""
    if not DATABASE_URL.endswith("autocfo_test") and "sqlite" not in DATABASE_URL:
        raise RuntimeError(
            f"CRITICAL SAFETY VIOLATION: Test suite attempted to run against live database '{DATABASE_URL}'! "
            "Tests must ONLY execute against 'autocfo_test' to protect production/development data."
        )
    print("\n🛡️ [Test Guard] Safe test database verified")


@pytest.fixture
def approve_reconciliation(monkeypatch):
    """Exercise the real graph offline, approving proposed payments but no extra aliases."""
    from backend.reconciliation import ai_review

    async def reply(messages, **kwargs):
        entries = json.loads(messages[1][1])
        decisions = [[entry["index"], "approve" if "payments" in entry else "weak_evidence"]
                     for entry in entries]
        return SimpleNamespace(content=json.dumps({"decisions": decisions}))

    client = SimpleNamespace(ainvoke=AsyncMock(side_effect=reply))
    monkeypatch.setattr(ai_review.llm_provider, "get_fireworks_llm", lambda **kwargs: client)
    return client
