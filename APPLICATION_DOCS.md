# 🏛️ SynaptiFi — Autonomous Finance Operations (SynaptiFi CFO)
### Industry-Grade Architecture, Protocol Specification & Operator Documentation

---

## 1. Executive Summary & Core Value Proposition

**SynaptiFi** (formerly AutoCFO) is an autonomous, real-time financial reconciliation and accounting intelligence platform engineered for modern enterprise CFO offices, treasury desks, and AP/AR operations. 

Legacy enterprise resource planning (ERP) suites like SAP and NetSuite rely on brittle rule matrices, manual spreadsheet exports, and delayed batch processes that create 2-to-3 week monthly close cycles and let financial leakage slip through undetected. SynaptiFi transforms financial reconciliation into a continuous, self-healing, multi-agent AI pipeline operating at sub-200ms latency.

### Key Capabilities at a Glance:
- **Zero-Template Vision & Document Extraction**: Multi-modal vision OCR and hybrid document parsing for invoices, credit memos, bank wire statements, and payment processor settlement CSVs.
- **5-Layer Shortfall & Fee Protocol**: Mathematically rigorous decision engine to distinguish normal payment gateway/wire fees from fraudulent underpayments or discrepancies.
- **High-Dimensional Subset-Sum Split Engine**: Solves complex multi-to-one and one-to-multi partial bank deposits matching single invoices or batched disbursements without manual formulas.
- **Anti-Duplicate Ledger Integrity Gate**: Real-time cryptographic ledger locks preventing double-reconciliations or duplicate payouts.
- **Zero-Markdown Autonomous Vendor Inquiries**: AI ReAct agent drafts RFC-compliant, plain-text email inquiries to vendors when discrepancies arise, tracked with automated 48-hour SLA escalation timers.
- **Natural Language Financial Intelligence**: Conversational search agent supporting English, Hindi, and Hinglish queries for executive querying of invoices, payment statuses, and discrepancies.
- **3-Tier Subscription Billing & Free Trial Safeguards**: Production Razorpay integration with automated monthly quota resets and usage tracking.

---

## 2. High-Level System Architecture

```
                                  ┌────────────────────────┐
                                  │   Invoices & Ledgers   │
                                  │ (PDF, PNG, CSV, Excel) │
                                  └───────────┬────────────┘
                                              │
                                              ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│                          SYNAPTIFI INGESTION & EXTRACTION                        │
│  ┌───────────────────────┐   ┌────────────────────────┐   ┌───────────────────┐  │
│  │   Gemini Vision OCR   │   │  Pandas CSV & Parquet  │   │ PyPDF2 / pdfplumber│ │
│  └───────────┬───────────┘   └───────────┬────────────┘   └─────────┬─────────┘  │
└──────────────┼───────────────────────────┼──────────────────────────┼────────────┘
               └───────────────────────────┼──────────────────────────┘
                                           ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│                         SYNAPTIFI ASYNC RECONCILIATION CORE                      │
│                                                                                  │
│   1. Direct 1:1 Matcher       ──►  Reference, Fuzzy Vendor, Exact Amount         │
│   2. 5-Layer Fee Protocol     ──►  Shortfall % & Absolute Dollar Limit Check    │
│   3. Subset-Sum Split Solver  ──►  $O(k \cdot 2^{N/2})$ Combinatorial Engine     │
│   4. Anti-Duplicate Gate      ──►  Unique Ledger Foreign Key Barrier            │
└──────────────────────────────────────────┬───────────────────────────────────────┘
                                           │
                    ┌──────────────────────┴──────────────────────┐
                    ▼                                             ▼
       ┌─────────────────────────┐                   ┌─────────────────────────┐
       │   Automated Settlement  │                   │   Human Escrow Review   │
       │   Status: 'PAID'        │                   │ Status: 'EXCEPTION'     │
       │   Ledger Locked         │                   │ AI Inquiry Email Drafted│
       │   Real-time Webhook     │                   │ 48H SLA Escalation Timer│
       └─────────────────────────┘                   └─────────────────────────┘
```

---

## 3. The 5-Layer Shortfall & Fee Protocol

When an invoice amount exceeds the received payment amount in the bank ledger:
$$\text{Shortfall} = \text{Invoice Amount} - \text{Received Amount}$$

```
                           Shortfall Detected (e.g. $6,550 vs $6,400 = -$150)
                                                    │
                                                    ▼
                 ┌────────────────────────────────────────────────────────┐
                 │ LAYER 1: SHORTFALL PERCENTAGE CHECK                    │
                 │ shortfall_pct = (shortfall / invoice_amount) * 100     │
                 │ $150 / $6,550 = 2.29%                                  │
                 │ IF shortfall_pct > 5.0% ──► ESCALATE TO HUMAN ESCROW   │
                 │ IF shortfall_pct <= 5.0% ──► PROCEED TO LAYER 2        │
                 └──────────────────────────┬─────────────────────────────┘
                                            │
                                            ▼
                 ┌────────────────────────────────────────────────────────┐
                 │ LAYER 2: ABSOLUTE DOLLAR CEILING CHECK                 │
                 │ Configurable Max Allowed Fee Ceiling: $100.00          │
                 │ IF shortfall > $100.00 ──► ESCALATE TO HUMAN ESCROW    │
                 │ (Protects against large dollar leakages on big sums)   │
                 │ IF shortfall <= $100.00 ──► PROCEED TO LAYER 3         │
                 └──────────────────────────┬─────────────────────────────┘
                                            │
                                            ▼
                 ┌────────────────────────────────────────────────────────┐
                 │ LAYER 3: KNOWN PAYMENT PROCESSOR FEE PATTERNS          │
                 │ Inspect vendor memo: Stripe, PayPal, Wire, Razorpay    │
                 │ Matches expected gateway standard interchange rates?  │
                 │ IF matched known processor ──► PROCEED TO LAYER 4      │
                 │ IF unverified fee structure ──► PROCEED TO LAYER 4     │
                 └──────────────────────────┬─────────────────────────────┘
                                            │
                                            ▼
                 ┌────────────────────────────────────────────────────────┐
                 │ LAYER 4: AUTOMATIC FEE ABSORPTION & JOURNAL WRITEOFF   │
                 │ Write down fee to General Ledger: 'Bank & Wire Fees'   │
                 │ Settle Invoice to PAID status without manual voucher   │
                 └────────────────────────────────────────────────────────┘
```

---

## 4. Multi-Transaction Split Reconciliation Engine

Real-world enterprise payments frequently arrive in split tranches (e.g. 50% deposit on order, 50% on bill of lading) or batched remittances:
- **Algorithm**: Subset-Sum solver optimized for real-world transaction sets ($N \le 20$).
- **Combinatorial Evaluation**: Evaluates combinations of unmatched bank ledger entries $\sum_{i \in S} \text{ledger\_amount}_i == \text{invoice\_amount}$.
- **Safety Gate**: Multi-transaction splits are **never** auto-settled silently; they are staged in the Split Reconciliation Workbench for mandatory one-click human verification.

---

## 5. Anti-Duplicate Ledger Integrity Gate

A critical risk in traditional reconciliation software is double-matching: assigning a single bank deposit to multiple invoices, causing phantom revenues and unreconciled liabilities.

SynaptiFi enforces integrity across three layers:
1. **Database Level**: Unique constraint ensuring `matched_ledger_id` cannot be referenced by multiple `paid` invoices.
2. **ReAct Agent Level**: Rejection guard that halts the agent and forces human review if an already-claimed ledger entry is targeted.
3. **Reconciliation Auditor**: Automated background worker that scans for historical double-entries and provides an instantaneous `Auto-Resolve` remediation action.

---

## 6. Autonomous Vendor Inquiry & SLA Escalation

When an invoice enters the exception escrow queue:
- **Plain-Text RFC Generation**: The AI ReAct agent generates clean, professional plain-text emails. Markdown bold (`**`), asterisks, and dividers are strictly forbidden to ensure clean rendering across all enterprise email clients (Outlook, Thunderbird, mobile mail).
- **Vendor Email Inference**: Automatically extracts contact email from the original invoice metadata or general domain fallback (`accounts@{vendor}.com`).
- **48-Hour Escalation SLA**: An automated timer is attached to each exception. If the vendor does not respond or the discrepancy remains unaddressed within 48 hours, the issue escalates to High Priority with instant CFO alert notifications.

---

## 7. Natural Language AI Search Agent

SynaptiFi includes a multi-lingual conversational financial intelligence assistant:
- **Query Types Supported**:
  - Direct invoice status ("Has Acme Corp invoice #1042 been paid?")
  - Aggregations ("What is the total unpaid balance for Cloudflare?")
  - Fire/Emergency queries ("Are there any high-priority exception invoices right now?")
  - Multilingual / Hinglish queries ("Kya sabhi invoices approve ho gayi hai ya koi fire invoice bacha hai?")
- **Formatting**: Financial amounts highlighted in bold, visual status indicators (✅, 💰, 🟢, ⚠️, 🚨), and structured bullet points.

---

## 8. Subscription Billing & Usage Limits

Integrated with Razorpay for automated subscription billing:
- **3-Day Free Trial**: 50 complimentary invoices with full AI matching; advanced features (duplicate review, bulk file merge, alerts, email dispatch) unlock on upgrade.
- **Starter Plan** ($15/mo, ₹1,250): 100 invoices/month, 1 company, 1 seat, core AI matching, automated alerts, vendor emails.
- **Pro Plan** ($49/mo, ₹4,100): 500 invoices/month, 1 company, 1 seat, full AI features including split matching, duplicate review, and file merging.
- **Business Plan** ($300/mo via Stripe): 3,000 invoices/mo, 3,000 AI reconciliations/mo, 3,000 bank transactions/mo, 10,000 automated emails/mo, 500 AI searches/mo, up to 10 legal entities (multi-company), up to 20 team seats, 6 default roles + custom RBAC engine, append-only SOC2 audit logs, developer API keys, webhooks, and Stripe Customer Portal.
- **Enterprise Plan** ($199/mo, ₹16,500): 5,000 invoices/month, automated bulk ingestion, priority worker queues, dedicated support.

---

## 8.1. Multi-Company & Role-Based Access Control (RBAC) Architecture

SynaptiFi Business introduces true enterprise multi-tenancy:
1. **Multi-Company Context & Isolation**:
   - Up to 10 independent legal entities per organization account.
   - Strict IDOR/BOLA cross-company isolation: Invoices, bank ledgers, transactions, and reconciliations are scoped by `company_id`.
   - Active entity context resolved dynamically via `X-Company-ID` HTTP header with automatic session fallbacks.
2. **Team & Seat Governance**:
   - Up to 20 concurrent active team seats with cryptographically signed 7-day email invitations.
   - Specific per-company authorization boundaries per team member.
3. **6 Default System Roles & Custom Roles Engine**:
   - `OWNER`: Full unrestricted access to all organization data, financial records, billing, team, and settings.
   - `ADMIN`: Manage companies, team members, roles, integrations, and all financial operations.
   - `FINANCE_MANAGER`: Manage invoices, bank ledgers, run AI reconciliations, execute file merges, and trigger alerts.
   - `ACCOUNTANT`: Create and view invoices and ledgers, run reconciliations, view audit logs.
   - `APPROVER`: Review and approve reconciliations and invoices without direct deletion permissions.
   - `VIEWER`: Read-only access across financial records and reports.
   - **Custom Roles**: Granular matrix of 25+ permissions across 9 resource domains with strict privilege escalation prevention.
4. **Append-Only Governance & Developer Extensibility**:
   - Immutable audit logging for forensic traceability (`audit_logs`).
   - Scoped bearer API keys (`api_keys`) and signed HMAC-SHA256 outbound webhooks (`webhook_endpoints`).
   - Stripe Recurring Billing and self-service Stripe Customer Portal.

---

## 9. Core REST API Reference

### Health & System Status
```http
GET /health
```
Response:
```json
{
  "status": "healthy",
  "database": "connected"
}
```

### Run Autonomous Reconciliation Agent
```http
POST /api/reconcile/run
Authorization: Bearer <token>
Content-Type: application/json

{
  "max_iterations": 15,
  "allowed_bank_fee_percentage": 5.0,
  "max_allowed_bank_fee": 100.0,
  "special_instructions": "Allow wire fees up to $50 for AWS"
}
```

### Batch Ingest Invoices
```http
POST /api/invoices/batch
Authorization: Bearer <token>
Content-Type: application/json

{
  "invoices": [
    {
      "vendor_name": "Snowflake Inc",
      "invoice_number": "INV-2026-8941",
      "amount": 14250.00,
      "due_date": "2026-10-15"
    }
  ]
}
```

### Audit Reconciliation & Detect Duplicates
```http
GET /api/reconciliation/audit
Authorization: Bearer <token>
```

---

*© 2026 SynaptiFi Technologies Inc. All rights reserved. Autonomous Finance Operations.*
