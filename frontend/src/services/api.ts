import type {
  BankLedger,
  LedgerSummary,
  DashboardStats,
  EmailConfigStatus,
  GenerateVendorEmailResponse,
  Invoice,
  ReconciliationResponse,
  RunReconciliationOptions,
  ReconciliationAuditReport,
  ResolveDuplicateMatchesResponse,
  SendVendorEmailResponse,
  TaskStatusResponse,
  TransactionItem,
  MultiMatchScanResponse,
  ApplyMultiMatchResponse,
  PreIdentifiedSplitCandidate,
  ApproveVendorPatternRequest,
  ApproveVendorPatternResponse,
  SplitSettings,
  AutoAcceptQualifiedResponse,
  RejectSplitCandidateResponse,
  UploadInvoiceResponse,
  MergeProcessResponse,
  ImportLedgerBatchItem,
  ImportLedgerBatchResponse,
  ImportInvoiceBatchItem,
  ImportInvoiceBatchResponse,
  UploadAndCheckResponse,
  AISearchQueryResponse,
  AuthUser,
  AuthResponse,
  LoginPayload,
  MemberLoginPayload,
  RegisterPayload,
  OAuthPayload,
  AlertIssueItem,
  AlertIssueListResponse,
  SendAlertReportPayload,
  SendAlertReportResponse,
  ReminderItem,
  ReminderCreatePayload,
  ReminderUpdatePayload,
  PlanFeatures,
  PlanDetail,
  BillingStatusResponse,
  BillingSubscribeRequest,
  BillingSubscribeResponse,
  SubscriptionHistoryItem,
  SubscriptionHistoryResponse,
  SupportTicketItem,
  SupportTicketListResponse,
  SupportChatResponse,
  Company,
  CompanyCreatePayload,
  CompanyListResponse,
  TeamMember,
  TeamMemberListResponse,
  TeamInvitePayload,
  TeamInviteResponse,
  Role,
  RoleListResponse,
  RoleCreatePayload,
  Permission,
  PermissionListResponse,
  AuditLogItem,
  AuditLogListResponse,
  ApiKeyItem,
  WebhookItem,
  StripeCheckoutSessionRequest,
  StripeCheckoutSessionResponse,
  StripePortalSessionResponse,
  CashFlowAnalyticsResponse,
  PartialMatchScanResponse,
  PartialMatchingStatsResponse,
  AcceptPartialMatchRequest,
  AcceptPartialMatchResponse,
  AcceptExceptionPartialMatchResponse,
  RejectPartialMatchRequest,
  PartialSettings,
  PartialSettingsUpdateRequest,
  ApprovePartialCompleteResponse,
  AutoApproveQualifiedPartialsResponse,
} from '../types'

export type {
  UploadAndCheckResponse,
  AISearchQueryResponse,
  AuthUser,
  AuthResponse,
  AlertIssueItem,
  AlertIssueListResponse,
  SendAlertReportPayload,
  SendAlertReportResponse,
  ReminderItem,
  ReminderCreatePayload,
  ReminderUpdatePayload,
  PlanFeatures,
  PlanDetail,
  BillingStatusResponse,
  BillingSubscribeRequest,
  BillingSubscribeResponse,
  SubscriptionHistoryItem,
  SubscriptionHistoryResponse,
  TeamMember,
  Permission,
  AuditLogItem,
  Company,
  Role,
  ApiKeyItem,
  WebhookItem,
  CashFlowAnalyticsResponse,
}

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

// Token getter injected from auth context
let authTokenGetter: (() => Promise<string | null> | string | null) | null = null

export function setAuthTokenGetter(getter: () => Promise<string | null> | string | null) {
  authTokenGetter = getter
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {}
  let token: string | null = null

  if (authTokenGetter) {
    try {
      token = await authTokenGetter()
    } catch {
      // Ignore token getter errors
    }
  }

  if (!token && typeof window !== 'undefined') {
    token = localStorage.getItem('synaptifi_auth_token') || localStorage.getItem('autocfo_auth_token')
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  if (typeof window !== 'undefined') {
    const activeCompId = localStorage.getItem('synaptifi_active_company_id')
    if (activeCompId) {
      headers['X-Company-ID'] = activeCompId
    }
  }

  return headers
}

export async function checkHealth(): Promise<{ status: string; database: string }> {
  const res = await fetch(`${API_BASE_URL}/health`)
  if (!res.ok) throw new Error('Backend health check failed')
  return res.json()
}

export async function fetchEmailStatus(): Promise<EmailConfigStatus> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/email/status`, {
    headers: authHeaders,
  })
  if (!res.ok) throw new Error('Failed to fetch email status')
  return res.json()
}

export async function fetchStats(): Promise<DashboardStats> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/stats`, {
    headers: authHeaders,
  })
  if (!res.ok) throw new Error(`Failed to fetch stats: ${res.statusText}`)
  return res.json()
}

export async function fetchExceptions(): Promise<Invoice[]> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/exceptions/`, {
    headers: authHeaders,
  })
  if (!res.ok) throw new Error(`Failed to fetch exceptions: ${res.statusText}`)
  return res.json()
}

export async function resolveException(
  id: number,
  action: 'paid' | 'rejected',
  notes: string
): Promise<Invoice> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/exceptions/${id}/resolve`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, notes }),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to resolve exception (${res.status})`)
  }
  return res.json()
}

export async function acceptExceptionPartialMatch(
  invoiceId: number,
  customNotes?: string,
  ledgerId?: number
): Promise<AcceptExceptionPartialMatchResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/exceptions/${invoiceId}/accept-partial-match`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ custom_notes: customNotes, ledger_id: ledgerId }),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to accept partial match (${res.status})`)
  }
  return res.json()
}

export async function generateVendorDraftEmail(
  invoiceId: number
): Promise<GenerateVendorEmailResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/exceptions/${invoiceId}/generate-email`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to generate draft email (${res.status})`)
  }
  return res.json()
}

export async function sendVendorEmail(
  invoiceId: number,
  data?: {
    vendor_email?: string
    email_content?: string
  }
): Promise<SendVendorEmailResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/exceptions/${invoiceId}/send-email`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(data || {}),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to dispatch vendor email (${res.status})`)
  }
  return res.json()
}

export async function scanMultiTransactionMatches(
  invoiceId?: number
): Promise<MultiMatchScanResponse> {
  const authHeaders = await getAuthHeaders()
  const url = invoiceId
    ? `${API_BASE_URL}/api/reconciliation/multi-match/scan/${invoiceId}`
    : `${API_BASE_URL}/api/reconciliation/multi-match/scan`
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to scan multi-transaction matches (${res.status})`)
  }
  return res.json()
}

export async function applyMultiTransactionMatch(
  invoiceId: number,
  ledgerIds: number[],
  notes?: string
): Promise<ApplyMultiMatchResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/multi-match/apply`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      invoice_id: invoiceId,
      ledger_ids: ledgerIds,
      notes: notes || undefined,
    }),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to apply multi-transaction match (${res.status})`)
  }
  return res.json()
}

export async function rejectSplitCandidate(
  invoiceId: number,
  reason?: string
): Promise<RejectSplitCandidateResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/multi-match/reject`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      invoice_id: invoiceId,
      reason: reason || undefined,
    }),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to reject split candidate (${res.status})`)
  }
  return res.json()
}

export async function fetchPreIdentifiedSplitCandidates(): Promise<{
  status: string
  total_pre_identified: number
  candidates: PreIdentifiedSplitCandidate[]
}> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/multi-match/pre-identified`, {
    method: 'GET',
    headers: { ...authHeaders },
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to fetch pre-identified split candidates (${res.status})`)
  }
  return res.json()
}

export async function fetchSplitSettings(): Promise<SplitSettings> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/split-settings`, {
    method: 'GET',
    headers: { ...authHeaders },
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to fetch split settings (${res.status})`)
  }
  return res.json()
}

export async function updateSplitSettings(payload: {
  split_auto_accept_pct?: number | null
  split_auto_accept_amount?: number | null
}): Promise<SplitSettings> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/split-settings`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to update split settings (${res.status})`)
  }
  return res.json()
}

export async function autoAcceptQualifiedSplits(): Promise<AutoAcceptQualifiedResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/multi-match/auto-accept-qualified`, {
    method: 'POST',
    headers: { ...authHeaders },
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to auto-accept qualified splits (${res.status})`)
  }
  return res.json()
}

export async function approveVendorPattern(
  payload: ApproveVendorPatternRequest
): Promise<ApproveVendorPatternResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/vendor-association/approve-pattern`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to approve vendor pattern (${res.status})`)
  }
  return res.json()
}




export async function runReconciliation(
  options?: RunReconciliationOptions
): Promise<ReconciliationResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/agent/run-reconciliation`, {
    method: 'POST',
    headers: {
      ...authHeaders,
      ...(options ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options ? JSON.stringify(options) : undefined,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Reconciliation failed (${res.status})`)
  }
  return res.json()
}

export async function auditDuplicateMatches(): Promise<ReconciliationAuditReport> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/audit-duplicate-matches`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Audit failed (${res.status})`)
  }
  return res.json()
}

export async function resolveDuplicateMatches(): Promise<ResolveDuplicateMatchesResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reconciliation/resolve-duplicate-matches`, {
    method: 'POST',
    headers: authHeaders,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Duplicate resolution failed (${res.status})`)
  }
  return res.json()
}

export async function fetchInvoices(status?: string, limit: number = 1000): Promise<Invoice[]> {
  const authHeaders = await getAuthHeaders()
  const params = new URLSearchParams()
  if (status && status !== 'all') {
    params.set('status', status)
  }
  params.set('limit', String(limit))
  const qs = params.toString() ? `?${params.toString()}` : ''
  const res = await fetch(`${API_BASE_URL}/api/invoices/${qs}`, {
    headers: authHeaders,
  })
  if (!res.ok) throw new Error(`Failed to fetch invoices: ${res.statusText}`)
  return res.json()
}

export async function fetchAuditHistory(status?: string, startDate?: string, endDate?: string, limit: number = 1000): Promise<Invoice[]> {
  const authHeaders = await getAuthHeaders()
  const params = new URLSearchParams()
  if (status && status !== 'all') {
    params.set('status', status)
  }
  if (startDate) params.set('start_date', startDate)
  if (endDate) params.set('end_date', endDate)
  params.set('limit', String(limit))
  const qs = params.toString() ? `?${params.toString()}` : ''
  const res = await fetch(`${API_BASE_URL}/api/history${qs}`, {
    headers: authHeaders,
  })
  if (!res.ok) throw new Error(`Failed to fetch audit history: ${res.statusText}`)
  return res.json()
}

export async function createInvoice(data: {
  vendor_name: string
  amount: number
  due_date?: string
  invoice_date?: string
  ai_reconciliation_scheduled?: boolean
  payment_terms_days?: number
  invoice_number?: string
  vendor_email?: string
  resolution_notes?: string
}): Promise<Invoice> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/invoices/`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to create invoice (${res.status})`)
  }
  return res.json()
}

export async function processPaymentTermsReminders(): Promise<{
  success: boolean
  processed_count: number
  reminders_dispatched: number
  scan_date: string
  details: Array<{
    invoice_id: number
    invoice_number: string
    vendor_name: string
    amount: number
    user_email: string
    vendor_email: string
    due_date: string
    reconciliation_date: string
    user_dispatch: string
    vendor_dispatch: string
    status: string
  }>
}> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/invoices/process-payment-terms-reminders`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to process payment terms reminders (${res.status})`)
  }
  return res.json()
}

export async function sendInvoiceOverdueReminders(invoiceId: number): Promise<{
  success: boolean
  processed_count: number
  reminders_dispatched: number
  details: any[]
}> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/invoices/${invoiceId}/send-overdue-reminders`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to send overdue reminders for invoice #${invoiceId} (${res.status})`)
  }
  return res.json()
}

export async function uploadInvoiceFile(file: File): Promise<UploadInvoiceResponse> {
  const authHeaders = await getAuthHeaders()
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch(`${API_BASE_URL}/api/invoices/upload`, {
    method: 'POST',
    headers: authHeaders, // Browser automatically populates multipart/form-data boundary
    body: formData,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Upload failed with status ${res.status}`)
  }
  return res.json()
}

export async function uploadBankStatementFile(file: File): Promise<UploadInvoiceResponse> {
  const authHeaders = await getAuthHeaders()
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch(`${API_BASE_URL}/api/ledger/upload`, {
    method: 'POST',
    headers: authHeaders, // Browser automatically populates multipart/form-data boundary
    body: formData,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Bank statement upload failed with status ${res.status}`)
  }
  return res.json()
}

export async function getTaskStatus(taskId: string): Promise<TaskStatusResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/tasks/${taskId}`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to inspect task (${res.status})`)
  }
  return res.json()
}

export async function fetchLedgerSummary(): Promise<LedgerSummary> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/ledger/summary`, {
    headers: authHeaders,
  })
  if (!res.ok) throw new Error(`Failed to fetch ledger summary: ${res.statusText}`)
  return res.json()
}

export async function fetchLedger(isMatched?: boolean, limit: number = 5000): Promise<BankLedger[]> {
  const authHeaders = await getAuthHeaders()
  const params = new URLSearchParams()
  if (typeof isMatched === 'boolean') {
    params.set('is_matched', String(isMatched))
  }
  params.set('limit', String(limit))
  const qs = params.toString() ? `?${params.toString()}` : ''
  const res = await fetch(`${API_BASE_URL}/api/ledger/${qs}`, {
    headers: authHeaders,
  })
  if (!res.ok) throw new Error(`Failed to fetch bank ledger: ${res.statusText}`)
  return res.json()
}

export async function createLedgerEntry(data: {
  transaction_date: string
  received_amount: number
  description: string
}): Promise<BankLedger> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/ledger/`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to add ledger entry (${res.status})`)
  }
  return res.json()
}

export async function exportHistoryCSV(
  startDate?: string,
  endDate?: string,
  status?: string
): Promise<Blob> {
  const authHeaders = await getAuthHeaders()
  const params = new URLSearchParams()
  if (startDate) params.set('start_date', startDate)
  if (endDate) params.set('end_date', endDate)
  if (status && status !== 'all') params.set('status', status)
  const qs = params.toString() ? `?${params.toString()}` : ''

  const res = await fetch(`${API_BASE_URL}/api/history/export-csv${qs}`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    throw new Error(`Failed to export history CSV (${res.status})`)
  }
  return res.blob()
}

// ---------------------------------------------------------
// Module 2 & 3: Duplicate Transaction Review & Export APIs
// ---------------------------------------------------------

export async function fetchTransactionsForReview(): Promise<TransactionItem[]> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/transactions/review`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    throw new Error(`Failed to fetch transactions review queue (${res.status})`)
  }
  return res.json()
}

export async function resolveTransactionReview(
  txId: number,
  action: 'approve' | 'reject',
  notes?: string
): Promise<TransactionItem> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/transactions/review/${txId}`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, notes }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to resolve transaction review (${res.status})`)
  }
  return res.json()
}

export async function exportReconciledTransactionsCSV(): Promise<{ blob: Blob; filename: string }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/transactions/export-csv`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    throw new Error(`Failed to export reconciled CSV (${res.status})`)
  }

  let filename = 'auto_reconciled_transactions.csv'
  const disposition = res.headers.get('content-disposition')
  if (disposition && disposition.includes('filename=')) {
    filename = disposition.split('filename=')[1].replace(/"/g, '').trim()
  }

  const blob = await res.blob()
  return { blob, filename }
}

export async function ingestTransaction(
  vendor_name: string,
  amount: number,
  date?: string
): Promise<TransactionItem> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/transactions/ingest`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ vendor_name, amount, date }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to ingest transaction (${res.status})`)
  }
  return res.json()
}

export async function uploadAndCheckTransactionDocument(file: File): Promise<UploadAndCheckResponse> {
  const authHeaders = await getAuthHeaders()
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch(`${API_BASE_URL}/api/transactions/upload-and-check`, {
    method: 'POST',
    headers: { ...authHeaders },
    body: formData,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to extract and check transaction document (${res.status})`)
  }

  return res.json()
}

export async function importInvoicesBatch(
  invoices: ImportInvoiceBatchItem[]
): Promise<ImportInvoiceBatchResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/invoices/import-batch`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ invoices }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Batch invoice import failed (${res.status})`)
  }
  return res.json()
}

// ---------------------------------------------------------
// Bank Ledger Batch Import API
// ---------------------------------------------------------
export async function importLedgerBatch(
  transactions: ImportLedgerBatchItem[]
): Promise<ImportLedgerBatchResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/ledger/import-batch`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ transactions }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Batch ledger import failed (${res.status})`)
  }
  return res.json()
}

// ---------------------------------------------------------
// File Merge & Consolidation APIs
// ---------------------------------------------------------
export async function mergeFiles(
  files: File[],
  mergeType: 'invoices' | 'bank_ledger' = 'invoices'
): Promise<MergeProcessResponse> {
  const authHeaders = await getAuthHeaders()
  const formData = new FormData()
  for (const file of files) {
    formData.append('files', file)
  }
  formData.append('merge_type', mergeType)

  const res = await fetch(`${API_BASE_URL}/api/merge/process`, {
    method: 'POST',
    headers: { ...authHeaders },
    body: formData,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `File merge failed (${res.status})`)
  }

  return res.json()
}

export async function downloadMergedCSV(
  files: File[],
  mergeType: 'invoices' | 'bank_ledger' = 'invoices'
): Promise<{ blob: Blob; filename: string }> {
  const authHeaders = await getAuthHeaders()
  const formData = new FormData()
  for (const file of files) {
    formData.append('files', file)
  }
  formData.append('merge_type', mergeType)

  const res = await fetch(`${API_BASE_URL}/api/merge/download-csv`, {
    method: 'POST',
    headers: { ...authHeaders },
    body: formData,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Merged CSV download failed (${res.status})`)
  }

  let filename = `merged_${mergeType}.csv`
  const disposition = res.headers.get('content-disposition')
  if (disposition && disposition.includes('filename=')) {
    filename = disposition.split('filename=')[1].replace(/"/g, '').trim()
  }

  const blob = await res.blob()
  return { blob, filename }
}

// ---------------------------------------------------------
// AI Search Agent APIs (Find Invoice & Financial Intel)
// ---------------------------------------------------------
export async function queryAISearch(
  query: string,
  filters?: Record<string, any>
): Promise<AISearchQueryResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/search/ai-query`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, filters }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `AI Search query failed (${res.status})`)
  }

  return res.json()
}

export async function fetchSearchSuggestions(): Promise<string[]> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/search/suggestions`, {
    headers: authHeaders,
  })

  if (!res.ok) {
    return [
      "Acme Supplies 2026-09-15 payment kitni hai aur kya sabhi approved hai?",
      "Google vendor ki pending invoices kitni hai aur fire invoice hai ya nahi?",
      "AWS total payment kitni hai aur kya sabhi approved hai ya nahi?",
      "Kya koi exception ya unapproved invoice bachi hai?",
      "Total unpaid amount kitna hai aur kaunse vendors pending hain?",
    ]
  }

  return res.json()
}

// ---------------------------------------------------------
// Native Authentication API Endpoints
// ---------------------------------------------------------
export async function loginApi(payload: LoginPayload): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Failed to sign in. Please check your credentials.')
  }
  return res.json()
}

export async function registerApi(payload: RegisterPayload): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Failed to create account. Please try again.')
  }
  return res.json()
}

export async function memberLoginApi(payload: MemberLoginPayload): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/member-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Organization member sign-in failed. Please verify your Organization ID, email, and password.')
  }
  return res.json()
}

export async function oauthLoginApi(payload: OAuthPayload): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/oauth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'OAuth sign-in failed.')
  }
  return res.json()
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    throw new Error('Failed to retrieve user profile.')
  }
  return res.json()
}

// ---------------------------------------------------------
// Alerts & Issue Tracking APIs (48h Escalation & CSV Email)
// ---------------------------------------------------------
export async function fetchAlertIssues(includeResolved = false): Promise<AlertIssueListResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/alerts/issues?include_resolved=${includeResolved}`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch alert issues (${res.status})`)
  }
  return res.json()
}

export async function sendAlertReport(payload: SendAlertReportPayload): Promise<SendAlertReportResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/alerts/send-report`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to send alert report (${res.status})`)
  }
  return res.json()
}

export async function escalate48hIssue(invoiceId: number, userEmail?: string): Promise<{
  status: string
  invoice_id: number
  vendor_name: string
  recipient_email: string
  message: string
  dispatched_at: string
}> {
  const authHeaders = await getAuthHeaders()
  const url = `${API_BASE_URL}/api/alerts/escalate-48h/${invoiceId}${userEmail ? `?user_email=${encodeURIComponent(userEmail)}` : ''}`
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to trigger 48h escalation (${res.status})`)
  }
  return res.json()
}

export async function resolveAlertIssue(
  invoiceId: number,
  action: 'paid' | 'rejected',
  notes?: string
): Promise<{ status: string; invoice_id: number; new_status: string; resolution_notes: string }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/alerts/resolve/${invoiceId}`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, notes }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to resolve alert issue (${res.status})`)
  }
  return res.json()
}

// ---------------------------------------------------------
// Payment & Invoice Generation Reminders APIs
// ---------------------------------------------------------
export async function fetchReminders(
  userEmail?: string,
  category?: string,
  status?: string
): Promise<ReminderItem[]> {
  const authHeaders = await getAuthHeaders()
  const params = new URLSearchParams()
  if (userEmail) params.append('user_email', userEmail)
  if (category && category !== 'all') params.append('category', category)
  if (status && status !== 'all') params.append('status', status)

  const queryStr = params.toString() ? `?${params.toString()}` : ''
  const res = await fetch(`${API_BASE_URL}/api/reminders/${queryStr}`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch reminders (${res.status})`)
  }
  return res.json()
}

export async function createReminder(payload: ReminderCreatePayload): Promise<ReminderItem> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reminders/`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to create reminder (${res.status})`)
  }
  return res.json()
}

export async function updateReminder(
  id: number,
  payload: ReminderUpdatePayload
): Promise<ReminderItem> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reminders/${id}`, {
    method: 'PUT',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to update reminder (${res.status})`)
  }
  return res.json()
}

export async function deleteReminder(id: number): Promise<{ status: string; id: number }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/reminders/${id}`, {
    method: 'DELETE',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to delete reminder (${res.status})`)
  }
  return res.json()
}

export async function sendReminderNow(
  id: number,
  userEmail?: string
): Promise<{ status: string; reminder_id: number; recipient_email: string; subject: string; message: string }> {
  const authHeaders = await getAuthHeaders()
  const url = `${API_BASE_URL}/api/reminders/${id}/send-now${userEmail ? `?user_email=${encodeURIComponent(userEmail)}` : ''}`
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to send reminder (${res.status})`)
  }
  return res.json()
}

// ---------------------------------------------------------
// Razorpay Billing & Subscriptions API Services
// ---------------------------------------------------------
export async function fetchBillingPlans(): Promise<PlanDetail[]> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/billing/plans`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch subscription plans (${res.status})`)
  }
  return res.json()
}

export async function fetchBillingStatus(): Promise<BillingStatusResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/billing/status`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch billing status (${res.status})`)
  }
  return res.json()
}

export async function startFreeTrial(): Promise<BillingStatusResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/billing/start-trial`, {
    method: 'POST',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to activate free trial (${res.status})`)
  }
  return res.json()
}

export async function subscribeToPlan(
  planId: string,
  returnUrl?: string
): Promise<BillingSubscribeResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/billing/subscribe`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      plan_id: planId,
      return_url: returnUrl || `${window.location.origin}/billing?status=success&plan=${planId}`,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail?.message || err.detail || `Failed to create subscription link (${res.status})`)
  }
  return res.json()
}

export async function simulateWebhook(
  event: string,
  planId: string = 'pro'
): Promise<{ status: string; event: string; result: any }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/billing/simulate-webhook`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event,
      plan_id: planId,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to simulate webhook (${res.status})`)
  }
  return res.json()
}

export async function fetchSubscriptionHistory(): Promise<SubscriptionHistoryResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/billing/history`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch subscription history (${res.status})`)
  }
  return res.json()
}

// ---------------------------------------------------------
// Customer Support & AI Helpdesk (24-48h SLA & Strict Guardrail)
// ---------------------------------------------------------

export async function fetchSupportTickets(): Promise<SupportTicketListResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/support/tickets`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch support tickets (${res.status})`)
  }
  return res.json()
}

export async function createSupportTicket(formData: FormData): Promise<SupportTicketItem> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/support/tickets`, {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to create support ticket (${res.status})`)
  }
  return res.json()
}

export async function sendSupportChat(
  query: string,
  category?: string
): Promise<SupportChatResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/support/chat`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, category }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Support chat request failed (${res.status})`)
  }
  return res.json()
}

export function getTicketAttachmentUrl(ticketNumber: string): string {
  return `${API_BASE_URL}/api/support/tickets/${encodeURIComponent(ticketNumber)}/attachment`
}

// ============================================================================
// Multi-Company, Team, RBAC, Audit & Stripe Client APIs
// ============================================================================

export async function fetchCompanies(): Promise<CompanyListResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/companies`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch companies (${res.status})`)
  }
  return res.json()
}

export async function createCompany(data: CompanyCreatePayload): Promise<Company> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/companies`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    const msg = typeof err.detail === 'object' ? err.detail.message : err.detail
    throw new Error(msg || `Failed to create company (${res.status})`)
  }
  return res.json()
}

export async function updateCompany(id: number, data: Partial<CompanyCreatePayload>): Promise<Company> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/companies/${id}`, {
    method: 'PATCH',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to update company (${res.status})`)
  }
  return res.json()
}

export async function deleteCompany(id: number): Promise<{ status: string }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/companies/${id}`, {
    method: 'DELETE',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to delete company (${res.status})`)
  }
  return res.json()
}

export async function fetchTeamMembers(): Promise<TeamMemberListResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/team/members`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch team members (${res.status})`)
  }
  return res.json()
}

export async function inviteTeamMember(data: TeamInvitePayload): Promise<TeamInviteResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/team/invite`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    const msg = typeof err.detail === 'object' ? err.detail.message : err.detail
    throw new Error(msg || `Failed to invite team member (${res.status})`)
  }
  return res.json()
}

export async function acceptTeamInvite(token: string): Promise<any> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/team/accept-invite`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to accept invitation (${res.status})`)
  }
  return res.json()
}

export async function removeTeamMember(memberId: number): Promise<any> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/team/members/${memberId}`, {
    method: 'DELETE',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to remove member (${res.status})`)
  }
  return res.json()
}

export async function fetchRoles(): Promise<RoleListResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/roles`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch roles (${res.status})`)
  }
  return res.json()
}

export async function createCustomRole(data: RoleCreatePayload): Promise<Role> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/roles`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    const msg = typeof err.detail === 'object' ? err.detail.message : err.detail
    throw new Error(msg || `Failed to create custom role (${res.status})`)
  }
  return res.json()
}

export async function deleteCustomRole(roleId: number): Promise<any> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/roles/${roleId}`, {
    method: 'DELETE',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to delete role (${res.status})`)
  }
  return res.json()
}

export async function fetchPermissions(): Promise<PermissionListResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/permissions`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch permissions (${res.status})`)
  }
  return res.json()
}

export async function fetchAuditLogs(params?: { company_id?: number; resource_type?: string }): Promise<AuditLogListResponse> {
  const authHeaders = await getAuthHeaders()
  const searchParams = new URLSearchParams()
  if (params?.company_id) searchParams.append('company_id', String(params.company_id))
  if (params?.resource_type) searchParams.append('resource_type', params.resource_type)
  const qs = searchParams.toString() ? `?${searchParams.toString()}` : ''

  const res = await fetch(`${API_BASE_URL}/api/audit-logs${qs}`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch audit logs (${res.status})`)
  }
  return res.json()
}

export async function fetchApiKeys(): Promise<ApiKeyItem[]> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/api-keys`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch API keys (${res.status})`)
  }
  return res.json()
}

export async function createApiKey(name: string, scopes: string = 'read,write'): Promise<ApiKeyItem> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/api-keys`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, scopes }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to create API key (${res.status})`)
  }
  return res.json()
}

export async function revokeApiKey(keyId: number): Promise<any> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/api-keys/${keyId}`, {
    method: 'DELETE',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to revoke API key (${res.status})`)
  }
  return res.json()
}

export async function fetchWebhooks(): Promise<WebhookItem[]> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/webhooks`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch webhooks (${res.status})`)
  }
  return res.json()
}

export async function createWebhook(url: string, events: string = '*'): Promise<WebhookItem> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/webhooks`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, events }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to create webhook (${res.status})`)
  }
  return res.json()
}

export async function deleteWebhook(webhookId: number): Promise<any> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/webhooks/${webhookId}`, {
    method: 'DELETE',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to delete webhook (${res.status})`)
  }
  return res.json()
}

export async function createStripeCheckoutSession(payload?: StripeCheckoutSessionRequest): Promise<StripeCheckoutSessionResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/billing/stripe/checkout-session`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || { plan_id: 'business' }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to initialize Stripe checkout (${res.status})`)
  }
  return res.json()
}

export async function createStripePortalSession(): Promise<StripePortalSessionResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/billing/stripe/portal-session`, {
    method: 'POST',
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to open customer portal (${res.status})`)
  }
  return res.json()
}

export async function fetchCashFlowAnalytics(
  forecastDays: number = 30,
  consolidated: boolean = false,
  companyId?: number
): Promise<CashFlowAnalyticsResponse> {
  const authHeaders = await getAuthHeaders()
  const params = new URLSearchParams()
  params.set('forecast_days', String(forecastDays))
  if (consolidated) params.set('consolidated', 'true')
  if (companyId) params.set('company_id', String(companyId))

  const res = await fetch(`${API_BASE_URL}/api/cash-flow/analytics?${params.toString()}`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `Failed to fetch cash flow analytics (${res.status})`)
  }
  return res.json()
}

export async function scanPartialMatches(): Promise<PartialMatchScanResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/candidates`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to scan partial matches (${res.status})`)
  }
  return res.json()
}

export async function fetchPartialMatchingStats(): Promise<PartialMatchingStatsResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/stats`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to fetch partial stats (${res.status})`)
  }
  return res.json()
}

export async function acceptPartialMatch(
  payload: AcceptPartialMatchRequest
): Promise<AcceptPartialMatchResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/accept`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to accept partial match (${res.status})`)
  }
  return res.json()
}

export async function rejectPartialMatch(
  payload: RejectPartialMatchRequest
): Promise<{ status: string; message: string }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/reject`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to reject partial match (${res.status})`)
  }
  return res.json()
}

export async function sendRemainderNotice(
  invoiceId: number,
  customMessage?: string
): Promise<{ status: string; message: string; email_recipient: string }> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/send-remainder-notice`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ invoice_id: invoiceId, custom_message: customMessage || undefined }),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to send remainder notice (${res.status})`)
  }
  return res.json()
}

export async function approvePartialInvoiceComplete(
  invoiceId: number,
  notes?: string
): Promise<ApprovePartialCompleteResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/invoices/${invoiceId}/approve-complete`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: notes || undefined }),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to approve invoice #${invoiceId} as complete (${res.status})`)
  }
  return res.json()
}

export async function fetchPartialSettings(): Promise<PartialSettings> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/settings`, {
    headers: authHeaders,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to fetch partial settings (${res.status})`)
  }
  return res.json()
}

export async function updatePartialSettings(
  payload: PartialSettingsUpdateRequest
): Promise<PartialSettings> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/settings`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to update partial settings (${res.status})`)
  }
  return res.json()
}

export async function autoApproveQualifiedPartials(): Promise<AutoApproveQualifiedPartialsResponse> {
  const authHeaders = await getAuthHeaders()
  const res = await fetch(`${API_BASE_URL}/api/partial-matching/auto-approve-qualified`, {
    method: 'POST',
    headers: authHeaders,
  })
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Failed to auto-approve qualified partial invoices (${res.status})`)
  }
  return res.json()
}





export async function fetchUnallocated(offset: number): Promise<{total: number, items: BankLedger[]}> {
  const response = await fetch(`${API_BASE_URL}/api/reconciliation/unallocated?offset=${offset}`, {
    headers: await getAuthHeaders(),
  })
  if (!response.ok) throw new Error('Unable to load unallocated payments')
  return response.json()
}
