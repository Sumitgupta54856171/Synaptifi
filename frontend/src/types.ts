export type InvoiceStatusType = 'pending' | 'paid' | 'exception_human_review' | 'rejected' | 'partial_payment'

export interface Invoice {
  id: number
  invoice_number?: string | null
  user_id?: number | null
  company_id?: number | null
  vendor_name: string
  amount: number
  invoice_date?: string | null
  ai_reconciliation_scheduled?: boolean
  payment_terms_days?: number | null
  due_date: string
  reconciliation_date?: string | null
  status: InvoiceStatusType
  vendor_email?: string | null
  draft_email_content?: string | null
  matched_ledger_id?: number | null
  matched_ledger_ids?: string | null
  reasoning?: string | null
  resolution_notes?: string | null
  reminder_sent_at?: string | null
  vendor_reminder_sent_at?: string | null
  tax_applied?: boolean
  tax_details?: InvoiceTaxResponse | null
  created_at?: string
  updated_at?: string
}

export interface SendVendorEmailResponse {
  status: string
  message: string
  invoice_id: number
  vendor_email: string
  email_content: string
  is_real_email?: boolean
  sender_email?: string | null
}

export interface GenerateVendorEmailResponse {
  invoice_id: number
  vendor_name: string
  vendor_email: string
  draft_email_content: string
}

export interface EmailConfigStatus {
  is_configured: boolean
  sender_email?: string | null
}

export interface BankLedger {
  allocations?: { invoice_id: number; amount: number }[]
  id: number
  reference_id?: string | null
  user_id?: number | null
  company_id?: number | null
  transaction_date: string
  received_amount: number
  description: string
  is_matched: boolean
  matched_invoice_id?: number | null
  created_at?: string
  updated_at?: string
}

export interface LedgerSummary {
  total_deposits: number
  total_transactions: number
  matched_count: number
  matched_amount: number
  unmatched_count: number
  unmatched_amount: number
}

export interface DashboardStats {
  total_invoices: number
  pending_count: number
  paid_count: number
  exception_count: number
  rejected_count: number
  total_invoice_amount: number
  total_ledger_amount: number
  reconciliation_rate_percent: number
}

export interface ReconciliationDetail {
  invoice_id: number
  invoice_number?: string | null
  vendor_name: string
  amount: number
  status: string
  notes?: string | null
  matched_ledger_id?: number | null
}

export interface MatchingSettings {
  preview: boolean
  retry_exceptions: boolean
  combination_limit: number
  allow_many_to_one: boolean
  verify_relationships: boolean
  match_by_value: boolean
  complete_partials: boolean
  detect_partials: boolean
}

export interface RunReconciliationOptions extends Partial<MatchingSettings> {
  special_instructions?: string
  expected_fee_pct?: number
  max_fee_amount?: number
}

export interface DuplicateMatchDetail {
  ledger_id: number
  ledger_reference?: string | null
  ledger_amount: number
  ledger_description: string
  matched_invoice_ids: number[]
  matched_invoices: {
    id: number
    invoice_number?: string | null
    vendor_name: string
    amount: number
    status: string
  }[]
}

export interface ReconciliationAuditReport {
  status: 'clean' | 'duplicate_detected' | 'discrepancy_detected' | string
  is_clean: boolean
  duplicate_count: number
  total_invoices_count: number
  total_invoices_amount: number
  total_transactions_count: number
  total_transactions_amount: number
  total_paid_invoices_amount: number
  total_matched_transactions_amount: number
  total_partial_received?: number
  total_approved_fees?: number
  paid_vs_matched_difference: number
  duplicate_matches: DuplicateMatchDetail[]
  recommendations: string[]
}

export interface ResolveDuplicateMatchesResponse {
  status: string
  resolved_count: number
  details: any[]
  updated_audit: ReconciliationAuditReport
}

export interface ReconciliationResponse {
  preview: boolean
  tool_calls?: { database_agent: number; decision: number }
  ai_requests: number
  ai_responses: number
  ai_reviewed: number
  ai_aliases: number
  retried: number
  warnings: string[]
  status: string
  message: string
  total_processed: number
  reconciled_paid_count: number
  flagged_exception_count: number
  partial_count: number
  scheduled_count: number
  unallocated_count: number
  details: ReconciliationDetail[]
}

export interface BannerNotification {
  type: 'success' | 'destructive' | 'info'
  message: string
  subMessage?: string
}

export interface UploadInvoiceResponse {
  task_id: string
  status: string
  message: string
  filename: string
}

export interface ExtractedInvoiceSummary {
  invoice_id: number
  invoice_number?: string | null
  user_id?: number | null
  vendor_name: string
  amount: number
  due_date: string
  status: string
  reasoning?: string | null
}

export interface ExtractedBankTransactionSummary {
  id: number
  reference_id?: string | null
  user_id?: number | null
  transaction_date: string
  received_amount: number
  description: string
  is_matched: boolean
}

export interface TaskStatusResponse {
  task_id: string
  status: 'PENDING' | 'STARTED' | 'PROGRESS' | 'SUCCESS' | 'FAILURE' | string
  message?: string | null
  result?: {
    total_extracted?: number
    invoices?: ExtractedInvoiceSummary[]
    invoice_id?: number
    vendor_name?: string
    amount?: number
    due_date?: string
    status?: string
    reasoning?: string | null
    // Bank Statement fields
    transactions?: ExtractedBankTransactionSummary[]
    total_amount?: number
    message?: string
  } | null
  error?: string | null
}

export interface DuplicateGroupMember {
  page_number?: number | null
  invoice_number?: string | null
  vendor_name: string
  amount: number
  date: string
  is_primary?: boolean
}

export interface DuplicateGroup {
  group_id: string
  group_name: string
  vendor_name: string
  amount: number
  confidence_score: number
  category: string
  reason: string
  verification_checklist?: string
  matching_fields?: string[]
  differing_fields?: string[]
  invoices: DuplicateGroupMember[]
}

export interface TransactionItem {
  id: number
  vendor_name: string
  amount: number
  date: string
  status: 'pending' | 'needs_human_review' | 'auto_reconciled' | 'duplicate_rejected' | string
  confidence_score?: number | null
  reason?: string | null
  created_at: string
  page_number?: number | null
  invoice_number?: string | null
  is_duplicate?: boolean
  category?: 'High-Confidence Duplicate' | 'Likely Duplicate' | 'Potential Duplicate — Human Review' | 'Unique' | string | null
  duplicate_group_id?: string | null
  duplicate_group_name?: string | null
  duplicate_of_pages?: number[]
  duplicate_of_page?: number | null
  duplicate_of_vendor?: string | null
  matching_fields?: string[]
  differing_fields?: string[]
  verification_checklist?: string | null
  currency?: string | null
  customer_name?: string | null
  description?: string | null
  service_period?: string | null
  po_number?: string | null
}

export interface ReviewResolutionResponse {
  id: number
  vendor_name: string
  amount: number
  date: string
  status: string
  confidence_score?: number | null
  reason?: string | null
  created_at: string
}

export interface MultiMatchTransactionItem {
  id: number
  transaction_date: string
  received_amount: number
  description: string
}

export interface MultiMatchEvidence {
  invoice_reference_match: boolean
  vendor_match: boolean
  currency_match: boolean
  date_window_match: boolean
  amount_match: boolean
}

export interface MultiMatchCandidate {
  invoice_id: number
  invoice_number?: string
  vendor?: string
  vendor_name: string
  invoice_amount: number
  paid_amount?: number
  remaining_amount?: number
  currency?: string
  due_date: string
  status?: string
  match_type?: string
  transaction_count?: number
  bank_transaction_ids?: number[]
  transaction_amounts?: number[]
  sum_of_transactions?: number
  combined_amount: number
  difference: number
  amount_difference?: number
  confidence?: number
  confidence_score: number
  evidence?: MultiMatchEvidence
  reason?: string
  reasoning: string
  requires_human_review?: boolean
  transactions: MultiMatchTransactionItem[]
}

export interface MultiMatchScanResponse {
  status: string
  total_exceptions_scanned: number
  matches_found: number
  candidates: MultiMatchCandidate[]
  rejected_candidates?: any[]
  ambiguous_matches?: any[]
  summary?: Record<string, any>
}

export interface ApplyMultiMatchRequest {
  invoice_id: number
  ledger_ids: number[]
  notes?: string
}

export interface ApplyMultiMatchResponse {
  status: string
  message: string
  invoice_id: number
  vendor_name: string
  invoice_amount: number
  reconciled_amount: number
  matched_ledger_ids: number[]
  resolution_notes: string
}

export interface PreIdentifiedSplitTransaction {
  id: number
  amount: number
  transaction_date: string
  description: string
  is_matched: boolean
  party_name?: string
}

export interface PreIdentifiedSplitCandidate {
  candidate_id?: string
  invoice_id: number
  invoice_number?: string
  vendor_name: string
  invoice_amount: number
  total_ledger_amount: number
  shortfall: number
  coverage_pct: number
  status: string
  reasoning: string
  confidence: number
  match_type: string
  requires_human_review: boolean
  combination_index?: number
  total_combinations?: number
  transactions: PreIdentifiedSplitTransaction[]
}

export interface ApproveVendorPatternRequest {
  vendor_name: string
  bank_party_name: string
  source_invoice_id?: number
  notes?: string
}

export interface ApproveVendorPatternResponse {
  status: string
  message: string
  association_id: number
  vendor_name: string
  bank_party_name: string
}

export interface SplitSettings {
  status: string
  split_auto_accept_pct?: number | null
  split_auto_accept_amount?: number | null
  message?: string | null
}

export interface AutoAcceptQualifiedResponse {
  status: string
  auto_accepted_count: number
  invoice_ids: number[]
  message: string
}

export interface RejectSplitCandidateResponse {
  status: string
  message: string
  invoice_id: number
  invoice_status: string
}

// ---------------------------------------------------------
// File Merge & Consolidation Types
// ---------------------------------------------------------
export interface FileMergeSummaryItem {
  filename: string
  row_count: number
  file_size: number
  amount_sum: number
}

export interface MergedInvoiceRow {
  vendor_name: string
  amount: number
  due_date: string
  invoice_number?: string
  description?: string
  source_file: string
}

export interface MergedBankLedgerRow {
  transaction_date: string
  received_amount: number
  description: string
  reference_id?: string
  source_file: string
}

export interface MergeProcessResponse {
  status: string
  merge_type: 'invoices' | 'bank_ledger'
  total_files: number
  total_rows: number
  total_amount: number
  files_summary: FileMergeSummaryItem[]
  rows: Array<MergedInvoiceRow | MergedBankLedgerRow | any>
  csv_content: string
}

export interface ImportLedgerBatchItem {
  transaction_date: string
  received_amount: number
  description: string
  reference_id?: string
}

export interface ImportLedgerBatchResponse {
  status: string
  imported_count: number
  message: string
}

export interface ImportInvoiceBatchItem {
  vendor_name: string
  amount: number
  due_date?: string
  invoice_number?: string
  description?: string
  status?: string
}

export interface ImportInvoiceBatchResponse {
  success: boolean
  imported_count: number
  message: string
  invoice_ids: number[]
}

export interface UploadAndCheckResponse {
  success: boolean
  filename: string
  total_extracted: number
  total_invoices_analyzed?: number
  high_confidence_duplicates?: number
  likely_duplicates?: number
  potential_duplicates?: number
  unique_invoices?: number
  duplicate_count: number
  unique_count: number
  has_duplicates: boolean
  overall_duplicate_risk?: 'High' | 'Medium' | 'Low' | string
  duplicate_groups?: DuplicateGroup[]
  transactions: TransactionItem[]
  message: string
}

// ---------------------------------------------------------
// AI Search Agent Types (Find Invoice & Financial Intel)
// ---------------------------------------------------------
export interface AISearchInvoiceItem {
  id: number
  invoice_number?: string | null
  user_id?: number | null
  vendor_name: string
  amount: number
  due_date: string
  status: string
  vendor_email?: string | null
  matched_ledger_id?: number | null
  reasoning?: string | null
  resolution_notes?: string | null
  created_at?: string | null
}

export interface AISearchTransactionItem {
  id: number
  reference_id?: string | null
  user_id?: number | null
  transaction_date: string
  received_amount: number
  description: string
  is_matched: boolean
  matched_invoice_id?: number | null
  matched_invoice_vendor?: string | null
  matched_invoice_amount?: number | null
  matched_invoice_status?: string | null
}

export interface AISearchSummary {
  total_invoices: number
  total_amount: number
  paid_amount: number
  pending_amount: number
  exception_amount: number
  rejected_amount: number
  all_approved: boolean
  approved_count: number
  pending_count: number
  exception_count: number
  rejected_count: number
  has_matching_invoice: boolean
  has_exceptions_or_flags: boolean
  total_transactions?: number
  matched_transactions_count?: number
  unmatched_transactions_count?: number
  total_transaction_amount?: number
  has_matching_transaction?: boolean
  searched_transaction_id?: number | null
}

export interface AISearchQueryResponse {
  query: string
  ai_answer: string
  intent: string
  extracted_entities: {
    vendor_name?: string | null
    target_date?: string | null
    amount?: number | null
    status?: string | null
    detected_language?: string
  }
  summary: AISearchSummary
  invoices: AISearchInvoiceItem[]
  matched_transactions: AISearchTransactionItem[]
  suggested_followups: string[]
}

// ---------------------------------------------------------
// Native Authentication & User Profile Types
// ---------------------------------------------------------
export interface AuthUser {
  id: number
  email: string
  full_name: string
  country: string
  auth_provider: string
  role: string
  current_plan_id?: string
  organization_id?: number | null
  organization_name?: string | null
  company_id?: number | null
  avatar_url?: string | null
  created_at: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user: AuthUser
}

export interface LoginPayload {
  email: string
  password: string
}

export interface MemberLoginPayload {
  organization_id: string
  email: string
  password: string
}

export interface RegisterPayload {
  email: string
  password: string
  full_name: string
  country: string
  plan_id?: string
  organization_name?: string
}

export interface OAuthPayload {
  provider: 'google' | 'github'
  email: string
  full_name: string
  country?: string
  avatar_url?: string
}

// ---------------------------------------------------------
// Alerts & Issue Tracking Types (48h Escalation & CSV Email)
// ---------------------------------------------------------
export interface AlertIssueItem {
  id: number
  invoice_id: number
  invoice_number?: string | null
  user_id?: number | null
  vendor_name: string
  amount: number
  due_date: string
  status: string
  issue_description: string
  created_at: string
  hours_open: number
  is_overdue_48h: boolean
  escalated_48h: boolean
  vendor_email?: string | null
  matched_ledger_id?: number | null
}

export interface AlertIssueListResponse {
  total_issues: number
  open_count: number
  overdue_48h_count: number
  resolved_count: number
  total_at_risk_amount: number
  issues: AlertIssueItem[]
}

export interface SendAlertReportPayload {
  recipient_email: string
  include_resolved?: boolean
}

export interface SendAlertReportResponse {
  success: boolean
  message: string
  total_issues_reported: number
  recipient_email: string
  csv_filename: string
  csv_content: string
}

// ---------------------------------------------------------
// Payment & Invoice Generation Reminders Types
// ---------------------------------------------------------
export interface ReminderItem {
  id: number
  user_id?: number | null
  user_email: string
  title: string
  category: 'payment_due' | 'invoice_generation' | 'audit' | 'custom' | string
  vendor_name?: string | null
  invoice_id?: number | null
  amount?: number | null
  remind_date: string
  frequency: 'once' | 'daily' | 'every_48h' | 'weekly' | string
  status: 'active' | 'completed' | 'snoozed' | string
  notes?: string | null
  last_sent_at?: string | null
  created_at: string
}

export interface ReminderCreatePayload {
  title: string
  category?: string
  vendor_name?: string
  invoice_id?: number
  amount?: number
  remind_date: string
  frequency?: string
  notes?: string
  user_email?: string
}

export interface ReminderUpdatePayload {
  title?: string
  category?: string
  status?: string
  remind_date?: string
  frequency?: string
  notes?: string
}

// ---------------------------------------------------------
// Razorpay Subscription & Usage Tracking Types
// ---------------------------------------------------------
export interface PlanFeatures {
  ai_reconciliation: boolean
  duplicate_review: boolean
  merge_invoice: boolean
  alert_system: boolean
  email_service: boolean
  ai_split: boolean
  auto_ingestion: boolean
  multi_company?: boolean
  rbac?: boolean
  custom_roles?: boolean
  audit_logs?: boolean
  api_keys?: boolean
  webhooks?: boolean
}

export interface PlanDetail {
  id: 'trial' | 'starter' | 'pro' | 'business' | 'enterprise' | string
  name: string
  tagline: string
  price_usd: number
  price_inr: number
  invoice_limit: number
  duration_days: number
  popular?: boolean
  features: PlanFeatures
  description: string
}

export interface BillingStatusResponse {
  user_id: number
  email: string
  full_name: string
  current_plan_id: 'trial' | 'starter' | 'pro' | 'business' | 'enterprise' | string
  plan_name: string
  subscription_status: 'trialing' | 'active' | 'halted' | 'cancelled' | 'expired' | string
  is_trial: boolean
  trial_days_remaining?: number | null
  trial_hours_remaining?: number | null
  trial_ends_at?: string | null
  billing_cycle_start?: string | null
  billing_cycle_end?: string | null
  invoices_processed_count: number
  invoices_limit: number
  invoices_remaining: number
  usage_percentage: number
  is_limit_reached: boolean
  features: PlanFeatures
  razorpay_customer_id?: string | null
  razorpay_subscription_id?: string | null
}

export interface BillingSubscribeRequest {
  plan_id: string
  return_url?: string
}

export interface BillingSubscribeResponse {
  status: string
  payment_link_id: string
  payment_url: string
  plan_id: string
  plan_name: string
  amount_usd: number
  amount_inr: number
  amount_paise: number
  currency: string
  key_id: string
  customer: {
    id: string
    name: string
    email: string
  }
  callback_url: string
}

export interface SubscriptionHistoryItem {
  id: number
  plan_id: string
  plan_name: string
  amount_usd: number
  amount_inr: number
  currency: string
  status: string
  payment_reference: string
  payment_method: string
  invoices_processed_count: number
  invoices_limit: number
  billing_cycle_start: string
  billing_cycle_end: string
  created_at: string
  receipt_url?: string | null
}

export interface SubscriptionHistoryResponse {
  items: SubscriptionHistoryItem[]
  total_count: number
}

export interface SupportTicketItem {
  id: number
  ticket_number: string
  user_id: number
  user_email: string
  subject: string
  category: string
  priority: 'low' | 'medium' | 'high' | 'critical' | string
  message: string
  attachment_filename?: string | null
  attachment_url?: string | null
  status: 'open' | 'in_progress' | 'resolved' | 'closed' | string
  expected_sla_hours: number
  sla_deadline: string
  ai_response?: string | null
  human_notes?: string | null
  created_at: string
  updated_at: string
  time_remaining_hours?: number | null
  sla_status?: 'within_sla' | 'approaching_sla' | 'breached' | 'resolved' | string | null
}

export interface SupportTicketListResponse {
  items: SupportTicketItem[]
  total_count: number
  open_count: number
  sla_24h_count: number
  sla_48h_count: number
}

export interface SupportChatRequest {
  query: string
  category?: string
  conversation_id?: string
}

export interface SupportChatResponse {
  query: string
  in_scope: boolean
  answer: string
  confidence: number
  suggested_followups: string[]
  reference_docs: string[]
  timestamp: string
}

// ============================================================================
// Multi-Company, Team, RBAC & Stripe Types
// ============================================================================

export interface Company {
  id: number
  organization_id: number
  name: string
  legal_name?: string | null
  tax_id?: string | null
  currency: string
  country: string
  fiscal_year_start: string
  is_active: boolean
  is_default: boolean
  created_at: string
}

export interface CompanyCreatePayload {
  name: string
  legal_name?: string
  tax_id?: string
  currency?: string
  country?: string
  fiscal_year_start?: string
}

export interface CompanyListResponse {
  items: Company[]
  total_count: number
  active_company_id?: number | null
  max_companies: number
}

export interface TeamMember {
  id: number
  user_id: number
  full_name: string
  email: string
  role_id: number
  role_code: string
  role_name: string
  company_ids: number[]
  company_names: string[]
  is_active: boolean
  joined_at: string
}

export interface TeamMemberListResponse {
  items: TeamMember[]
  total_count: number
  max_seats: number
}

export interface TeamInvitePayload {
  email: string
  role_id: number
  company_ids: number[]
}

export interface TeamInviteResponse {
  id: number
  email: string
  token: string
  role_id: number
  company_ids: number[]
  expires_at: string
  invite_url: string
}

export interface Role {
  id: number
  name: string
  code: string
  description?: string | null
  is_system: boolean
  permissions: string[]
}

export interface RoleListResponse {
  items: Role[]
  total_count: number
}

export interface RoleCreatePayload {
  name: string
  description?: string
  permissions: string[]
}

export interface Permission {
  key: string
  description: string
  category: string
}

export interface PermissionListResponse {
  items: Permission[]
}

export interface AuditLogItem {
  id: number
  organization_id?: number | null
  company_id?: number | null
  user_id?: number | null
  user_email?: string | null
  action: string
  resource_type: string
  resource_id?: string | null
  details?: string | null
  ip_address?: string | null
  created_at: string
}

export interface AuditLogListResponse {
  items: AuditLogItem[]
  total_count: number
}

export interface ApiKeyItem {
  id: number
  name: string
  key_prefix: string
  scopes: string
  is_active: boolean
  created_at: string
  last_used_at?: string | null
  token?: string
}

export interface WebhookItem {
  id: number
  url: string
  secret: string
  events: string
  is_active: boolean
  created_at: string
}

export interface StripeCheckoutSessionRequest {
  plan_id: string
  success_url?: string
  cancel_url?: string
}

export interface StripeCheckoutSessionResponse {
  status: string
  session_id: string
  checkout_url: string
  customer_id: string
  plan_id: string
  plan_name: string
  amount_usd: number
  currency: string
  publishable_key: string
}

export interface StripePortalSessionResponse {
  status: string
  portal_url: string
  customer_id: string
}

export interface ScenarioAssumptions {
  scenario_name: 'base' | 'conservative' | 'stress' | 'optimistic'
  collection_delay_days: number
  collection_realization_rate: number
  opex_adjustment_rate: number
  unexpected_expense: number
  description: string
}

export interface CashFlowTraceItem {
  id: string
  date: string
  amount: number
  flow_type: 'inflow' | 'outflow'
  category: 'operating' | 'investing' | 'financing' | 'unclassified'
  source_type: string
  source_ref?: string | null
  description: string
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'
  notes?: string | null
}

export interface CashFlowForecastPoint {
  date: string
  day_offset: number
  starting_balance: number
  projected_inflows: number
  projected_outflows: number
  net_cash_flow: number
  projected_balance: number
  conservative_balance: number
  stress_balance?: number
  optimistic_balance: number
  operating_inflow?: number
  operating_outflow?: number
  investing_inflow?: number
  investing_outflow?: number
  financing_inflow?: number
  financing_outflow?: number
  confidence?: 'HIGH' | 'MEDIUM' | 'LOW'
  trace_items?: CashFlowTraceItem[]
}

export interface WeeklyCashFlowSummary {
  week_number: number
  start_date: string
  end_date: string
  opening_cash: number
  operating_inflows: number
  operating_outflows: number
  investing_cash_flow: number
  financing_cash_flow: number
  net_cash_flow: number
  closing_cash: number
  cash_buffer: number
  buffer_surplus_deficit: number
  is_buffer_breached: boolean
  confidence: 'HIGH' | 'MEDIUM' | 'LOW'
  items_count: number
}

export interface CashFlowAgingBucket {
  bucket: string
  amount: number
  count: number
  percentage: number
}

export interface CashFlowAnomaly {
  id: string
  risk_type?: string
  severity: 'critical' | 'warning' | 'info' | 'success'
  title: string
  description: string
  trigger?: string
  affected_amount?: number | null
  affected_date?: string | null
  evidence?: string
  recommended_action: string
  action_type?: string | null
}

export interface CashFlowCategoryBreakdown {
  category: string
  classification?: 'operating' | 'investing' | 'financing' | 'unclassified'
  inflow: number
  outflow: number
  net: number
}

export interface ForecastVariancePoint {
  date: string
  period_label: string
  forecast_inflow: number
  actual_inflow: number
  inflow_variance: number
  inflow_variance_pct: number
  forecast_outflow: number
  actual_outflow: number
  outflow_variance: number
  outflow_variance_pct: number
  net_variance: number
  explanation: string
  source_transactions: string[]
}

export interface CashFlowAccuracyMetrics {
  horizon_30d_accuracy_pct?: number | null
  horizon_60d_accuracy_pct?: number | null
  horizon_90d_accuracy_pct?: number | null
  horizon_13w_accuracy_pct?: number | null
  mape_pct?: number | null
  status: 'sufficient_data' | 'insufficient_historical_data'
  data_points_count: number
  notes?: string
}

export interface CashBufferConfig {
  buffer_type: 'months_of_opex' | 'fixed_amount' | 'percent_of_burn'
  buffer_value: number
  calculated_buffer_amount: number
  label: string
}

export interface DataQualityReport {
  data_quality_score: number
  status: 'healthy' | 'warning' | 'critical'
  has_authoritative_bank_balance: boolean
  unclassified_transactions_count: number
  unclassified_transactions_amount: number
  invoices_without_due_date_count: number
  duplicate_transactions_detected: number
  stale_bank_feed_days?: number | null
  diagnostic_messages: string[]
}

export interface CashFlowMetrics {
  current_cash_position: number
  cash_position_label: string
  is_cash_position_estimated: boolean
  opening_balance: number
  total_cash_inflows: number
  total_cash_outflows: number
  net_cash_flow: number
  projected_closing_cash: number

  current_cash_balance: number
  total_inflows_30d: number
  total_outflows_30d: number
  net_cash_flow_30d: number
  monthly_burn_rate: number
  runway_months?: number | null
  runway_days?: number | null
  is_runway_infinite: boolean
  runway_display_text?: string
  safety_reserve_threshold: number
  days_to_safety_breach?: number | null
  dso_days?: number | null
  dso_status?: string
  dpo_days?: number | null
  dpo_status?: string

  actual_outflow_30d?: number
  expected_outflow_30d?: number
  scheduled_outflow_30d?: number
  unclassified_flow_amount?: number

  pending_invoices_count: number
  pending_invoices_amount: number
  scheduled_invoices_count?: number
  scheduled_invoices_amount?: number
  overdue_invoices_count: number
  overdue_invoices_amount: number
}

export interface CashFlowAnalyticsResponse {
  company_id?: number | null
  company_name?: string | null
  currency: string
  as_of_date: string
  forecast_days: number
  forecast_mode?: 'daily' | '13w'
  scenario?: 'base' | 'conservative' | 'stress' | 'optimistic'
  scenario_assumptions?: ScenarioAssumptions
  has_data?: boolean
  metrics: CashFlowMetrics
  forecast: CashFlowForecastPoint[]
  weekly_forecast?: WeeklyCashFlowSummary[]
  ar_aging: CashFlowAgingBucket[]
  ar_status_message?: string | null
  ap_aging: CashFlowAgingBucket[]
  category_breakdown: CashFlowCategoryBreakdown[]
  anomalies: CashFlowAnomaly[]
  variance_analysis?: ForecastVariancePoint[]
  accuracy_metrics?: CashFlowAccuracyMetrics
  cash_buffer_config?: CashBufferConfig
  data_quality?: DataQualityReport
  generated_at?: string
  forecast_version?: string
}

export interface CashFlowExplainRequest {
  query: string
  horizon_days?: number
  scenario?: string
}

export interface CashFlowExplainResponse {
  query: string
  as_of_date: string
  executive_summary: string
  detailed_answer: string
  facts: string[]
  predictions: string[]
  citations: Array<{
    date?: string
    reference?: string
    description?: string
    amount?: number
    flow_type?: string
    confidence?: string
  }>
  key_drivers: string[]
  recommended_actions: string[]
}

export interface PartialMatchCandidate {
  candidate_id: string
  invoice_id: number
  invoice_number: string
  vendor_name: string
  vendor_email?: string | null
  total_invoice_amount: number
  due_date: string
  invoice_status: string
  already_paid: number
  current_remaining_balance: number
  ledger_id: number
  ledger_reference: string
  ledger_amount: number
  ledger_date: string
  ledger_description: string
  proposed_total_paid: number
  proposed_remaining_balance: number
  coverage_pct: number
  total_coverage_pct: number
  is_completion: boolean
  confidence: number
  match_reason: string
}

export interface ActivePartialInvoice {
  invoice_id: number
  invoice_number: string
  vendor_name: string
  total_amount: number
  already_paid: number
  remaining_balance: number
  due_date: string
  status: string
  matched_ledger_ids: number[]
  resolution_notes?: string | null
}

export interface PartialMatchScanResponse {
  status: string
  candidates_count: number
  candidates: PartialMatchCandidate[]
  active_partial_invoices_count: number
  active_partial_invoices: ActivePartialInvoice[]
}

export interface AcceptPartialMatchRequest {
  invoice_id: number
  ledger_id: number
  custom_notes?: string | null
  send_email?: boolean
}

export interface AcceptPartialMatchResponse {
  status: string
  message: string
  invoice_id: number
  invoice_status: string
  is_fully_paid: boolean
  already_paid: number
  remaining_balance: number
  reminder?: {
    title: string
    remind_date: string
    amount: number
    status: string
  } | null
  email_notice?: {
    status: string
    recipient: string
    subject: string
    body: string
  } | null
}

export interface AcceptExceptionPartialMatchResponse {
  success: boolean
  invoice_id: number
  invoice_number: string
  vendor_name: string
  total_amount: number
  already_paid: number
  remaining_balance: number
  matched_ledger_ids: number[]
  status: string
  message: string
}

export interface RejectPartialMatchRequest {
  invoice_id: number
  ledger_id: number
  reason?: string | null
}

export interface PartialMatchingStatsResponse {
  partial_invoices_count: number
  total_partially_paid: number
  total_remaining_balance: number
  total_partial_invoice_amount: number
}

export interface SendRemainderNoticeRequest {
  invoice_id: number
  custom_message?: string | null
}

export interface PartialSettings {
  status: string
  partial_auto_accept_pct?: number | null
  partial_auto_accept_amount?: number | null
  message?: string | null
}

export interface PartialSettingsUpdateRequest {
  partial_auto_accept_pct?: number | null
  partial_auto_accept_amount?: number | null
}

export interface ApprovePartialCompleteResponse {
  status: string
  invoice_id: number
  invoice_number: string
  vendor_name: string
  status_label: string
  already_paid: number
  remaining_balance: number
  message: string
}

export interface AutoApproveQualifiedPartialsResponse {
  status: string
  message: string
  auto_approved_count: number
  approved_invoices: Array<{
    invoice_id: number
    invoice_number: string
    vendor_name: string
    total_amount: number
    already_paid: number
    remaining_balance: number
  }>
}

export interface InvoiceTaxBase {
  subtotal: number
  tax_amount: number
  total: number
  tax_type: string
  tax_rate: number
}

export interface InvoiceTaxResponse extends InvoiceTaxBase {
  id: number
  invoice_id: number
  created_at?: string | null
  updated_at?: string | null
}

export interface ApplyTaxRequest {
  subtotal: number
  tax_amount?: number | null
  total?: number | null
  tax_type?: string
  tax_rate?: number
}

export interface InvoiceTaxItem {
  id: number
  invoice_id: number
  invoice_number: string
  vendor_name: string
  invoice_type: string
  due_date: string
  status: string
  tax_applied: boolean
  subtotal: number
  tax_amount: number
  total: number
  tax_type: string
  tax_rate: number
  reconciliation_amount: number
  ai_reconciliation_scheduled: boolean
  payment_terms_days?: number | null
  created_at?: string | null
}

export interface TaxSystemStats {
  total_tax_amount: number
  total_subtotal_amount: number
  total_gross_amount: number
  total_invoices_count: number
  tax_applied_count: number
  general_tax_count: number
  payment_terms_tax_count: number
  average_tax_rate: number
  tax_type_breakdown: Record<string, number>
}

// ---------------------------------------------------------
// Fraud Detection & AI Shield Types
// ---------------------------------------------------------
export interface FraudDetectionSignal {
  signal_type: 'bank_account_hijack' | 'domain_email_spoofing' | 'ghost_vendor_shell' | 'volume_anomaly' | string
  name: string
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
  triggered: boolean
  description: string
  evidence?: Record<string, any>
}

export interface FraudEvaluatedInvoice {
  id?: number | null
  invoice_number?: string | null
  vendor_name: string
  amount: number
  invoice_date?: string | null
  due_date?: string | null
  sender_email?: string | null
  sender_domain?: string | null
  registered_domain?: string | null
  bank_name?: string | null
  bank_account_number?: string | null
  registered_bank_account?: string | null
  bank_routing_number?: string | null
  registered_routing_number?: string | null
  tax_id?: string | null
  registered_tax_id?: string | null
  physical_address?: string | null
  status: 'clean' | 'quarantined' | 'flagged_spoofed_sender' | 'flagged_ghost_vendor' | 'flagged_anomaly' | 'resolved_clean' | 'dismissed' | string
  risk_level: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | string
  risk_score: number
  is_clean: boolean
  signals: FraudDetectionSignal[]
  reason: string
  recommendations: string[]
  created_at?: string | null
}

export interface FraudDetectionSummary {
  total_scanned: number
  clean_count: number
  quarantined_count: number
  flagged_count: number
  bank_impersonation_count: number
  domain_spoofing_count: number
  ghost_vendor_count: number
  volume_anomaly_count: number
  clean_amount: number
  quarantined_amount: number
}

export interface FraudCheckBatchResponse {
  success: boolean
  filename?: string | null
  message: string
  summary: FraudDetectionSummary
  invoices: FraudEvaluatedInvoice[]
}

export interface Vendor {
  id: number
  name: string
  normalized_name: string
  official_domain?: string | null
  official_email?: string | null
  bank_name?: string | null
  bank_account_number?: string | null
  bank_routing_number?: string | null
  bank_iban?: string | null
  bank_swift?: string | null
  tax_id?: string | null
  physical_address?: string | null
  is_po_box: boolean
  historical_avg_amount: number
  historical_invoice_count: number
  is_trusted: boolean
  user_id?: number | null
  company_id?: number | null
  created_at?: string | null
  updated_at?: string | null
}

export interface VendorCreate {
  name: string
  official_domain?: string
  official_email?: string
  bank_name?: string
  bank_account_number?: string
  bank_routing_number?: string
  tax_id?: string
  physical_address?: string
  is_po_box?: boolean
  historical_avg_amount?: number
  historical_invoice_count?: number
  is_trusted?: boolean
}

export interface ImportCleanInvoicesResponse {
  success: boolean
  imported_count: number
  message: string
}


