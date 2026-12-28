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
from sqlalchemy.engine import make_url

load_dotenv()

# PostgreSQL async connection URL (default to local Docker/Postgres instance)
DEFAULT_DB_URL = "postgresql+asyncpg://postgres:postgres@localhost:5432/autocfo"
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_DB_URL)

# The local Docker worker reaches the host's PostgreSQL via the bridge.
if os.getenv("SYNAPTIFI_DB_HOST") and not os.getenv("TESTING"):
    url = make_url(DATABASE_URL)
    if url.host in {"localhost", "127.0.0.1", "::1"}:
        DATABASE_URL = url.set(host=os.environ["SYNAPTIFI_DB_HOST"]).render_as_string(hide_password=False)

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
    from backend.db import reconciliation  # noqa: F401 - register allocation and cache tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Safe migration for new columns and multi-tenant user isolation
        try:
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS vendor_email VARCHAR(255);"))
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS draft_email_content TEXT;"))
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS matched_ledger_ids TEXT;"))
            
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(100);"))
            await conn.execute(text("ALTER TABLE bank_ledger ADD COLUMN IF NOT EXISTS reference_id VARCHAR(100);"))
            await conn.execute(text("ALTER TABLE bank_ledger ADD COLUMN IF NOT EXISTS ai_brand_extraction VARCHAR(255);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_bank_ledger_ai_brand ON bank_ledger(ai_brand_extraction);"))
            await conn.execute(text("ALTER TABLE vendor_association_history ADD COLUMN IF NOT EXISTS ai_brand_extraction VARCHAR(255);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_vendor_assoc_ai_brand ON vendor_association_history(ai_brand_extraction);"))
            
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

            # Auto-acceptance tolerance limits migration
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS split_auto_accept_pct DOUBLE PRECISION;"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS split_auto_accept_amount DOUBLE PRECISION;"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS partial_auto_accept_pct DOUBLE PRECISION;"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS partial_auto_accept_amount DOUBLE PRECISION;"))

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

            # Tax System migration
            await conn.execute(text("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tax_applied BOOLEAN DEFAULT FALSE;"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_invoices_tax_applied ON invoices(tax_applied);"))
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS invoice_taxes (
                    id SERIAL PRIMARY KEY,
                    invoice_id INTEGER NOT NULL UNIQUE REFERENCES invoices(id) ON DELETE CASCADE,
                    subtotal DOUBLE PRECISION NOT NULL DEFAULT 0.0,
                    tax_amount DOUBLE PRECISION NOT NULL DEFAULT 0.0,
                    total DOUBLE PRECISION NOT NULL DEFAULT 0.0,
                    tax_type VARCHAR(50) NOT NULL DEFAULT 'GST',
                    tax_rate DOUBLE PRECISION NOT NULL DEFAULT 0.0,
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                );
            """))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_invoice_taxes_invoice_id ON invoice_taxes(invoice_id);"))

            # Fraud Detection & Vendor Registry migration
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS vendors (
                    id SERIAL PRIMARY KEY,
                    name VARCHAR(255) NOT NULL,
                    normalized_name VARCHAR(255) NOT NULL,
                    official_domain VARCHAR(255),
                    official_email VARCHAR(255),
                    bank_name VARCHAR(255),
                    bank_account_number VARCHAR(100),
                    bank_routing_number VARCHAR(100),
                    bank_iban VARCHAR(100),
                    bank_swift VARCHAR(100),
                    tax_id VARCHAR(100),
                    physical_address TEXT,
                    is_po_box BOOLEAN NOT NULL DEFAULT FALSE,
                    historical_avg_amount DOUBLE PRECISION NOT NULL DEFAULT 0.0,
                    historical_invoice_count INTEGER NOT NULL DEFAULT 0,
                    is_trusted BOOLEAN NOT NULL DEFAULT TRUE,
                    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                    company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                );
            """))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_vendors_normalized_name ON vendors(normalized_name);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_vendors_user_id ON vendors(user_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_vendors_company_id ON vendors(company_id);"))

            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS fraud_detection_records (
                    id SERIAL PRIMARY KEY,
                    invoice_number VARCHAR(100),
                    vendor_name VARCHAR(255) NOT NULL,
                    amount DOUBLE PRECISION NOT NULL,
                    invoice_date DATE,
                    due_date DATE,
                    sender_email VARCHAR(255),
                    sender_domain VARCHAR(255),
                    bank_account_number VARCHAR(100),
                    bank_routing_number VARCHAR(100),
                    tax_id VARCHAR(100),
                    physical_address TEXT,
                    status VARCHAR(50) NOT NULL DEFAULT 'clean',
                    risk_level VARCHAR(50) NOT NULL DEFAULT 'LOW',
                    risk_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
                    fraud_signals TEXT,
                    reason TEXT,
                    remediation_notes TEXT,
                    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                    company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                );
            """))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_fraud_detection_records_status ON fraud_detection_records(status);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_fraud_detection_records_user_id ON fraud_detection_records(user_id);"))

            # Ensure default values on existing users
            await conn.execute(text("UPDATE users SET current_plan_id = 'trial' WHERE current_plan_id IS NULL;"))
            await conn.execute(text("UPDATE users SET subscription_status = 'trialing' WHERE subscription_status IS NULL;"))

            # Safely backfill legacy records only if an existing user is present
            first_user_res = await conn.execute(text("SELECT id FROM users ORDER BY id ASC LIMIT 1;"))
            first_uid = first_user_res.scalar_one_or_none()
            if first_uid:
                await conn.execute(text(f"UPDATE invoices SET user_id = {first_uid} WHERE user_id IS NULL;"))
                await conn.execute(text(f"UPDATE bank_ledger SET user_id = {first_uid} WHERE user_id IS NULL;"))
                await conn.execute(text(f"UPDATE transactions SET user_id = {first_uid} WHERE user_id IS NULL;"))
                await conn.execute(text(f"UPDATE reminders SET user_id = {first_uid} WHERE user_id IS NULL;"))
        except Exception as exc:
            import logging
            logging.getLogger("autocfo.database").warning("Database migration non-fatal warning: %s", exc)


async def close_db() -> None:
    """Dispose database engine connections gracefully."""
    await engine.dispose()
