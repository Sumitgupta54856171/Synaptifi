"""Root pytest configuration and database safety isolation for AutoCFO."""

import os
import sys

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
    print(f"\n🛡️ [Test Guard] Safe test database verified: {DATABASE_URL}")
