"""Pydantic schemas for request validation and response serialization."""

from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator
from backend.db.models import InvoiceStatus


class InvoiceBase(BaseModel):
    vendor_name: str = Field(..., min_length=1, max_length=255, description="Vendor or supplier name")
    invoice_number: Optional[str] = Field(default=None, description="Invoice reference code or number")
    amount: float = Field(..., ge=0, description="Total invoice amount in currency units")
    invoice_date: Optional[date] = Field(default=None, description="Invoice issue date")
    ai_reconciliation_scheduled: bool = Field(default=False, description="Whether this invoice uses payment terms and scheduled AI reconciliation")
    payment_terms_days: Optional[int] = Field(default=None, ge=0, description="Payment terms period in days (e.g. 30 for Net 30)")
    due_date: Optional[date] = Field(default=None, description="Invoice payment due date")
    reconciliation_date: Optional[date] = Field(default=None, description="Reconciliation trigger date (due_date + 1 day)")
    reminder_sent_at: Optional[datetime] = Field(default=None, description="Timestamp of reminder sent to user")
    vendor_reminder_sent_at: Optional[datetime] = Field(default=None, description="Timestamp of overdue reminder sent to vendor")
    vendor_email: Optional[str] = Field(default=None, description="Vendor contact email address")
    user_id: Optional[int] = Field(default=None, description="User ID owner")
    tax_applied: bool = Field(default=False, description="Whether tax is applied to this invoice")

    @model_validator(mode="before")
    @classmethod
    def compute_payment_dates(cls, data: Any) -> Any:
        if isinstance(data, dict):
            is_scheduled = bool(data.get("ai_reconciliation_scheduled"))
            inv_date = data.get("invoice_date")
            due_d = data.get("due_date")

            if isinstance(inv_date, str) and inv_date:
                try:
                    inv_date = datetime.strptime(inv_date[:10], "%Y-%m-%d").date()
                except Exception:
                    pass
            if isinstance(due_d, str) and due_d:
                try:
                    due_d = datetime.strptime(due_d[:10], "%Y-%m-%d").date()
                except Exception:
                    pass

            if is_scheduled:
                raw_terms = data.get("payment_terms_days")
                terms_int = int(raw_terms) if raw_terms is not None and str(raw_terms).isdigit() else 30
                if inv_date and not due_d:
                    due_d = inv_date + timedelta(days=terms_int)
                elif due_d and not inv_date:
                    inv_date = due_d - timedelta(days=terms_int)
                elif not due_d and not inv_date:
                    inv_date = date.today()
                    due_d = inv_date + timedelta(days=terms_int)

                recon_d = due_d + timedelta(days=1) if due_d else None
                data["ai_reconciliation_scheduled"] = True
                data["invoice_date"] = inv_date
                data["due_date"] = due_d
                data["payment_terms_days"] = terms_int
                data["reconciliation_date"] = recon_d
            else:
                data["ai_reconciliation_scheduled"] = False
                data["payment_terms_days"] = None
                data["reconciliation_date"] = None
                if not due_d:
                    due_d = inv_date or date.today()
                data["due_date"] = due_d
                data["invoice_date"] = inv_date
        return data


class InvoiceTaxBase(BaseModel):
    subtotal: float = Field(..., description="Net invoice subtotal amount before tax")
    tax_amount: float = Field(..., description="Calculated or extracted tax amount")
    total: float = Field(..., description="Gross total invoice amount (subtotal + tax_amount)")
    tax_type: str = Field(default="GST", description="Tax type: GST, VAT, Sales Tax, etc.")
    tax_rate: float = Field(default=0.0, description="Tax rate percentage (e.g. 18 for 18%)")


class InvoiceTaxCreate(InvoiceTaxBase):
    pass


class InvoiceTaxResponse(InvoiceTaxBase):
    id: int
    invoice_id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ApplyTaxRequest(BaseModel):
    subtotal: float = Field(..., ge=0, description="Net invoice subtotal amount before tax")
    tax_amount: Optional[float] = Field(default=None, ge=0, description="Calculated tax amount. If omitted, computed from tax_rate")
    total: Optional[float] = Field(default=None, ge=0, description="Gross total amount. If omitted, computed as subtotal + tax_amount")
    tax_type: str = Field(default="GST", description="Tax category (e.g. GST, VAT, Sales Tax)")
    tax_rate: float = Field(default=18.0, ge=0, description="Tax rate percentage, e.g. 18")


class InvoiceTaxItem(BaseModel):
    id: int
    invoice_id: int
    invoice_number: str
    vendor_name: str
    invoice_type: str
    due_date: str
    status: str
    tax_applied: bool
    subtotal: float
    tax_amount: float
    total: float
    tax_type: str
    tax_rate: float
    reconciliation_amount: float
    ai_reconciliation_scheduled: bool
    payment_terms_days: Optional[int] = None
    created_at: Optional[str] = None


class TaxSystemStats(BaseModel):
    total_tax_amount: float
    total_subtotal_amount: float
    total_gross_amount: float
    total_invoices_count: int
    tax_applied_count: int
    general_tax_count: int
    payment_terms_tax_count: int
    average_tax_rate: float
    tax_type_breakdown: Dict[str, int]


class InvoiceCreate(InvoiceBase):
    status: Optional[InvoiceStatus] = Field(
        default=InvoiceStatus.PENDING,
        description="Initial invoice status (defaults to 'pending')",
    )
    resolution_notes: Optional[str] = Field(
        default=None,
        description="Optional initial notes or remarks",
    )
    tax_details: Optional[InvoiceTaxCreate] = None
    subtotal: Optional[float] = None
    tax_amount: Optional[float] = None
    tax_type: Optional[str] = None
    tax_rate: Optional[float] = None


class InvoiceResponse(InvoiceBase):
    id: int
    status: str
    vendor_email: Optional[str] = None
    draft_email_content: Optional[str] = None
    matched_ledger_id: Optional[int] = None
    matched_ledger_ids: Optional[str] = None
    reasoning: Optional[str] = None
    resolution_notes: Optional[str] = None
    tax_applied: bool = False
    tax_details: Optional[InvoiceTaxResponse] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SendVendorEmailRequest(BaseModel):
    """Payload for reviewing, editing, and dispatching autonomous vendor email."""
    vendor_email: Optional[str] = Field(default=None, description="Recipient vendor email address")
    email_content: Optional[str] = Field(default=None, description="Updated or approved email body content")


class SendVendorEmailResponse(BaseModel):
    """Response confirmation after dispatching vendor email."""
    status: str = Field(..., description="Dispatch status, e.g., 'success'")
    message: str = Field(..., description="Confirmation message")
    invoice_id: int = Field(..., description="Associated Invoice ID")
    vendor_email: str = Field(..., description="Recipient email address")
    email_content: str = Field(..., description="Dispatched email body")
    is_real_email: bool = Field(default=False, description="True if dispatched via real Gmail SMTP")
    sender_email: Optional[str] = Field(default=None, description="Sender Gmail address")


class GenerateVendorEmailResponse(BaseModel):
    """Response confirmation when on-demand draft email is generated for human review."""
    invoice_id: int = Field(..., description="Associated Invoice ID")
    vendor_name: str = Field(..., description="Vendor name")
    vendor_email: str = Field(..., description="Recipient email address")
    draft_email_content: str = Field(..., description="AI generated draft email body")


class EmailConfigStatus(BaseModel):
    """Status indicating whether real Gmail SMTP delivery is active."""
    is_configured: bool = Field(..., description="True if Gmail credentials are provided")
    sender_email: Optional[str] = Field(default=None, description="Configured sender Gmail account")


class BankLedgerBase(BaseModel):
    transaction_date: date = Field(..., description="Date transaction was recorded by the bank")
    received_amount: float = Field(..., ge=0, description="Amount received in bank account")
    description: str = Field(..., min_length=1, max_length=500, description="Transaction memo or description")
    reference_id: Optional[str] = Field(default=None, description="Bank transaction reference ID")
    user_id: Optional[int] = Field(default=None, description="User ID owner")
    ai_brand_extraction: Optional[str] = Field(default=None, description="Extracted AI Core Brand Identity")


class BankLedgerCreate(BankLedgerBase):
    pass


class AllocatedPayment(BaseModel):
    invoice_id: int
    amount: float


class BankLedgerResponse(BankLedgerBase):
    allocations: List[AllocatedPayment] = Field(default_factory=list)
    id: int
    is_matched: bool
    matched_invoice_id: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class BankLedgerSummaryResponse(BaseModel):
    total_deposits: float
    total_transactions: int
    matched_count: int
    matched_amount: float
    unmatched_count: int
    unmatched_amount: float


class ResolveExceptionRequest(BaseModel):
    """Schema for human review resolution of an invoice exception."""

    action: Optional[str] = Field(
        default=None,
        description="Resolution action: 'paid' or 'rejected'",
    )
    status: Optional[str] = Field(
        default=None,
        description="Alternative key for resolution action: 'paid' or 'rejected'",
    )
    notes: Optional[str] = Field(
        default=None,
        description="Reviewer notes or reason for approval/rejection",
    )
    ledger_id: Optional[int] = Field(
        default=None,
        description="Optional single bank ledger transaction ID to match and mark reconciled",
    )
    ledger_ids: Optional[List[int]] = Field(
        default=None,
        description="Optional list of bank ledger transaction IDs to match and mark reconciled",
    )

    @model_validator(mode="after")
    def validate_action_or_status(self) -> "ResolveExceptionRequest":
        effective_action = (self.action or self.status or "").strip().lower()
        if effective_action not in (InvoiceStatus.PAID.value, InvoiceStatus.REJECTED.value):
            raise ValueError(
                f"Invalid resolution action '{effective_action}'. Allowed values are 'paid' or 'rejected'."
            )
        self.action = effective_action
        self.status = effective_action
        return self


class ReconciliationDetail(BaseModel):
    invoice_id: int
    vendor_name: str
    amount: float
    status: str
    notes: Optional[str] = None
    matched_ledger_id: Optional[int] = None


class RunReconciliationRequest(BaseModel):
    """Optional payload when triggering autonomous AI reconciliation."""
    combination_limit: int = Field(default=5, ge=1, le=10, strict=True)
    allow_many_to_one: bool = Field(default=False, strict=True)
    preview: bool = Field(default=False, strict=True)
    retry_exceptions: bool = Field(default=False, strict=True)
    verify_relationships: bool = True
    match_by_value: bool = True
    complete_partials: bool = True
    detect_partials: bool = True
    special_instructions: Optional[str] = Field(
        default=None,
        description="Custom guidance or rules for the AI Agent to follow during reconciliation",
    )
    expected_fee_pct: Optional[float] = Field(
        default=None,
        ge=0.0,
        le=25.0,
        description="Expected bank fee cut percentage (e.g. 2.5 for 2.5% fee tolerance)",
    )
    max_fee_amount: Optional[float] = Field(
        default=None,
        ge=0.0,
        allow_inf_nan=False,
        description="Maximum absolute fee dollar amount permitted (Layer 2 ceiling, default $100.00)",
    )


class ReconciliationResponse(BaseModel):
    status: str = Field(..., description="Execution status e.g. 'completed'")
    message: str = Field(..., description="Human-readable summary message")
    total_processed: int = Field(..., description="Number of pending invoices evaluated")
    reconciled_paid_count: int = Field(..., description="Number of invoices reconciled to paid")
    flagged_exception_count: int = Field(..., description="Number of invoices flagged for human review")
    details: List[ReconciliationDetail] = Field(default_factory=list, description="Itemized reconciliation outcomes")


class DuplicateMatchDetail(BaseModel):
    ledger_id: int
    ledger_reference: Optional[str] = None
    ledger_amount: float
    ledger_description: str
    matched_invoice_ids: List[int]
    matched_invoices: List[Dict[str, Any]] = Field(default_factory=list)


class ReconciliationAuditReport(BaseModel):
    status: str
    is_clean: bool
    duplicate_count: int
    total_invoices_count: int
    total_invoices_amount: float
    total_transactions_count: int
    total_transactions_amount: float
    total_paid_invoices_amount: float
    total_matched_transactions_amount: float
    total_partial_received: float = 0
    total_approved_fees: float = 0
    paid_vs_matched_difference: float
    duplicate_matches: List[DuplicateMatchDetail] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)


class ResolveDuplicateMatchesResponse(BaseModel):
    status: str
    resolved_count: int
    details: List[Dict[str, Any]] = Field(default_factory=list)
    updated_audit: ReconciliationAuditReport


class DashboardStats(BaseModel):
    total_invoices: int
    pending_count: int
    paid_count: int
    exception_count: int
    rejected_count: int
    total_invoice_amount: float
    total_ledger_amount: float
    reconciliation_rate_percent: float


class AgentSummaryResponse(BaseModel):
    """Summary response returned by the autonomous LangGraph agent."""
    processed: int = Field(..., description="Total pending invoices evaluated")
    paid: int = Field(..., description="Number of invoices reconciled and marked as paid")
    exceptions: int = Field(..., description="Number of invoices flagged for human review")
    total_processed: Optional[int] = Field(default=None, description="Alias for processed")
    reconciled_paid_count: Optional[int] = Field(default=None, description="Alias for paid")
    flagged_exception_count: Optional[int] = Field(default=None, description="Alias for exceptions")


class UploadInvoiceResponse(BaseModel):
    """Response returned upon receiving an invoice document upload."""
    task_id: str = Field(..., description="Celery background task ID")
    status: str = Field(..., description="Initial task status (e.g. PENDING)")
    message: str = Field(..., description="Confirmation message")
    filename: str = Field(..., description="Uploaded original filename")


class TaskResponse(BaseModel):
    """Response returned when polling Celery task status."""
    task_id: str = Field(..., description="Celery background task ID")
    status: str = Field(..., description="Current task state (PENDING, STARTED, PROGRESS, SUCCESS, FAILURE)")
    message: Optional[str] = Field(default=None, description="Current progress or state description")
    result: Optional[dict] = Field(default=None, description="Extracted invoice data if completed")
    error: Optional[str] = Field(default=None, description="Error message if task failed")


# ---------------------------------------------------------
# Transaction Review & Duplicate Schemas (Module 2)
# ---------------------------------------------------------
class TransactionReviewResponse(BaseModel):
    """Schema for a transaction awaiting human review."""
    id: int
    vendor_name: str
    amount: float
    date: datetime
    status: str
    confidence_score: Optional[float] = None
    reason: Optional[str] = None
    created_at: datetime
    user_id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class ReviewActionPayload(BaseModel):
    """Payload for resolving a duplicate payment review."""
    action: str = Field(
        ...,
        description="Resolution action: 'approve' (clears to auto_reconciled) or 'reject' (flags duplicate_rejected).",
    )
    notes: Optional[str] = Field(default=None, description="Optional reviewer remarks or rationale.")


class TransactionIngestRequest(BaseModel):
    """Payload for ingesting a transaction into the duplicate check pipeline."""
    vendor_name: str = Field(..., min_length=1, max_length=255)
    amount: float = Field(..., gt=0)
    date: Optional[datetime] = None
    user_id: Optional[int] = None


class InvoiceBatchItem(BaseModel):
    """Single invoice item for batch ingestion."""
    vendor_name: str = Field(..., min_length=1, max_length=255)
    amount: float = Field(..., ge=0)
    invoice_date: Optional[str] = Field(default=None)
    ai_reconciliation_scheduled: bool = Field(default=False)
    payment_terms_days: Optional[int] = Field(default=None)
    due_date: Optional[str] = Field(default=None)
    reconciliation_date: Optional[str] = Field(default=None)
    invoice_number: Optional[str] = Field(default=None)
    description: Optional[str] = Field(default=None)
    status: Optional[str] = Field(default="pending")
    user_id: Optional[int] = None
    # Tax fields
    tax_applied: bool = Field(default=False, description="Whether tax is applied")
    subtotal: Optional[float] = Field(default=None, description="Subtotal before tax")
    tax_amount: Optional[float] = Field(default=None, description="Tax amount")
    tax_type: Optional[str] = Field(default="GST", description="Tax type: GST, VAT, Sales Tax")
    tax_rate: Optional[float] = Field(default=None, description="Tax rate percentage")


class InvoiceBatchImportPayload(BaseModel):
    """Payload for batch importing invoices into the system."""
    invoices: List[InvoiceBatchItem] = Field(..., description="List of invoices to import")


# ---------------------------------------------------------
# Multi-Transaction Reconciliation Schemas (Split Payments)
# ---------------------------------------------------------
class MultiMatchTransactionItem(BaseModel):
    id: int
    transaction_date: str
    received_amount: float
    description: str


class MultiMatchEvidence(BaseModel):
    invoice_reference_match: bool = False
    vendor_match: bool = False
    currency_match: bool = True
    date_window_match: bool = True
    amount_match: bool = True


class MultiMatchCandidate(BaseModel):
    invoice_id: int
    invoice_number: Optional[str] = None
    vendor: Optional[str] = None
    vendor_name: str
    invoice_amount: float
    paid_amount: Optional[float] = None
    remaining_amount: Optional[float] = None
    currency: Optional[str] = "USD"
    due_date: str
    status: Optional[str] = "MATCHED_AFTER_AGGREGATION"
    match_type: Optional[str] = "SPLIT_PAYMENT"
    transaction_count: Optional[int] = None
    bank_transaction_ids: Optional[List[int]] = None
    transaction_amounts: Optional[List[float]] = None
    sum_of_transactions: Optional[float] = None
    combined_amount: float
    difference: float
    amount_difference: Optional[float] = None
    confidence: Optional[int] = None
    confidence_score: float
    evidence: Optional[MultiMatchEvidence] = None
    reason: Optional[str] = None
    reasoning: str
    requires_human_review: bool = False
    transactions: List[MultiMatchTransactionItem]


class MultiMatchScanResponse(BaseModel):
    status: str
    total_exceptions_scanned: int
    matches_found: int
    candidates: List[MultiMatchCandidate]
    rejected_candidates: Optional[List[Dict[str, Any]]] = None
    ambiguous_matches: Optional[List[Dict[str, Any]]] = None
    summary: Optional[Dict[str, Any]] = None


class ApplyMultiMatchRequest(BaseModel):
    invoice_id: int = Field(..., description="Target invoice ID to reconcile")
    ledger_ids: List[int] = Field(..., min_length=2, description="List of bank ledger transaction IDs to combine")
    notes: Optional[str] = Field(default=None, description="Optional reviewer audit note")


class ApplyMultiMatchResponse(BaseModel):
    status: str
    message: str
    invoice_id: int
    vendor_name: str
    invoice_amount: float
    reconciled_amount: float
    matched_ledger_ids: List[int]
    resolution_notes: str


class RejectSplitCandidateRequest(BaseModel):
    invoice_id: int = Field(..., description="Target invoice ID to reject as split match")
    reason: Optional[str] = Field(default=None, description="Optional rejection note or reason")


class RejectSplitCandidateResponse(BaseModel):
    status: str
    message: str
    invoice_id: int
    invoice_status: str


class SplitSettingsUpdateRequest(BaseModel):
    split_auto_accept_pct: Optional[float] = Field(default=None, ge=0.0, le=100.0, description="Max shortfall percent to auto-accept without human review")
    split_auto_accept_amount: Optional[float] = Field(default=None, ge=0.0, description="Max shortfall dollar amount to auto-accept without human review")


class SplitSettingsResponse(BaseModel):
    status: str = "success"
    split_auto_accept_pct: Optional[float] = None
    split_auto_accept_amount: Optional[float] = None
    message: Optional[str] = None


class ApproveVendorPatternRequest(BaseModel):
    vendor_name: str = Field(..., description="Invoice vendor name, e.g. 'GitHub Inc'")
    bank_party_name: str = Field(..., description="Bank transaction party name, e.g. 'MICROSOFT CORPORATION INDIA PVT LTD'")
    source_invoice_id: Optional[int] = Field(default=None, description="Optional invoice ID source of verification")
    notes: Optional[str] = Field(default=None, description="Optional audit notes")


class ApproveVendorPatternResponse(BaseModel):
    status: str
    message: str
    association_id: int
    vendor_name: str
    bank_party_name: str



# ---------------------------------------------------------
# Partial Payment Reconciliation Schemas
# ---------------------------------------------------------
class PartialMatchCandidate(BaseModel):
    candidate_id: str
    invoice_id: int
    invoice_number: str
    vendor_name: str
    vendor_email: Optional[str] = None
    total_invoice_amount: float
    due_date: str
    invoice_status: str
    already_paid: float
    current_remaining_balance: float
    ledger_id: int
    ledger_reference: str
    ledger_amount: float
    ledger_date: str
    ledger_description: str
    proposed_total_paid: float
    proposed_remaining_balance: float
    coverage_pct: float
    total_coverage_pct: float
    is_completion: bool
    confidence: int
    match_reason: str


class ActivePartialInvoice(BaseModel):
    invoice_id: int
    invoice_number: str
    vendor_name: str
    total_amount: float
    already_paid: float
    remaining_balance: float
    due_date: str
    status: str
    matched_ledger_ids: List[int] = Field(default_factory=list)
    resolution_notes: Optional[str] = None


class PartialMatchScanResponse(BaseModel):
    status: str
    candidates_count: int
    candidates: List[PartialMatchCandidate] = Field(default_factory=list)
    active_partial_invoices_count: int
    active_partial_invoices: List[ActivePartialInvoice] = Field(default_factory=list)


class AcceptPartialMatchRequest(BaseModel):
    invoice_id: int = Field(..., description="Target invoice ID to credit partial payment")
    ledger_id: int = Field(..., description="Bank ledger transaction ID representing partial payment")
    custom_notes: Optional[str] = Field(default=None, description="Optional reviewer remarks")
    send_email: bool = Field(default=True, description="Whether to dispatch remainder notification to vendor")


class AcceptExceptionPartialMatchRequest(BaseModel):
    """Schema for accepting an exception invoice as a partial payment match."""
    ledger_id: Optional[int] = Field(default=None, description="Optional bank ledger ID to credit towards the invoice")
    custom_notes: Optional[str] = Field(default=None, description="Optional custom notes from reviewer")


class AcceptExceptionPartialMatchResponse(BaseModel):
    """Response schema for partial match acceptance."""
    success: bool
    invoice_id: int
    invoice_number: str
    vendor_name: str
    total_amount: float
    already_paid: float
    remaining_balance: float
    matched_ledger_ids: List[int]
    status: str
    message: str


class RejectPartialMatchRequest(BaseModel):
    invoice_id: int = Field(..., description="Target invoice ID")
    ledger_id: int = Field(..., description="Bank ledger transaction ID")
    reason: Optional[str] = Field(default=None, description="Reason for rejecting partial candidate")


class PartialMatchingStatsResponse(BaseModel):
    partial_invoices_count: int
    total_partially_paid: float
    total_remaining_balance: float
    total_partial_invoice_amount: float


class SendRemainderNoticeRequest(BaseModel):
    invoice_id: int
    custom_message: Optional[str] = None


class PartialSettingsUpdateRequest(BaseModel):
    partial_auto_accept_pct: Optional[float] = Field(default=None, ge=0.0, le=100.0, description="Max shortfall percent to auto-approve partial invoice as complete")
    partial_auto_accept_amount: Optional[float] = Field(default=None, ge=0.0, description="Max shortfall dollar amount to auto-approve partial invoice as complete")


class PartialSettingsResponse(BaseModel):
    status: str = "success"
    partial_auto_accept_pct: Optional[float] = None
    partial_auto_accept_amount: Optional[float] = None
    message: Optional[str] = None


class ApprovePartialCompleteRequest(BaseModel):
    notes: Optional[str] = Field(default=None, description="Optional notes regarding completion approval")


class ApprovePartialCompleteResponse(BaseModel):
    status: str = "success"
    invoice_id: int
    invoice_number: str
    vendor_name: str
    status_label: str
    already_paid: float
    remaining_balance: float
    message: str


class AutoApproveQualifiedPartialsResponse(BaseModel):
    status: str = "success"
    message: str
    auto_approved_count: int
    approved_invoices: List[Dict[str, Any]] = Field(default_factory=list)


# ---------------------------------------------------------
# File Merge & Consolidation Schemas
# ---------------------------------------------------------
class BankLedgerBatchItem(BaseModel):
    transaction_date: str = Field(..., description="Transaction date (YYYY-MM-DD)")
    received_amount: float = Field(..., ge=0, description="Amount received or credited")
    description: str = Field(..., min_length=1, description="Transaction memo or details")
    reference_id: Optional[str] = Field(default=None, description="Check or transaction reference")
    user_id: Optional[int] = None


class BankLedgerBatchImportPayload(BaseModel):
    transactions: List[BankLedgerBatchItem] = Field(..., description="List of bank transactions to batch import")


class FileMergeSummaryItem(BaseModel):
    filename: str
    row_count: int
    file_size: int
    amount_sum: float


class MergeProcessResponse(BaseModel):
    status: str
    merge_type: str
    total_files: int
    total_rows: int
    total_amount: float
    files_summary: List[FileMergeSummaryItem]
    rows: List[Dict[str, Any]]
    csv_content: str


# ---------------------------------------------------------
# AI Search Agent Schemas (Find Invoice & Financial Intelligence)
# ---------------------------------------------------------
class AISearchQueryRequest(BaseModel):
    query: str = Field(..., min_length=1, description="Natural language search query from user")
    filters: Optional[Dict[str, Any]] = Field(default=None, description="Optional explicit filters like date, vendor, status")


class AISearchInvoiceItem(BaseModel):
    id: int
    invoice_number: Optional[str] = None
    vendor_name: str
    amount: float
    due_date: str
    status: str
    vendor_email: Optional[str] = None
    matched_ledger_id: Optional[int] = None
    reasoning: Optional[str] = None
    resolution_notes: Optional[str] = None
    created_at: Optional[str] = None
    user_id: Optional[int] = None


class AISearchTransactionItem(BaseModel):
    id: int
    reference_id: Optional[str] = None
    transaction_date: str
    received_amount: float
    description: str
    is_matched: bool
    matched_invoice_id: Optional[int] = None
    user_id: Optional[int] = None
    matched_invoice_vendor: Optional[str] = None
    matched_invoice_amount: Optional[float] = None
    matched_invoice_status: Optional[str] = None


class AISearchSummary(BaseModel):
    total_invoices: int
    total_amount: float
    paid_amount: float
    pending_amount: float
    exception_amount: float
    rejected_amount: float
    all_approved: bool
    approved_count: int
    pending_count: int
    exception_count: int
    rejected_count: int
    has_matching_invoice: bool
    has_exceptions_or_flags: bool
    total_transactions: Optional[int] = 0
    matched_transactions_count: Optional[int] = 0
    unmatched_transactions_count: Optional[int] = 0
    total_transaction_amount: Optional[float] = 0.0
    has_matching_transaction: Optional[bool] = False
    searched_transaction_id: Optional[int] = None
    scope_type: Optional[str] = "broad_search"
    variance_amount: Optional[float] = None
    overpayment_amount: Optional[float] = None
    underpayment_amount: Optional[float] = None


class AISearchQueryResponse(BaseModel):
    query: str
    ai_answer: str
    intent: str
    extracted_entities: Dict[str, Any]
    summary: AISearchSummary
    invoices: List[AISearchInvoiceItem]
    matched_transactions: List[AISearchTransactionItem]
    suggested_followups: List[str]
    scope_type: Optional[str] = "broad_search"
    primary_records: Optional[Dict[str, Any]] = None
    related_records: Optional[Dict[str, Any]] = None


# ---------------------------------------------------------
# Authentication & User Management Schemas
# ---------------------------------------------------------
class UserRegisterRequest(BaseModel):
    """Payload for user signup with country, subscription plan, and optional organization name."""
    email: str = Field(..., min_length=5, max_length=255, description="Valid user email address")
    password: str = Field(..., min_length=6, max_length=128, description="Password (min 6 characters)")
    full_name: str = Field(..., min_length=1, max_length=255, description="User full legal or display name")
    country: str = Field(default="United States", min_length=1, max_length=100, description="User country")
    plan_id: Optional[str] = Field(default="starter", description="Selected plan: starter ($15), pro ($49), enterprise ($199), business ($300)")
    organization_name: Optional[str] = Field(default=None, description="Custom organization name (allowed for $199 and $300 plans)")


class UserLoginRequest(BaseModel):
    """Payload for traditional email/password login."""
    email: str = Field(..., description="Registered email address")
    password: str = Field(..., description="Account password")


class MemberLoginRequest(BaseModel):
    """Payload for Organization Member sign-in requiring Organization ID, Email, and Password."""
    organization_id: str = Field(..., min_length=1, description="Organization ID (e.g. 1) or slug code")
    email: str = Field(..., description="Registered member work email")
    password: str = Field(..., description="Account password")


class OAuthLoginRequest(BaseModel):
    """Payload for OAuth social sign-in (Google, GitHub)."""
    provider: str = Field(..., description="OAuth provider: google or github")
    email: str = Field(..., description="User email from OAuth profile")
    full_name: str = Field(..., description="User display name from OAuth profile")
    country: Optional[str] = Field(default="United States", description="User country")
    avatar_url: Optional[str] = Field(default=None, description="Optional profile image URL")


class OAuthExchangeRequest(BaseModel):
    """Payload for exchanging an OAuth authorization code."""
    code: str = Field(..., description="Authorization code from provider")
    redirect_uri: Optional[str] = Field(default=None, description="Redirect URI used in authorization request")
    country: Optional[str] = Field(default="United States", description="User country")


class OAuthProviderConfig(BaseModel):
    configured: bool
    client_id: Optional[str] = None
    login_url: str


class OAuthConfigResponse(BaseModel):
    google: OAuthProviderConfig
    github: OAuthProviderConfig


class UserResponse(BaseModel):
    """Serialized user account profile."""
    id: int
    email: str
    full_name: str
    country: str
    auth_provider: str
    role: str
    current_plan_id: Optional[str] = "starter"
    organization_id: Optional[int] = None
    organization_name: Optional[str] = None
    avatar_url: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuthTokenResponse(BaseModel):
    """Token and profile payload returned upon successful login or registration."""
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ---------------------------------------------------------
# Invoice Issue Tracking & 48h Escalation Schemas (Alert Center)
# ---------------------------------------------------------
class AlertIssueItem(BaseModel):
    id: int
    invoice_id: int
    invoice_number: Optional[str] = None
    vendor_name: str
    amount: float
    due_date: str
    status: str
    issue_description: str
    created_at: str
    hours_open: float
    is_overdue_48h: bool
    escalated_48h: bool
    vendor_email: Optional[str] = None
    matched_ledger_id: Optional[int] = None
    user_id: Optional[int] = None


class AlertIssueListResponse(BaseModel):
    total_issues: int
    open_count: int
    overdue_48h_count: int
    resolved_count: int
    total_at_risk_amount: float
    issues: List[AlertIssueItem]


class SendAlertReportRequest(BaseModel):
    recipient_email: str = Field(..., description="Target email address to receive CSV report")
    include_resolved: bool = Field(default=False, description="Whether to include resolved issues")


class SendAlertReportResponse(BaseModel):
    success: bool
    message: str
    total_issues_reported: int
    recipient_email: str
    csv_filename: str
    csv_content: str


# ---------------------------------------------------------
# Payment & Invoice Generation Reminder Schemas
# ---------------------------------------------------------
class ReminderCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    category: str = Field(default="payment_due", description="payment_due, invoice_generation, audit, custom")
    vendor_name: Optional[str] = None
    invoice_id: Optional[int] = None
    amount: Optional[float] = None
    remind_date: str = Field(..., description="YYYY-MM-DD")
    frequency: str = Field(default="once", description="once, daily, every_48h, weekly")
    notes: Optional[str] = None
    user_email: Optional[str] = None
    user_id: Optional[int] = None


class ReminderUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    status: Optional[str] = None
    remind_date: Optional[str] = None
    frequency: Optional[str] = None
    notes: Optional[str] = None


class ReminderResponse(BaseModel):
    id: int
    user_email: str
    title: str
    category: str
    vendor_name: Optional[str] = None
    invoice_id: Optional[int] = None
    amount: Optional[float] = None
    remind_date: str
    frequency: str
    status: str
    notes: Optional[str] = None
    last_sent_at: Optional[datetime] = None
    created_at: datetime
    user_id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# Razorpay Subscription & Billing Schemas
# ---------------------------------------------------------
class PlanFeatures(BaseModel):
    ai_reconciliation: bool = True
    duplicate_review: bool = False
    merge_invoice: bool = False
    alert_system: bool = False
    email_service: bool = False
    ai_split: bool = False
    auto_ingestion: bool = False
    multi_company: bool = False
    rbac: bool = False
    custom_roles: bool = False
    audit_logs: bool = False
    api_keys: bool = False
    webhooks: bool = False


class PlanDetail(BaseModel):
    id: str
    name: str
    tagline: str
    price_usd: float
    price_inr: float
    invoice_limit: int
    duration_days: int
    popular: Optional[bool] = False
    features: PlanFeatures
    description: str


class BillingSubscribeRequest(BaseModel):
    plan_id: str = Field(..., description="Target plan ID: starter, pro, or enterprise")
    return_url: Optional[str] = Field(default=None, description="Frontend return/callback URL after Razorpay checkout")


class BillingSubscribeResponse(BaseModel):
    status: str
    payment_link_id: str
    payment_url: str
    plan_id: str
    plan_name: str
    amount_usd: float
    amount_inr: float
    amount_paise: int
    currency: str
    key_id: str
    customer: Dict[str, Any]
    callback_url: str


class BillingStatusResponse(BaseModel):
    user_id: int
    email: str
    full_name: str
    current_plan_id: str
    plan_name: str
    subscription_status: str
    is_trial: bool
    trial_days_remaining: Optional[int] = None
    trial_hours_remaining: Optional[int] = None
    trial_ends_at: Optional[datetime] = None
    billing_cycle_start: Optional[datetime] = None
    billing_cycle_end: Optional[datetime] = None
    invoices_processed_count: int
    invoices_limit: int
    invoices_remaining: int
    usage_percentage: float
    is_limit_reached: bool
    features: PlanFeatures
    razorpay_customer_id: Optional[str] = None
    razorpay_subscription_id: Optional[str] = None


class SimulateWebhookRequest(BaseModel):
    event: str = Field(..., description="e.g. subscription.charged, subscription.halted, payment.captured")
    plan_id: Optional[str] = Field(default="pro", description="starter, pro, or enterprise")
    user_id: Optional[int] = None


class SubscriptionHistoryItem(BaseModel):
    id: int
    plan_id: str
    plan_name: str
    amount_usd: float
    amount_inr: float
    currency: str = "USD"
    status: str
    payment_reference: str
    payment_method: str
    invoices_processed_count: int
    invoices_limit: int
    billing_cycle_start: datetime
    billing_cycle_end: datetime
    created_at: datetime
    receipt_url: Optional[str] = None


class SubscriptionHistoryResponse(BaseModel):
    items: List[SubscriptionHistoryItem]
    total_count: int


# ============================================================================
# Customer Support & AI Helpdesk Schemas (24-48h SLA & Strict Guardrails)
# ============================================================================
class SupportTicketCreate(BaseModel):
    subject: str = Field(..., min_length=3, max_length=255, description="Brief subject of the support inquiry")
    category: str = Field(
        default="general",
        description="Category: reconciliation, 5_layer_fees, duplicate_review, billing_subscription, ocr_extraction, general",
    )
    priority: str = Field(
        default="medium",
        description="Priority: low (48h), medium (48h), high (24h), critical (24h)",
    )
    message: str = Field(..., min_length=10, description="Detailed explanation of the issue or inquiry")


class SupportTicketResponse(BaseModel):
    id: int
    ticket_number: str
    user_id: int
    user_email: str
    subject: str
    category: str
    priority: str
    message: str
    attachment_filename: Optional[str] = None
    attachment_url: Optional[str] = None
    status: str
    expected_sla_hours: int
    sla_deadline: datetime
    ai_response: Optional[str] = None
    human_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    time_remaining_hours: Optional[float] = None
    sla_status: Optional[str] = None  # "within_sla", "approaching_sla", "breached"


class SupportTicketListResponse(BaseModel):
    items: List[SupportTicketResponse]
    total_count: int
    open_count: int
    sla_24h_count: int
    sla_48h_count: int


class SupportChatRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=1000, description="Support question for SynaptiFi AI Specialist")
    category: Optional[str] = Field(default=None, description="Optional domain category hint")
    conversation_id: Optional[str] = Field(default=None, description="Optional conversation session ID")


class SupportChatResponse(BaseModel):
    query: str
    in_scope: bool
    answer: str
    confidence: float
    suggested_followups: List[str] = []
    reference_docs: List[str] = []
    timestamp: str


# ============================================================================
# Multi-Company, Team, RBAC, and Stripe Schemas
# ============================================================================
class CompanyCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255, description="Company display name")
    legal_name: Optional[str] = Field(default=None, max_length=255)
    tax_id: Optional[str] = Field(default=None, max_length=100, description="EIN / Tax ID")
    currency: str = Field(default="USD", max_length=10)
    country: str = Field(default="United States", max_length=100)
    fiscal_year_start: str = Field(default="01-01", max_length=10)


class CompanyUpdate(BaseModel):
    name: Optional[str] = None
    legal_name: Optional[str] = None
    tax_id: Optional[str] = None
    currency: Optional[str] = None
    country: Optional[str] = None
    fiscal_year_start: Optional[str] = None
    is_active: Optional[bool] = None


class CompanyResponse(BaseModel):
    id: int
    organization_id: int
    name: str
    legal_name: Optional[str] = None
    tax_id: Optional[str] = None
    currency: str
    country: str
    fiscal_year_start: str
    is_active: bool
    is_default: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CompanyListResponse(BaseModel):
    items: List[CompanyResponse]
    total_count: int
    active_company_id: Optional[int] = None
    max_companies: int = 10


class TeamInviteRequest(BaseModel):
    email: str = Field(..., description="Email of the invitee")
    role_id: int = Field(..., description="System or custom role ID")
    company_ids: List[int] = Field(..., description="List of company IDs user is granted access to")


class TeamInviteResponse(BaseModel):
    id: int
    email: str
    token: str
    role_id: int
    company_ids: List[int]
    expires_at: datetime
    invite_url: str


class AcceptInviteRequest(BaseModel):
    token: str = Field(..., description="Invitation token string")


class TeamMemberResponse(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: str
    role_id: int
    role_code: str
    role_name: str
    company_ids: List[int]
    company_names: List[str]
    is_active: bool
    joined_at: datetime


class TeamMemberListResponse(BaseModel):
    items: List[TeamMemberResponse]
    total_count: int
    max_seats: int = 20


class TeamMemberUpdateRequest(BaseModel):
    role_id: Optional[int] = None
    company_ids: Optional[List[int]] = None
    is_active: Optional[bool] = None


class RoleCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = None
    permissions: List[str] = Field(..., min_length=1, description="List of permission keys")


class RoleUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    permissions: Optional[List[str]] = None


class RoleResponse(BaseModel):
    id: int
    name: str
    code: str
    description: Optional[str] = None
    is_system: bool
    permissions: List[str]


class RoleListResponse(BaseModel):
    items: List[RoleResponse]
    total_count: int


class PermissionResponse(BaseModel):
    key: str
    description: str
    category: str


class PermissionListResponse(BaseModel):
    items: List[PermissionResponse]


class AuditLogResponse(BaseModel):
    id: int
    organization_id: Optional[int] = None
    company_id: Optional[int] = None
    user_id: Optional[int] = None
    user_email: Optional[str] = None
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuditLogListResponse(BaseModel):
    items: List[AuditLogResponse]
    total_count: int


class ApiKeyCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    scopes: Optional[str] = "read,write"


class ApiKeyResponse(BaseModel):
    id: int
    name: str
    key_prefix: str
    scopes: str
    is_active: bool
    created_at: datetime
    last_used_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ApiKeyCreatedResponse(ApiKeyResponse):
    token: str = Field(..., description="Full secret API key. Only displayed once.")


class WebhookCreateRequest(BaseModel):
    url: str = Field(..., min_length=10, max_length=500)
    events: Optional[str] = "*"


class WebhookResponse(BaseModel):
    id: int
    url: str
    secret: str
    events: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StripeCheckoutSessionRequest(BaseModel):
    plan_id: str = Field(default="business", description="Subscription plan ID, e.g. business")
    success_url: Optional[str] = None
    cancel_url: Optional[str] = None


class StripeCheckoutSessionResponse(BaseModel):
    status: str
    session_id: str
    checkout_url: str
    customer_id: str
    plan_id: str
    plan_name: str
    amount_usd: float
    currency: str
    publishable_key: str


class StripePortalSessionResponse(BaseModel):
    status: str
    portal_url: str
    customer_id: str


# ============================================================================
# CASH FLOW INTELLIGENCE & PREDICTIVE TREASURY SCHEMAS
# ============================================================================

class ScenarioAssumptions(BaseModel):
    scenario_name: str = Field(default="base", description="'base', 'conservative', 'stress', or 'optimistic'")
    collection_delay_days: int = Field(default=0, description="Assumed average delay in customer collection tranches")
    collection_realization_rate: float = Field(default=1.0, description="Collection realization multiplier (e.g. 0.85 = 15% haircut)")
    opex_adjustment_rate: float = Field(default=1.0, description="Operational expenditure multiplier (e.g. 1.10 = 10% cost expansion)")
    unexpected_expense: float = Field(default=0.0, description="Discretionary or emergency liquidity shock buffer")
    description: str = Field(default="", description="Narrative summary of scenario assumptions")


class CashFlowTraceItem(BaseModel):
    id: str
    date: str
    amount: float
    flow_type: str = Field(..., description="'inflow' or 'outflow'")
    category: str = Field(..., description="'operating', 'investing', 'financing', or 'unclassified'")
    source_type: str = Field(..., description="'invoice', 'bank_ledger', 'scheduled_obligation', 'baseline_trend', 'recurring_opex'")
    source_ref: Optional[str] = None
    description: str
    confidence: str = Field(default="HIGH", description="'HIGH', 'MEDIUM', or 'LOW'")
    notes: Optional[str] = None


class CashFlowForecastPoint(BaseModel):
    date: str
    day_offset: int
    starting_balance: float
    projected_inflows: float
    projected_outflows: float
    net_cash_flow: float
    projected_balance: float
    conservative_balance: float
    stress_balance: float = 0.0
    optimistic_balance: float
    operating_inflow: float = 0.0
    operating_outflow: float = 0.0
    investing_inflow: float = 0.0
    investing_outflow: float = 0.0
    financing_inflow: float = 0.0
    financing_outflow: float = 0.0
    confidence: str = "HIGH"
    trace_items: List[CashFlowTraceItem] = Field(default_factory=list)


class WeeklyCashFlowSummary(BaseModel):
    week_number: int
    start_date: str
    end_date: str
    opening_cash: float
    operating_inflows: float
    operating_outflows: float
    investing_cash_flow: float
    financing_cash_flow: float
    net_cash_flow: float
    closing_cash: float
    cash_buffer: float
    buffer_surplus_deficit: float
    is_buffer_breached: bool = False
    confidence: str = "HIGH"
    items_count: int = 0


class CashFlowAgingBucket(BaseModel):
    bucket: str
    amount: float
    count: int
    percentage: float


class CashFlowAnomaly(BaseModel):
    id: str
    risk_type: str = Field(default="liquidity_risk", description="Categorical risk identifier")
    severity: str = Field(..., description="'critical', 'warning', 'info', or 'success'")
    title: str
    description: str
    trigger: str = Field(default="", description="Precise technical trigger rule")
    affected_amount: Optional[float] = None
    affected_date: Optional[str] = None
    evidence: str = Field(default="", description="Deterministic financial evidence supporting this detection")
    recommended_action: str
    action_type: Optional[str] = None


class CashFlowCategoryBreakdown(BaseModel):
    category: str
    classification: str = Field(default="operating", description="'operating', 'investing', 'financing', or 'unclassified'")
    inflow: float
    outflow: float
    net: float


class ForecastVariancePoint(BaseModel):
    date: str
    period_label: str
    forecast_inflow: float
    actual_inflow: float
    inflow_variance: float
    inflow_variance_pct: float
    forecast_outflow: float
    actual_outflow: float
    outflow_variance: float
    outflow_variance_pct: float
    net_variance: float
    explanation: str
    source_transactions: List[str] = Field(default_factory=list)


class CashFlowAccuracyMetrics(BaseModel):
    horizon_30d_accuracy_pct: Optional[float] = None
    horizon_60d_accuracy_pct: Optional[float] = None
    horizon_90d_accuracy_pct: Optional[float] = None
    horizon_13w_accuracy_pct: Optional[float] = None
    mape_pct: Optional[float] = None
    status: str = Field(default="insufficient_historical_data", description="'sufficient_data' or 'insufficient_historical_data'")
    data_points_count: int = 0
    notes: str = ""


class CashBufferConfig(BaseModel):
    buffer_type: str = Field(default="months_of_opex", description="'months_of_opex', 'fixed_amount', or 'percent_of_burn'")
    buffer_value: float = Field(default=1.5, description="Multiplier or fixed amount")
    calculated_buffer_amount: float
    label: str = "Configured Cash Buffer"


class DataQualityReport(BaseModel):
    data_quality_score: int = Field(default=100, description="0 to 100 quality confidence score")
    status: str = Field(default="healthy", description="'healthy', 'warning', or 'critical'")
    has_authoritative_bank_balance: bool = False
    unclassified_transactions_count: int = 0
    unclassified_transactions_amount: float = 0.0
    invoices_without_due_date_count: int = 0
    duplicate_transactions_detected: int = 0
    stale_bank_feed_days: Optional[int] = None
    diagnostic_messages: List[str] = Field(default_factory=list)


class CashFlowMetrics(BaseModel):
    # Distinct Cash Position & Flow Breakdown
    current_cash_position: float
    cash_position_label: str = Field(default="Estimated Cash Position", description="'Authoritative Bank Balance' or 'Estimated Cash Position'")
    is_cash_position_estimated: bool = True
    opening_balance: float = 0.0
    total_cash_inflows: float = 0.0
    total_cash_outflows: float = 0.0
    net_cash_flow: float = 0.0
    projected_closing_cash: float = 0.0

    # Backwards-compatible legacy fields
    current_cash_balance: float
    total_inflows_30d: float
    total_outflows_30d: float
    net_cash_flow_30d: float
    monthly_burn_rate: float
    runway_months: Optional[float] = None
    runway_days: Optional[int] = None
    is_runway_infinite: bool = False
    runway_display_text: str = ""
    safety_reserve_threshold: float
    days_to_safety_breach: Optional[int] = None
    dso_days: Optional[float] = None
    dso_status: str = "insufficient_data"
    dpo_days: Optional[float] = None
    dpo_status: str = "insufficient_data"

    # Outflow Granularity: Actual vs Expected vs Scheduled
    actual_outflow_30d: float = 0.0
    expected_outflow_30d: float = 0.0
    scheduled_outflow_30d: float = 0.0
    unclassified_flow_amount: float = 0.0

    # Invoice Balances
    pending_invoices_count: int = 0
    pending_invoices_amount: float = 0.0
    scheduled_invoices_count: int = 0
    scheduled_invoices_amount: float = 0.0
    overdue_invoices_count: int = 0
    overdue_invoices_amount: float = 0.0


class CashFlowAnalyticsResponse(BaseModel):
    company_id: Optional[int] = None
    company_name: Optional[str] = None
    currency: str = "USD"
    as_of_date: str
    forecast_days: int = 30
    forecast_mode: str = Field(default="daily", description="'daily' or '13w'")
    scenario: str = Field(default="base", description="'base', 'conservative', 'stress', or 'optimistic'")
    scenario_assumptions: ScenarioAssumptions
    has_data: bool = True
    metrics: CashFlowMetrics
    forecast: List[CashFlowForecastPoint]
    weekly_forecast: List[WeeklyCashFlowSummary] = Field(default_factory=list)
    ar_aging: List[CashFlowAgingBucket]
    ar_status_message: Optional[str] = None
    ap_aging: List[CashFlowAgingBucket]
    category_breakdown: List[CashFlowCategoryBreakdown]
    anomalies: List[CashFlowAnomaly]
    variance_analysis: List[ForecastVariancePoint] = Field(default_factory=list)
    accuracy_metrics: CashFlowAccuracyMetrics
    cash_buffer_config: CashBufferConfig
    data_quality: DataQualityReport
    generated_at: str
    forecast_version: str = "2.0-continuous"


class CashFlowExplainRequest(BaseModel):
    query: str = Field(..., min_length=2, description="CFO natural language question about cash forecast")
    horizon_days: int = Field(default=30, ge=7, le=90)
    scenario: str = Field(default="base")


class CashFlowExplainResponse(BaseModel):
    query: str
    as_of_date: str
    executive_summary: str
    detailed_answer: str
    facts: List[str] = Field(default_factory=list, description="Verified actual historical financial observations")
    predictions: List[str] = Field(default_factory=list, description="Forward-looking forecast projections with assumptions")
    citations: List[Dict[str, Any]] = Field(default_factory=list, description="Source invoices and ledger records referenced")
    key_drivers: List[str] = Field(default_factory=list)
    recommended_actions: List[str] = Field(default_factory=list)


class CashBufferUpdateRequest(BaseModel):
    buffer_type: str = Field(..., description="'months_of_opex', 'fixed_amount', or 'percent_of_burn'")
    buffer_value: float = Field(..., ge=0.0, description="Multiplier (e.g. 1.5) or fixed currency amount (e.g. 500000)")


# ---------------------------------------------------------------------------
# Fraud Detection & Vendor Registry Schemas
# ---------------------------------------------------------------------------
class VendorBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255, description="Vendor business name")
    official_domain: Optional[str] = Field(default=None, description="Official domain (e.g. cloudflare.com)")
    official_email: Optional[str] = Field(default=None, description="Official verified email address")
    bank_name: Optional[str] = Field(default=None, description="Verified bank or depository name")
    bank_account_number: Optional[str] = Field(default=None, description="Verified bank account number")
    bank_routing_number: Optional[str] = Field(default=None, description="Verified ABA routing or IFSC code")
    bank_iban: Optional[str] = Field(default=None)
    bank_swift: Optional[str] = Field(default=None)
    tax_id: Optional[str] = Field(default=None, description="Verified Tax ID (EIN, GSTIN, VAT)")
    physical_address: Optional[str] = Field(default=None, description="Verified physical street address")
    is_po_box: bool = Field(default=False)
    historical_avg_amount: float = Field(default=0.0, ge=0.0)
    historical_invoice_count: int = Field(default=0, ge=0)
    is_trusted: bool = Field(default=True)


class VendorCreate(VendorBase):
    pass


class VendorUpdate(BaseModel):
    name: Optional[str] = None
    official_domain: Optional[str] = None
    official_email: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_routing_number: Optional[str] = None
    tax_id: Optional[str] = None
    physical_address: Optional[str] = None
    is_po_box: Optional[bool] = None
    historical_avg_amount: Optional[float] = None
    historical_invoice_count: Optional[int] = None
    is_trusted: Optional[bool] = None


class VendorResponse(VendorBase):
    id: int
    normalized_name: str
    user_id: Optional[int] = None
    company_id: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class FraudDetectionSignal(BaseModel):
    signal_type: str = Field(..., description="'bank_account_hijack', 'domain_email_spoofing', 'ghost_vendor_shell', or 'volume_anomaly'")
    name: str = Field(..., description="Human-readable title")
    severity: str = Field(..., description="'CRITICAL', 'HIGH', 'MEDIUM', or 'LOW'")
    triggered: bool = Field(..., description="True if anomaly or fraud condition met")
    description: str = Field(..., description="Audit evidence details")
    evidence: Dict[str, Any] = Field(default_factory=dict, description="Extracted vs expected values")


class FraudEvaluatedInvoice(BaseModel):
    id: Optional[int] = None
    invoice_number: Optional[str] = None
    vendor_name: str
    amount: float
    invoice_date: Optional[str] = None
    due_date: Optional[str] = None
    sender_email: Optional[str] = None
    sender_domain: Optional[str] = None
    registered_domain: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    registered_bank_account: Optional[str] = None
    bank_routing_number: Optional[str] = None
    registered_routing_number: Optional[str] = None
    tax_id: Optional[str] = None
    registered_tax_id: Optional[str] = None
    physical_address: Optional[str] = None
    status: str = Field(default="clean", description="'clean', 'quarantined', 'flagged_spoofed_sender', 'flagged_ghost_vendor', 'flagged_anomaly', or 'resolved_clean'")
    risk_level: str = Field(default="LOW", description="'CRITICAL', 'HIGH', 'MEDIUM', or 'LOW'")
    risk_score: float = Field(default=0.0, ge=0.0, le=100.0)
    is_clean: bool = True
    signals: List[FraudDetectionSignal] = Field(default_factory=list)
    reason: str = Field(default="All fraud and spoofing checks passed successfully.")
    recommendations: List[str] = Field(default_factory=list)
    created_at: Optional[str] = None


class FraudDetectionSummary(BaseModel):
    total_scanned: int = 0
    clean_count: int = 0
    quarantined_count: int = 0
    flagged_count: int = 0
    bank_impersonation_count: int = 0
    domain_spoofing_count: int = 0
    ghost_vendor_count: int = 0
    volume_anomaly_count: int = 0
    clean_amount: float = 0.0
    quarantined_amount: float = 0.0


class FraudCheckBatchRequest(BaseModel):
    invoices: List[Dict[str, Any]] = Field(..., description="List of raw or extracted invoice dictionaries")


class FraudCheckBatchResponse(BaseModel):
    success: bool
    filename: Optional[str] = None
    message: str
    summary: FraudDetectionSummary
    invoices: List[FraudEvaluatedInvoice]


class FraudResolveRequest(BaseModel):
    action: str = Field(..., description="'quarantine', 'approve_clean', or 'dismiss'")
    notes: Optional[str] = Field(default=None)


class FraudResolveResponse(BaseModel):
    success: bool
    message: str
    record: FraudEvaluatedInvoice


class ImportCleanInvoicesRequest(BaseModel):
    records: Optional[List[Dict[str, Any]]] = Field(default=None, description="Clean records to import into invoices table. If omitted, imports all currently clean records.")


class ImportCleanInvoicesResponse(BaseModel):
    success: bool
    imported_count: int
    message: str


