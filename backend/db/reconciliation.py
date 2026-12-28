"""Only public corporate facts are shared. Payments belong to the linked ledger and invoice."""
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from backend.db.database import Base


class PaymentAllocation(Base):
    __tablename__ = "payment_allocations"

    ledger_id: Mapped[int] = mapped_column(ForeignKey("bank_ledger.id", ondelete="CASCADE"), primary_key=True)
    invoice_id: Mapped[int] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), primary_key=True)
    amount_cents: Mapped[int] = mapped_column(BigInteger)
    fee_cents: Mapped[int] = mapped_column(BigInteger, default=0, server_default='0')
    phase: Mapped[str] = mapped_column(String(40))
    evidence: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class CorporateRelationship(Base):
    __tablename__ = "global_vendor_relationships"

    subsidiary: Mapped[str] = mapped_column(String(180), primary_key=True)
    parent: Mapped[str] = mapped_column(String(180), primary_key=True)
    source_url: Mapped[str] = mapped_column(Text)
    verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class ReconciliationRun(Base):
    """Tenant-scoped task state, readable across API workers and restarts."""
    __tablename__ = "reconciliation_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(index=True)
    company_id: Mapped[int | None]
    status: Mapped[str] = mapped_column(String(24))
    phase: Mapped[str] = mapped_column(String(100))
    settings: Mapped[str] = mapped_column(Text)
    result: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
