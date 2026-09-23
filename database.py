"""Database configuration and session management for AutoCFO.

Provides asynchronous PostgreSQL connection using SQLAlchemy 2.0+ and asyncpg,
with connection pooling, environment-based configuration, and session lifecycle management.
"""

import os
import sys
from typing import AsyncGenerator
from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

load_dotenv()

# PostgreSQL async connection URL (default to local Docker/Postgres instance)
DEFAULT_DB_URL = "postgresql+asyncpg://postgres:postgres@localhost:5432/autocfo"
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_DB_URL)

# Normalization: ensure the URL uses the asyncpg driver for PostgreSQL
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+asyncpg://", 1)
elif DATABASE_URL.startswith("postgresql://") and "+asyncpg" not in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)

SQL_ECHO = os.getenv("SQL_ECHO", "false").lower() in ("true", "1", "yes")

# Configure engine arguments based on driver and environment
engine_kwargs = {
    "echo": SQL_ECHO,
    "future": True,
}

# If testing (e.g. pytest) or requested via env, use NullPool to prevent event-loop conflicts
is_testing = os.getenv("TESTING", "false").lower() in ("true", "1") or "pytest" in sys.modules

# HARD SAFETY GUARANTEE: Never let test suites wipe or touch the live 'autocfo' database!
if is_testing:
    test_url = os.getenv("TEST_DATABASE_URL")
    if test_url:
        DATABASE_URL = test_url
    elif "autocfo" in DATABASE_URL and not DATABASE_URL.endswith("autocfo_test"):
        DATABASE_URL = DATABASE_URL.rsplit("/", 1)[0] + "/autocfo_test"

# Re-normalize driver for asyncpg
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+asyncpg://", 1)
elif DATABASE_URL.startswith("postgresql://") and "+asyncpg" not in DATABASE_URL:
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)

if "sqlite" in DATABASE_URL:
    engine_kwargs["connect_args"] = {"check_same_thread": False}
elif is_testing:
    engine_kwargs["poolclass"] = NullPool
else:
    # PostgreSQL connection pool settings for production stability
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_size"] = int(os.getenv("DB_POOL_SIZE", "10"))
    engine_kwargs["max_overflow"] = int(os.getenv("DB_MAX_OVERFLOW", "20"))

engine = create_async_engine(DATABASE_URL, **engine_kwargs)


# Async session factory
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


class Base(DeclarativeBase):
    """Base declarative class for all SQLAlchemy ORM models."""
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency yielding an async database session.

    Ensures rollback on exceptions and proper cleanup after request completion.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


from sqlalchemy import text

async def init_db() -> None:
    """Initialize database schemas and create tables if they do not exist."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Safe migration for new columns and multi-tenant user isolation
        try:
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS vendor_email VARCHAR(255);"))
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS draft_email_content TEXT;"))
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS matched_ledger_ids TEXT;"))
            
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(100);"))
            await conn.execute(text("ALTER TABLE bank_ledger ADD COLUMN IF NOT EXISTS reference_id VARCHAR(100);"))
            
            # Add user_id column to tables if not present
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;"))
            await conn.execute(text("ALTER TABLE bank_ledger ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;"))
            await conn.execute(text("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;"))
            await conn.execute(text("ALTER TABLE reminders ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;"))

            # Create indexes for high-performance tenant queries
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_invoices_user_id ON invoices(user_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_bank_ledger_user_id ON bank_ledger(user_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_transactions_user_id ON transactions(user_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reminders_user_id ON reminders(user_id);"))

            # Razorpay subscriptions and tenancy migration
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS razorpay_customer_id VARCHAR(100);"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS razorpay_subscription_id VARCHAR(100);"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS current_plan_id VARCHAR(50) DEFAULT 'trial';"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(50) DEFAULT 'trialing';"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS trial_started_at TIMESTAMP WITH TIME ZONE;"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP WITH TIME ZONE;"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_current_period_end TIMESTAMP WITH TIME ZONE;"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_razorpay_customer ON users(razorpay_customer_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_razorpay_subscription ON users(razorpay_subscription_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_plan_status ON users(current_plan_id, subscription_status);"))

            # Multi-company and Stripe subscriptions migration
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(100);"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(100);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_stripe_customer ON users(stripe_customer_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_stripe_subscription ON users(stripe_subscription_id);"))

            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;"))
            await conn.execute(text("ALTER TABLE bank_ledger ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;"))
            await conn.execute(text("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;"))
            await conn.execute(text("ALTER TABLE reminders ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;"))

            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_invoices_company_id ON invoices(company_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_bank_ledger_company_id ON bank_ledger(company_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_transactions_company_id ON transactions(company_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_reminders_company_id ON reminders(company_id);"))

            # Ensure default values on existing users
            await conn.execute(text("UPDATE users SET current_plan_id = 'trial' WHERE current_plan_id IS NULL;"))
            await conn.execute(text("UPDATE users SET subscription_status = 'trialing' WHERE subscription_status IS NULL;"))

            # Backfill existing legacy records to user 1 (default admin CFO)
            await conn.execute(text("UPDATE invoices SET user_id = 1 WHERE user_id IS NULL;"))
            await conn.execute(text("UPDATE bank_ledger SET user_id = 1 WHERE user_id IS NULL;"))
            await conn.execute(text("UPDATE transactions SET user_id = 1 WHERE user_id IS NULL;"))
            await conn.execute(text("UPDATE reminders SET user_id = 1 WHERE user_id IS NULL;"))
        except Exception as exc:
            import logging
            logging.getLogger("autocfo.database").warning("Database migration non-fatal warning: %s", exc)


async def close_db() -> None:
    """Dispose database engine connections gracefully."""
    await engine.dispose()
