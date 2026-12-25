"""SQLAlchemy ORM models for AutoCFO: Invoice and BankLedger."""

from datetime import date, datetime
from enum import Enum
from typing import Optional
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.db.database import Base


class InvoiceStatus(str, Enum):
    """Permitted statuses for an Invoice."""
    PENDING = "pending"
    PAID = "paid"
    EXCEPTION_HUMAN_REVIEW = "exception_human_review"
    REJECTED = "rejected"
    PARTIAL_PAYMENT = "partial_payment"


class Invoice(Base):
    """Represents a vendor invoice in the AutoCFO system."""

    __tablename__ = "invoices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    invoice_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    vendor_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    invoice_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    ai_reconciliation_scheduled: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    payment_terms_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    reconciliation_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(
        String(50),
        default=InvoiceStatus.PENDING.value,
        nullable=False,
        index=True,
    )
    # Vendor communication & reminder tracking fields
    vendor_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    draft_email_content: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reminder_sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    vendor_reminder_sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Production audit fields
    matched_ledger_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("bank_ledger.id", ondelete="SET NULL"),
        nullable=True,
    )
    matched_ledger_ids: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reasoning: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    resolution_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # User and company tenancy isolation
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    company_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Tax system fields
    tax_applied: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)

    # Split agent tracking fields
    split_agent_checked: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False, index=True)
    split_agent_fee_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    split_agent_fee_ceiling: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    split_agent_instructions: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # Relationships
    user: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[user_id],
        lazy="selectin",
    )
    company: Mapped[Optional["Company"]] = relationship(
        "Company",
        foreign_keys=[company_id],
        lazy="selectin",
    )
    matched_ledger: Mapped[Optional["BankLedger"]] = relationship(
        "BankLedger",
        foreign_keys=[matched_ledger_id],
        lazy="selectin",
        post_update=True,
    )
    tax_details: Mapped[Optional["InvoiceTax"]] = relationship(
        "InvoiceTax",
        back_populates="invoice",
        uselist=False,
        lazy="selectin",
        cascade="all, delete-orphan",
    )

    def __repr__(self) -> str:
        return f"<Invoice(id={self.id}, vendor='{self.vendor_name}', amount={self.amount}, status='{self.status}', tax_applied={self.tax_applied}, user_id={self.user_id}, company_id={self.company_id})>"


class InvoiceTax(Base):
    """Represents tax breakdown details for an invoice (subtotal, tax_amount, total, tax_type, tax_rate)."""

    __tablename__ = "invoice_taxes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    invoice_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("invoices.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    subtotal: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    tax_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    total: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    tax_type: Mapped[str] = mapped_column(String(50), nullable=False, default="GST")
    tax_rate: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    invoice: Mapped["Invoice"] = relationship(
        "Invoice",
        back_populates="tax_details",
    )

    def __repr__(self) -> str:
        return f"<InvoiceTax(id={self.id}, invoice_id={self.invoice_id}, subtotal={self.subtotal}, tax_amount={self.tax_amount}, total={self.total}, tax_type='{self.tax_type}', tax_rate={self.tax_rate}%)>"


class BankLedger(Base):
    """Represents a bank transaction record in the ledger."""

    __tablename__ = "bank_ledger"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    reference_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    transaction_date: Mapped[date] = mapped_column(Date, nullable=False)
    received_amount: Mapped[float] = mapped_column(Float, nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False)
    ai_brand_extraction: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    # Production audit fields
    is_matched: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    split_agent_checked: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False, index=True)
    matched_invoice_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("invoices.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # User and company tenancy isolation
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    company_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Relationships
    user: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[user_id],
        lazy="selectin",
    )
    company: Mapped[Optional["Company"]] = relationship(
        "Company",
        foreign_keys=[company_id],
        lazy="selectin",
    )
    matched_invoice: Mapped[Optional["Invoice"]] = relationship(
        "Invoice",
        foreign_keys=[matched_invoice_id],
        lazy="selectin",
        post_update=True,
    )

    def __repr__(self) -> str:
        return f"<BankLedger(id={self.id}, amount={self.received_amount}, desc='{self.description}', is_matched={self.is_matched}, user_id={self.user_id}, company_id={self.company_id})>"


class TransactionStatus(str, Enum):
    """Permitted statuses for a transaction in duplicate review."""
    PENDING = "pending"
    NEEDS_HUMAN_REVIEW = "needs_human_review"
    AUTO_RECONCILED = "auto_reconciled"
    DUPLICATE_REJECTED = "duplicate_rejected"


class Transaction(Base):
    """Represents a transaction record evaluated for duplicate payments."""

    __tablename__ = "transactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    vendor_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    status: Mapped[str] = mapped_column(
        String(50),
        default=TransactionStatus.PENDING.value,
        nullable=False,
        index=True,
    )
    confidence_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # User and company tenancy isolation
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    company_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Relationships
    user: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[user_id],
        lazy="selectin",
    )
    company: Mapped[Optional["Company"]] = relationship(
        "Company",
        foreign_keys=[company_id],
        lazy="selectin",
    )

    __table_args__ = (
        Index("ix_transactions_status_date", "status", "date"),
    )

    def __repr__(self) -> str:
        return f"<Transaction(id={self.id}, vendor='{self.vendor_name}', amount={self.amount}, status='{self.status}', user_id={self.user_id}, company_id={self.company_id})>"


class User(Base):
    """User account model for AutoCFO authentication, tenancy, and Razorpay subscriptions."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)  # Nullable for OAuth users
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    country: Mapped[str] = mapped_column(String(100), nullable=False, default="United States")
    auth_provider: Mapped[str] = mapped_column(String(50), default="local", nullable=False)  # local, google, github
    role: Mapped[str] = mapped_column(String(50), default="cfo_admin", nullable=False)
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    # Razorpay Billing & Subscription attributes
    razorpay_customer_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    razorpay_subscription_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)

    # Stripe Billing & Subscription attributes
    stripe_customer_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    stripe_subscription_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)

    current_plan_id: Mapped[str] = mapped_column(String(50), default="trial", nullable=False, index=True)  # trial, starter, pro, business, enterprise
    subscription_status: Mapped[str] = mapped_column(String(50), default="trialing", nullable=False, index=True)  # trialing, active, halted, cancelled, expired, past_due
    trial_started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    trial_ends_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    subscription_current_period_end: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Split reconciliation automated approval preferences
    split_auto_accept_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    split_auto_accept_amount: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    # Partial reconciliation automated approval preferences
    partial_auto_accept_pct: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    partial_auto_accept_amount: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    # Relationships
    usage_trackers: Mapped[list["UsageTracker"]] = relationship(
        "UsageTracker",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return (
            f"<User(id={self.id}, email='{self.email}', plan='{self.current_plan_id}', "
            f"status='{self.subscription_status}', rzp_sub='{self.razorpay_subscription_id}')>"
        )


class Reminder(Base):
    """Payment and invoice generation reminder model."""

    __tablename__ = "reminders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    user_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="payment_due", nullable=False)  # payment_due, invoice_generation, audit, custom
    vendor_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    invoice_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    amount: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    remind_date: Mapped[str] = mapped_column(String(50), nullable=False)  # YYYY-MM-DD
    frequency: Mapped[str] = mapped_column(String(50), default="once", nullable=False)  # once, daily, every_48h, weekly
    status: Mapped[str] = mapped_column(String(50), default="active", nullable=False)  # active, completed, snoozed
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    last_sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # User and company tenancy isolation
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    company_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    user: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[user_id],
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<Reminder(id={self.id}, title='{self.title}', email='{self.user_email}', status='{self.status}', user_id={self.user_id})>"


class UsageTracker(Base):
    """Tracks invoice processing usage per user and billing cycle."""

    __tablename__ = "usage_trackers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    plan_id: Mapped[str] = mapped_column(String(50), default="trial", nullable=False)
    billing_cycle_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    billing_cycle_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    invoices_processed_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    invoices_limit: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    user: Mapped["User"] = relationship(
        "User",
        back_populates="usage_trackers",
        foreign_keys=[user_id],
        lazy="selectin",
    )

    __table_args__ = (
        Index("ix_usage_trackers_user_cycle", "user_id", "billing_cycle_start", "billing_cycle_end"),
    )

    def is_limit_reached(self) -> bool:
        """Check if monthly/trial invoice limit has been reached."""
        return self.invoices_processed_count >= self.invoices_limit

    def remaining_invoices(self) -> int:
        """Return the number of remaining invoices in current cycle."""
        return max(0, self.invoices_limit - self.invoices_processed_count)

    def __repr__(self) -> str:
        return (
            f"<UsageTracker(id={self.id}, user_id={self.user_id}, plan='{self.plan_id}', "
            f"usage={self.invoices_processed_count}/{self.invoices_limit})>"
        )


class SupportTicket(Base):
    """Customer support ticket with attachment, 24-48h SLA response deadline, and AI support agent integration."""

    __tablename__ = "support_tickets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    ticket_number: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_email: Mapped[str] = mapped_column(String(255), nullable=False)
    subject: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="general", nullable=False)
    priority: Mapped[str] = mapped_column(String(50), default="medium", nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    attachment_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    attachment_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="open", nullable=False)
    expected_sla_hours: Mapped[int] = mapped_column(Integer, default=48, nullable=False)
    sla_deadline: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ai_response: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    human_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    user: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[user_id],
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return (
            f"<SupportTicket(id={self.id}, number='{self.ticket_number}', user_id={self.user_id}, "
            f"category='{self.category}', priority='{self.priority}', status='{self.status}')>"
        )


# ============================================================================
# MULTI-COMPANY, TEAM, RBAC & BUSINESS ARCHITECTURE MODELS
# ============================================================================

class Organization(Base):
    """Top-level account container that holds subscription entitlements and legal entity companies."""

    __tablename__ = "organizations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    owner_user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    current_plan_id: Mapped[str] = mapped_column(String(50), default="business", nullable=False, index=True)
    max_companies: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    max_seats: Mapped[int] = mapped_column(Integer, default=20, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    owner: Mapped["User"] = relationship(
        "User",
        foreign_keys=[owner_user_id],
        lazy="selectin",
    )
    companies: Mapped[list["Company"]] = relationship(
        "Company",
        back_populates="organization",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    members: Mapped[list["OrganizationMember"]] = relationship(
        "OrganizationMember",
        back_populates="organization",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<Organization(id={self.id}, name='{self.name}', plan='{self.current_plan_id}')>"


class Company(Base):
    """Represents an independent legal entity/subsidiary under an Organization."""

    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    legal_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    tax_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    currency: Mapped[str] = mapped_column(String(10), default="USD", nullable=False)
    country: Mapped[str] = mapped_column(String(100), default="United States", nullable=False)
    fiscal_year_start: Mapped[str] = mapped_column(String(10), default="01-01", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    organization: Mapped["Organization"] = relationship(
        "Organization",
        back_populates="companies",
        foreign_keys=[organization_id],
        lazy="selectin",
    )
    memberships: Mapped[list["CompanyMembership"]] = relationship(
        "CompanyMembership",
        back_populates="company",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<Company(id={self.id}, name='{self.name}', org_id={self.organization_id})>"


class OrganizationMember(Base):
    """Membership mapping between a User and an Organization."""

    __tablename__ = "organization_members"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relationships
    organization: Mapped["Organization"] = relationship(
        "Organization",
        back_populates="members",
        foreign_keys=[organization_id],
        lazy="selectin",
    )
    user: Mapped["User"] = relationship(
        "User",
        foreign_keys=[user_id],
        lazy="selectin",
    )

    __table_args__ = (
        UniqueConstraint("organization_id", "user_id", name="uq_org_member"),
    )

    def __repr__(self) -> str:
        return f"<OrganizationMember(org_id={self.organization_id}, user_id={self.user_id})>"


class Permission(Base):
    """Granular permission definition within the RBAC system."""

    __tablename__ = "permissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, index=True)

    def __repr__(self) -> str:
        return f"<Permission(key='{self.key}', category='{self.category}')>"


class Role(Base):
    """Role definition (System or Custom) within an Organization."""

    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    organization_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<Role(id={self.id}, code='{self.code}', is_system={self.is_system})>"


class RolePermission(Base):
    """Association between Roles and Granular Permissions."""

    __tablename__ = "role_permissions"

    role_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("roles.id", ondelete="CASCADE"),
        primary_key=True,
    )
    permission_key: Mapped[str] = mapped_column(
        String(100),
        ForeignKey("permissions.key", ondelete="CASCADE"),
        primary_key=True,
    )

    def __repr__(self) -> str:
        return f"<RolePermission(role_id={self.role_id}, perm='{self.permission_key}')>"


class CompanyMembership(Base):
    """User membership in a specific legal entity Company with an assigned Role."""

    __tablename__ = "company_memberships"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("roles.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    company: Mapped["Company"] = relationship(
        "Company",
        back_populates="memberships",
        foreign_keys=[company_id],
        lazy="selectin",
    )
    user: Mapped["User"] = relationship(
        "User",
        foreign_keys=[user_id],
        lazy="selectin",
    )
    role: Mapped["Role"] = relationship(
        "Role",
        foreign_keys=[role_id],
        lazy="selectin",
    )

    __table_args__ = (
        UniqueConstraint("company_id", "user_id", name="uq_company_membership"),
    )

    def __repr__(self) -> str:
        return f"<CompanyMembership(company_id={self.company_id}, user_id={self.user_id}, role_id={self.role_id})>"


class Invitation(Base):
    """Invitations issued to prospective team members with role and company scopes."""

    __tablename__ = "invitations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    company_ids: Mapped[str] = mapped_column(Text, nullable=False)  # JSON array of company IDs
    role_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("roles.id", ondelete="RESTRICT"),
        nullable=False,
    )
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    token: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False, index=True)  # pending, accepted, expired, revoked
    invited_by_user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relationships
    role: Mapped["Role"] = relationship("Role", foreign_keys=[role_id], lazy="selectin")

    def __repr__(self) -> str:
        return f"<Invitation(id={self.id}, email='{self.email}', status='{self.status}')>"


class AuditLog(Base):
    """Immutable, append-only audit trail logging all financial & security actions."""

    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    organization_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    company_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    resource_type: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    resource_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True,
    )

    def __repr__(self) -> str:
        return f"<AuditLog(id={self.id}, action='{self.action}', resource='{self.resource_type}')>"


class ApiKey(Base):
    """API Keys for external ERP/Accounting integration."""

    __tablename__ = "api_keys"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    key_prefix: Mapped[str] = mapped_column(String(16), nullable=False)
    hashed_key: Mapped[str] = mapped_column(String(255), nullable=False)
    scopes: Mapped[str] = mapped_column(Text, default="read,write", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<ApiKey(id={self.id}, name='{self.name}', prefix='{self.key_prefix}')>"


class WebhookEndpoint(Base):
    """Customer-configured webhook destination endpoints."""

    __tablename__ = "webhook_endpoints"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    company_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    url: Mapped[str] = mapped_column(String(500), nullable=False)
    secret: Mapped[str] = mapped_column(String(100), nullable=False)
    events: Mapped[str] = mapped_column(Text, default="*", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<WebhookEndpoint(id={self.id}, url='{self.url}', active={self.is_active})>"


class StripeProcessedEvent(Base):
    """Idempotency tracking table to prevent double-processing of Stripe webhook events."""

    __tablename__ = "stripe_processed_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    stripe_event_id: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)
    processed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<StripeProcessedEvent(event_id='{self.stripe_event_id}', type='{self.event_type}')>"


class Vendor(Base):
    """Trusted/registered vendor profiles for bank verification, domain validation, and fraud detection."""

    __tablename__ = "vendors"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    normalized_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    official_domain: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    official_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    bank_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    bank_account_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    bank_routing_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    bank_iban: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    bank_swift: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    tax_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    physical_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_po_box: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    historical_avg_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    historical_invoice_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_trusted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    company_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<Vendor(id={self.id}, name='{self.name}', domain='{self.official_domain}', bank_acc='{self.bank_account_number}')>"


class FraudDetectionRecord(Base):
    """Persistent audit log of evaluated invoices, detected fraud signals, and resolution states."""

    __tablename__ = "fraud_detection_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    invoice_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    vendor_name: Mapped[str] = mapped_column(String(255), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    invoice_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    due_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    sender_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    sender_domain: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    bank_account_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    bank_routing_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    tax_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    physical_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="clean",
        index=True,
    )  # "clean", "quarantined", "flagged_spoofed_sender", "flagged_ghost_vendor", "flagged_anomaly", "resolved_clean"
    risk_level: Mapped[str] = mapped_column(String(50), nullable=False, default="LOW")
    risk_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    fraud_signals: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    remediation_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    company_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("companies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<FraudDetectionRecord(id={self.id}, vendor='{self.vendor_name}', status='{self.status}', risk='{self.risk_level}')>"


class VendorAssociationHistory(Base):
    """Tracks verified relationships between invoice vendors and bank transaction party names.
    Populated upon human approval (Sigma) in Phase 5, and leveraged by Phase 2 and Phase 4.
    """
    __tablename__ = "vendor_association_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    vendor_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    bank_party_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    ai_brand_extraction: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    verified_by_user_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source_invoice_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    user_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    company_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    def __repr__(self) -> str:
        return f"<VendorAssociationHistory(id={self.id}, vendor='{self.vendor_name}', bank_party='{self.bank_party_name}', brand='{self.ai_brand_extraction}')>"





