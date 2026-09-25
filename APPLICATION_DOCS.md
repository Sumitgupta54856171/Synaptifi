# 🏛️ SynaptiFi — Autonomous Finance Operations (SynaptiFi CFO)
### Comprehensive Architecture, Protocol Specification & Operator Manual

> **Document Version:** 3.0.0 (Production Release)  
> **Platform Version:** SynaptiFi 2.0.0  
> **Target Audience:** Chief Financial Officers (CFOs), Treasury Directors, Financial Controllers, AP/AR Operators, Compliance Auditors, and Platform Engineers.  
> **System Repository:** [SynaptiFi Core Workspace](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4)

---

## Table of Contents
1. [Executive Application Audit & System Architecture](#1-executive-application-audit--system-architecture)
2. [Platform Structure, Core Concepts & Personas](#2-platform-structure-core-concepts--personas)
3. [Feature-by-Feature User Documentation](#3-feature-by-feature-user-documentation)
   - [3.1 Invoices Dashboard & Document Ingestion](#31-invoices-dashboard--document-ingestion)
   - [3.2 Payment Terms & Due Date Governance](#32-payment-terms--due-date-governance)
   - [3.3 Bank Ledger & Transaction Import](#33-bank-ledger--transaction-import)
   - [3.4 Autonomous AI Reconciliation (1:1 & 5-Layer Fee Protocol)](#34-autonomous-ai-reconciliation-11--5-layer-fee-protocol)
   - [3.5 Multi-Transaction Split Reconciliation Workbench](#35-multi-transaction-split-reconciliation-workbench)
   - [3.6 Partial Payment Matching Workbench](#36-partial-payment-matching-workbench)
   - [3.7 Human-in-the-Loop Exception Review Escrow](#37-human-in-the-loop-exception-review-escrow)
   - [3.8 Anti-Duplicate Detection & Ledger Conflict Auditor](#38-anti-duplicate-detection--ledger-conflict-auditor)
   - [3.9 AI Search Agent (Find Invoice & Financial Intelligence)](#39-ai-search-agent-find-invoice--financial-intelligence)
   - [3.10 Cash Flow Intelligence & Predictive Treasury](#310-cash-flow-intelligence--predictive-treasury)
   - [3.11 Fraud Detection & Anti-Impersonation Shield](#311-fraud-detection--anti-impersonation-shield)
   - [3.12 Multi-Company & Role-Based Access Control (RBAC)](#312-multi-company--role-based-access-control-rbac)
   - [3.13 Customer Support Helpdesk Agent](#313-customer-support-helpdesk-agent)
   - [3.14 Subscription Billing & Quota Management](#314-subscription-billing--quota-management)
4. [End-to-End Invoice Lifecycle Specification](#4-end-to-end-invoice-lifecycle-specification)
5. [Tax System Implementation & Derived Reconciliation Amount](#5-tax-system-implementation--derived-reconciliation-amount)
6. [Reconciliation Engine & Quota Architecture](#6-reconciliation-engine--quota-architecture)
7. [Split Payment Combinatorial Engine & Safety Gates](#7-split-payment-combinatorial-engine--safety-gates)
8. [Partial Match Workflow & Remainder Tracking](#8-partial-match-workflow--remainder-tracking)
9. [Exception Review Operations & State Transitions](#9-exception-review-operations--state-transitions)
10. [AI Search Agent: Direct Records vs Related Records Architecture](#10-ai-search-agent-direct-records-vs-related-records-architecture)
11. [Multi-Company Tenancy, RBAC & Security Matrix](#11-multi-company-tenancy-rbac--security-matrix)
12. [B2B SaaS Subscription Billing & Webhook Engine](#12-b2b-saas-subscription-billing--webhook-engine)
13. [File Storage, Ingestion & Ingestion Security](#13-file-storage-ingestion--ingestion-security)
14. [AI Multi-Agent System Architecture](#14-ai-multi-agent-system-architecture)
15. [Database Schema & Entity-Relationship Reference](#15-database-schema--entity-relationship-reference)
16. [Production Deployment, Extensibility & Operational Runbooks](#16-production-deployment-extensibility--operational-runbooks)
17. [Known Limitations & Implementation Status Roadmap](#17-known-limitations--implementation-status-roadmap)

---

## 1. Executive Application Audit & System Architecture

### 1.1 What is SynaptiFi?
**SynaptiFi** (formerly AutoCFO) is an autonomous, real-time B2B financial reconciliation, treasury intelligence, and accounting governance platform. Engineered for enterprise CFO offices, treasury desks, and AP/AR operations, SynaptiFi automates the end-to-end lifecycle connecting incoming vendor invoices, bank statement deposits, multi-transaction settlements, and general ledger journal postings.

### 1.2 The Problem SynaptiFi Solves
Legacy Enterprise Resource Planning (ERP) systems (e.g., SAP, Oracle NetSuite, Microsoft Dynamics) rely on static, rigid rule matrices, brittle spreadsheet exports, and delayed end-of-month batch jobs. This creates critical operational bottlenecks:
1. **Extended Month-End Close Cycles:** Finance teams spend 2 to 3 weeks manually pairing bank statement line items against open invoices.
2. **Invisible Fee Leakage:** Wire transfer fees, credit card interchange cuts, and foreign exchange variances are often manually written off or left in suspense accounts.
3. **Duplicate & Overpayment Exposure:** Human error and disjointed systems allow duplicate vendor disbursements and double-reconciliation of single deposits.
4. **Complex Split Settlement Friction:** Installment payments, milestone deposits, and batched remittances require tedious manual spreadsheet calculations.
5. **Slow Vendor Exception Resolution:** When amounts mismatch, drafting emails and chasing accounts receivable takes days of administrative time.

### 1.3 Full Application Audit
A comprehensive audit of the active codebase reveals an enterprise-grade, asynchronous architecture composed of four synchronized tiers:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   REACT 18 / VITE FRONTEND                             │
│  - 23 Single-Page Applications in `frontend/src/pages/`                                │
│  - Modular Sub-Component Hierarchies in `frontend/src/components/`                     │
│  - Redux Toolkit Global State (`frontend/src/store/`)                                  │
│  - TanStack Query v5 Server State & Auto-Caching (`frontend/src/hooks/`)               │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │ HTTP / JSON REST APIs (JWT + X-Company-ID)
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              FASTAPI ASYNC APPLICATION CORE                            │
│  - 15 Domain Controllers in `controllers/` mounted via `main.py`                       │
│  - SlowAPI Dynamic Rate Limiting & Global Exception Handlers                           │
│  - Multi-Tenant RBAC & Active Company Context Resolver (`rbac_service.py`)             │
│  - Autonomous LangGraph Multi-Agent Reconciliation Engine (`agent.py`)                 │
│  - Combinatorial Subset-Sum Split Payment Engine (`multi_reconciler.py`)               │
│  - Partial Payment & Remainder Tracking Engine (`partial_reconciler.py`)               │
│  - 5-Layer Shortfall & Fee Protocol (`shortfall_evaluator.py`)                         │
│  - ReAct Duplicate Transaction Detection Agent (`duplicate_checker.py`)                │
│  - Natural Language Financial Intelligence Agent (`ai_search_agent.py`)                │
│  - Predictive Treasury & Cash Flow Engine (`cash_flow_service.py`)                     │
│  - Anti-Fraud & Vendor Impersonation Shield (`fraud_detection_service.py`)             │
│  - Scoped Customer Support Helpdesk Agent (`support_agent.py`)                         │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                     ┌──────────────────────┴──────────────────────┐
                     ▼                                             ▼
┌──────────────────────────────────────────┐  ┌──────────────────────────────────────────┐
│      DATABASE & TRANSACTION STORAGE      │  │        EXTERNAL CLOUD PROVIDERS          │
│ - PostgreSQL / SQLite via SQLAlchemy 2.0 │  │ - Google Gemini Vision OCR API           │
│ - AsyncSessionLocal Connection Pooling   │  │ - Fireworks AI (MiniMax / Qwen 2.5 LLMs) │
│ - 22 Relational Database Models          │  │ - Stripe Billing & Customer Portal       │
│ - Append-Only Compliance Audit Trail     │  │ - Razorpay Subscriptions & Webhooks      │
│ - Cryptographic Foreign Key Locks        │  │ - Gmail SMTP Protocol for Vendor Notices │
└──────────────────────────────────────────┘  └──────────────────────────────────────────┘
```

#### A. Frontend Architecture Audit
- **Framework & Tooling:** React 18, Vite 5, TypeScript 5, Tailwind CSS, Lucide React icons, Radix UI primitives.
- **Routing:** Handled in [`frontend/src/App.tsx`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/frontend/src/App.tsx) with client-side authentication guards (`AuthProvider`) and organization administrative route protection (`OrgAdminRoute`).
- **Pages (23 Distinct Routes):**
  - Core Operations: `/` (Executive Dashboard), `/invoices` (Invoice Management), `/ledger` (Bank Ledger), `/reconciliation` (AI Reconciliation Workbench), `/history` (Audit History).
  - Advanced Reconciliation: `/split-reconciliation` (Multi-Transaction Splits), `/partial-matching` (Partial Payments Workbench), `/tax-system` (Tax Breakdown & Reconciliation Register), `/duplicates` (Duplicate Review Dashboard).
  - Financial Intelligence & Governance: `/cash-flow` (13-Week Treasury Forecasts), `/fraud-detection` (Anti-Impersonation Shield), `/find-invoice` (Conversational Search Agent), `/alerts` (System Alerts), `/reminders` (Vendor Due Date Reminders), `/merge` (Bulk Invoice PDF Merger).
  - Administration & Multi-Tenancy: `/settings/companies` (Legal Entities), `/settings/team` (Team Seats & Invitations), `/settings/roles` (Custom Roles Matrix), `/settings/audit-logs` (Forensic Logs), `/settings/api-keys` (Developer Keys), `/billing` (Subscription Plans), `/support` (AI Helpdesk), `/docs` (Interactive API & Protocol Simulator).
- **State Management:** Fully refactored into domain-driven sub-components. Client mutations use TanStack Query hooks for optimistic cache updates, backed by centralized Redux slices for global UI toggles and filter states.

#### B. Backend Architecture Audit
- **Application Entrypoint:** [`main.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/main.py) configures CORS, initializes the asynchronous database pool, seeds system RBAC roles on startup, configures SlowAPI rate limiters, and mounts 15 domain routers from [`controllers/`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers):
  1. [`system_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/system_controller.py): System health and database connectivity ping.
  2. [`auth_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/auth_controller.py): User registration, JWT bearer issuance, OAuth exchange, profile settings.
  3. [`billing_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/billing_controller.py): Razorpay and Stripe subscription checkout sessions, portal links, usage quotas, invoice download.
  4. [`invoices_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/invoices_controller.py): Invoice CRUD, document uploads (single/bulk), tax breakdown management, payment terms scheduling.
  5. [`ledger_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/ledger_controller.py): Bank ledger line items, statement document upload (CSV, PDF, image), transaction summary.
  6. [`reconciliation_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/reconciliation_controller.py): Triggering autonomous LangGraph agent, split match scans, partial match approvals, remainder notices.
  7. [`exceptions_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/exceptions_controller.py): Human-in-the-loop exception escrow, dispute resolution, automated plain-text email dispatch.
  8. [`analytics_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/analytics_controller.py): Historical match statistics, audit logs, vendor performance metrics.
  9. [`duplicate_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/duplicate_controller.py): Duplicate transaction detection scans, duplicate cluster resolution, false-positive dismissals.
  10. [`merge_search_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/merge_search_controller.py): Multi-invoice PDF concatenation and conversational AI Search Agent query processing.
  11. [`alerts_reminders_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/alerts_reminders_controller.py): Automated due date alerts, overdue reminders, SLA escalation timers.
  12. [`support_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/support_controller.py): Helpdesk support tickets, AI triage with strict domain guardrails, SLA tracking.
  13. [`organization_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/organization_controller.py): Multi-company management, team invitations, seat allocation, custom roles, API keys, webhooks.
  14. [`cash_flow_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/cash_flow_controller.py): Cash position, 13-week forecast, stress scenarios, liquidity risk checks.
  15. [`fraud_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/fraud_controller.py): Vendor impersonation detection, lookalike domain analysis, bank detail verification.

#### C. Database Architecture Audit
- **ORM & Driver:** SQLAlchemy 2.0 with `asyncpg` / `aiosqlite` via [`database.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/database.py).
- **Entities:** 22 relational models defined in [`models.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/models.py).
- **Core Models:** `Invoice`, `InvoiceTax`, `BankLedger`, `Transaction`, `User`, `Reminder`, `UsageTracker`, `SupportTicket`, `Organization`, `Company`, `OrganizationMember`, `Permission`, `Role`, `RolePermission`, `CompanyMembership`, `Invitation`, `AuditLog`, `ApiKey`, `WebhookEndpoint`, `StripeProcessedEvent`, `Vendor`, `FraudDetectionRecord`.
- **Integrity Gates:** Foreign key constraints with `ondelete="SET NULL"` or `"CASCADE"`, unique index barriers preventing duplicate transaction allocation (`matched_ledger_id`), and append-only audit logging.

#### D. Infrastructure & Security Audit
- **Environment Isolation:** Multi-tenancy scoped by `Organization.id` and `Company.id`.
- **Active Entity Resolution:** Dynamic header parsing via `X-Company-ID` with fallback to default company and strict IDOR/BOLA cross-tenant validation.
- **External Integrations:** Google Gemini Vision (OCR), Fireworks AI (MiniMax / Qwen 2.5), Stripe (Global Subscriptions), Razorpay (India Subscriptions), Gmail SMTP (Plain-Text Vendor Inquiries).

---

## 2. Platform Structure, Core Concepts & Personas

### 2.1 Target User Personas
| Persona | Key Responsibilities | Primary SynaptiFi Workspaces |
| :--- | :--- | :--- |
| **Chief Financial Officer (CFO)** | Liquidity governance, capital allocation, audit compliance, financial risk management. | Cash Flow Intelligence, Executive Dashboard, Audit Logs, Fraud Shield. |
| **Finance Controller / VP Finance** | Month-end close acceleration, policy enforcement, team seat and role management. | Companies, Team & RBAC, Billing, Reconciliation Workbench, Tax System. |
| **AP / AR Specialist & Accountant** | Processing vendor invoices, importing bank statements, resolving matching exceptions. | Invoices, Bank Ledger, Multi-Transaction Splits, Partial Matching, Reminders. |
| **Reconciliation Approver** | Reviewing flagged discrepancies, authorizing split payment bundles, approving partials. | Exception Review Escrow, Duplicate Review Dashboard. |
| **External Compliance Auditor** | Verifying forensic audit trails, SOC2 traceability, immutable ledger locks. | Forensic Audit Trail (`/settings/audit-logs`), Tax Register. |

### 2.2 Core Concepts & Tenancy Hierarchy
```
┌────────────────────────────────────────────────────────┐
│                   ORGANIZATION ACCOUNT                 │
│  - Root Billing Entity (Stripe / Razorpay Customer)    │
│  - Plan & Quotas (`current_plan_id`, `max_companies`)  │
│  - Owner (`owner_user_id`)                             │
└───────────────────────────┬────────────────────────────┘
                            │ 1 : N
                            ▼
┌────────────────────────────────────────────────────────┐
│                  LEGAL ENTITY COMPANY                  │
│  - Independent Currency (USD, EUR, GBP, INR)           │
│  - Tax ID & Fiscal Year Configuration                  │
│  - Scoped Invoices, Bank Ledgers, and Reconciliations  │
└───────────────────────────┬────────────────────────────┘
                            │ 1 : N
                            ▼
┌────────────────────────────────────────────────────────┐
│                   COMPANY MEMBERSHIP                   │
│  - Assigned User (`user_id`)                           │
│  - Assigned Role (`role_id` -> System or Custom Role)  │
│  - Context Resolved via `X-Company-ID` HTTP Header     │
└────────────────────────────────────────────────────────┘
```

### 2.3 Primary Financial Identities & Amount Types
> [!IMPORTANT]
> **Immutable Database Primary Keys (`id`) are the ONLY identity references used for relational mapping in SynaptiFi.**  
> User-facing strings such as `invoice_number` or `reference_id` are descriptive metadata and are **never** used as foreign key join conditions in the database.

To prevent financial confusion, SynaptiFi rigorously defines five distinct financial figures:
1. **Invoice Amount (`Invoice.amount`):** The net active amount required to settle the invoice. When tax is applied, this field holds the net subtotal (`InvoiceTax.subtotal`).
2. **Gross Total (`InvoiceTax.total`):** The gross legal document total inclusive of taxes. Preserved immutably in `InvoiceTax.total` when taxes are applied.
3. **Paid Amount:** The mathematical sum of all bank ledger deposits allocated to this invoice:
   $$\text{Paid Amount} = \sum_{l \in \text{matched\_ledgers}} l.\text{received\_amount}$$
4. **Outstanding Balance:** The remaining unpaid amount:
   $$\text{Outstanding Balance} = \max(0.0, \text{Invoice.amount} - \text{Paid Amount})$$
5. **Reconciliation Amount:** The target amount against which bank ledger transactions are evaluated:
   $$\text{Reconciliation Amount} = \begin{cases} \text{InvoiceTax.subtotal}, & \text{if } \text{Invoice.tax\_applied} = \text{true} \\ \text{Invoice.amount}, & \text{if } \text{Invoice.tax\_applied} = \text{false} \end{cases}$$

---

## 3. Feature-by-Feature User Documentation

### 3.1 Invoices Dashboard & Document Ingestion

#### What is it?
The central operational command center for viewing, searching, filtering, and uploading vendor invoices across all active legal entities.

#### Why does it exist?
Eliminates manual invoice data entry by transforming unstructured PDF, CSV, and image documents into structured, verified database records via hybrid OCR and AI extraction.

#### When should I use it?
- Whenever new vendor invoices or bills are received.
- To inspect open payable liabilities, due dates, and settlement statuses.
- To batch-upload multi-page invoice packets.

#### How to use it
1. Navigate to **Invoices** (`/invoices`) from the sidebar.
2. Click **Upload Invoice** or **Bulk Upload**.
3. Drag and drop your invoice file (PDF, PNG, JPG, or CSV).
4. Review the real-time extraction progress in the upload modal.
5. Inspect the parsed fields: Vendor Name, Invoice Number, Amount, Issue Date, Due Date, and Line Items.
6. Click **Save Invoice** to persist the record to the active company ledger.

#### What happens in the backend?
1. The file is uploaded to `POST /api/invoices/upload` or `POST /api/upload/bulk-invoices`.
2. The file is saved to `./temp` with a unique UUID prefix.
3. [`hybrid_extractor.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/hybrid_extractor.py) attempts native PDF text extraction via PyPDF2/pdfplumber. If the document is scanned or an image, it routes the payload to Gemini Vision OCR or Fireworks MiniMax.
4. Extracted fields are validated against Pydantic schemas in [`schemas.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/schemas.py).
5. A new `Invoice` record is created with `status="pending"`. If tax lines are detected, an associated `InvoiceTax` record is created, setting `tax_applied=True`.
6. Monthly user quota is atomically incremented in `UsageTracker`.

#### Possible statuses
- `pending`: Extracted and awaiting bank reconciliation.
- `paid`: Fully matched and settled against bank ledger transactions.
- `exception_human_review`: Discrepancy flagged; awaiting operator action.
- `rejected`: Flagged as duplicate, fraudulent, or voided by reviewer.

#### Example
An operator uploads `Acme_Cloud_INV1092.pdf` for $1,250.00 due on October 15, 2026. The backend extracts `Acme Cloud Inc.`, sets `Invoice.amount = 1250.00`, assigns primary key `id = 452`, and assigns status `pending`.

#### Common mistakes
- Uploading password-protected PDFs without decrypting them first.
- Relying on `invoice_number` instead of immutable `Invoice.id` when referencing records via API.

#### Related features
- [3.2 Payment Terms & Due Date Governance](#32-payment-terms--due-date-governance)
- [3.4 Autonomous AI Reconciliation](#34-autonomous-ai-reconciliation-11--5-layer-fee-protocol)

---

### 3.2 Payment Terms & Due Date Governance

#### What is it?
A governance engine for tracking credit agreements (Net 15, Net 30, Net 60, Net 90) and scheduling automated reconciliation windows.

#### Why does it exist?
Prevents premature disbursements, protects working capital, and ensures vendor invoices are matched and paid exactly within agreed discount or credit windows.

#### When should I use it?
- When onboarding vendors with structured credit arrangements.
- To convert standard spot invoices into scheduled term obligations.

#### How to use it
1. On the **Invoices** page, locate an invoice and click **Edit Terms**.
2. Select the payment term (e.g., Net 30) or input custom days.
3. Toggle **Schedule AI Reconciliation**.
4. The system calculates the exact `due_date` ($\text{invoice\_date} + \text{terms\_days}$).
5. Click **Update Terms**.

#### What happens in the backend?
1. Request sent to `POST /api/invoices/{id}/schedule-terms`.
2. Validates user permissions (`invoice.update`).
3. Sets `Invoice.payment_terms_days = 30`, `Invoice.ai_reconciliation_scheduled = True`, and recalculates `Invoice.due_date`.
4. Creates an active `Reminder` record in the database for the due date.

#### Possible statuses
- `General Invoice`: `ai_reconciliation_scheduled = False`.
- `Payment Terms (Net Xd)`: `ai_reconciliation_scheduled = True`.

#### Example
Vendor "Global CDN Corp" issues an invoice dated Sept 1, 2026. Applying Net 30 sets `due_date = 2026-10-01` and schedules an AI reconciliation check 48 hours prior to due date.

#### Common mistakes
- Confusing payment term invoices with general spot invoices. Both share the exact same tax and matching pipeline; the difference is scheduling metadata.

#### Related features
- [3.1 Invoices Dashboard](#31-invoices-dashboard--document-ingestion)
- [3.10 Cash Flow Intelligence](#310-cash-flow-intelligence--predictive-treasury)

---

### 3.3 Bank Ledger & Transaction Import

#### What is it?
The source-of-truth register for all cash inflows, disbursements, bank deposits, wire transfers, and payment gateway settlements.

#### Why does it exist?
Provides the financial counter-ledger against which incoming vendor invoices are verified and matched.

#### When should I use it?
- Daily or weekly when downloading official statement CSVs or MT940/CAMT feeds from banks.
- To inspect unmatched deposits or investigate unidentified bank transfers.

#### How to use it
1. Navigate to **Bank Ledger** (`/ledger`).
2. Click **Upload Bank Statement**.
3. Select your bank statement file (CSV, Excel, or PDF).
4. Map statement columns (Date, Description/Reference, Amount) if using custom CSV formats.
5. Click **Import Ledger Entries**.
6. View uploaded lines in the ledger table with `is_matched` badges.

#### What happens in the backend?
1. Upload handled by `POST /api/ledger/upload` in [`controllers/ledger_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/ledger_controller.py).
2. Saved to `./temp` with UUID isolation.
3. Parsed using Pandas or Gemini Vision (`bank_extractor.py`).
4. Iterates over rows and creates `BankLedger` records with `is_matched=False`, `company_id=active_company_id`.

#### Possible statuses
- `Unmatched (Available)`: `is_matched = False`, `matched_invoice_id = None`.
- `Matched (Allocated)`: `is_matched = True`, `matched_invoice_id = <Invoice.id>`.

#### Example
A wire transfer arrives: Date: `2026-09-18`, Description: `WIRE IN: ACME CORP INV-1092 / REF-99281`, Amount: `$1,250.00`. Stored as `BankLedger` entry with primary key `id = 890`.

#### Common mistakes
- Re-uploading the same statement file without checking for existing date ranges, causing duplicate ledger entries. (Resolved via Anti-Duplicate Auditor).

#### Related features
- [3.4 Autonomous AI Reconciliation](#34-autonomous-ai-reconciliation-11--5-layer-fee-protocol)
- [3.8 Anti-Duplicate Auditor](#38-anti-duplicate-detection--ledger-conflict-auditor)

---

### 3.4 Autonomous AI Reconciliation (1:1 & 5-Layer Fee Protocol)

#### What is it?
An autonomous LangGraph multi-agent engine that automatically reconciles open invoices against bank ledger deposits using exact matching, fuzzy vendor recognition, and a mathematically rigorous 5-layer shortfall protocol.

#### Why does it exist?
Eliminates hundreds of hours of manual matching while safely absorbing acceptable payment gateway fees, wire charges, and minor variances without halting operations.

#### When should I use it?
- Daily after importing bank statement transactions.
- During month-end close to execute high-volume autonomous settlement.

#### How to use it
1. Navigate to **Reconciliation** (`/reconciliation`).
2. Click **Run AI Reconcile**.
3. (Optional) Configure special instructions or fee tolerance parameters (e.g., Allow wire fee up to $50).
4. Monitor the live execution logs as the agent iterates through candidate pairs.
5. View the final execution report showing processed, paid, and exception counts.

#### What happens in the backend?
1. Request received at `POST /api/agent/run-reconciliation`.
2. Validates plan entitlement (`ai_reconciliation` feature gate).
3. The LangGraph state machine ([`agent.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/agent.py)) executes:
   - **Candidate Fetching:** Queries pending invoices and unmatched bank ledger rows for the active company.
   - **Tax Adjustment:** Evaluates `reconciliation_amount` (using `InvoiceTax.subtotal` if `tax_applied` is true).
   - **1:1 Matching:** Checks for exact reference ID match, vendor token match, and amount equivalence.
   - **5-Layer Fee Evaluation:** If payment is less than invoice amount, evaluates shortfall via [`shortfall_evaluator.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/shortfall_evaluator.py):
     - Layer 1: Shortfall $\le 5.0\%$.
     - Layer 2: Shortfall $\le \$100.00$ absolute cap.
     - Layer 3: Matches known gateway fee patterns (Stripe, PayPal, Wire).
     - Layer 4: Automatic fee absorption and journal write-off.
     - Layer 5: Escalation to Human Escrow if thresholds exceeded.
4. Updates matched `Invoice.status = "paid"`, `Invoice.matched_ledger_id = ledger.id`.
5. Updates `BankLedger.is_matched = True`, `BankLedger.matched_invoice_id = invoice.id`.
6. Consumes exactly 1 reconciliation allowance unit.

#### Possible statuses
- `paid`: Fully matched and settled.
- `exception_human_review`: Discrepancy or fee limit exceeded; staged for human review.

#### Example
Invoice #1042 for $5,000.00 has an incoming bank deposit of $4,965.00 ($35 shortfall, 0.7%). Shortfall is below 5% and under $100 ceiling. Agent absorbs $35 fee as wire charge, marks invoice as `paid`, and locks the transaction.

#### Common mistakes
- Assuming batch size equals monthly plan quota. (See [Section 6](#6-reconciliation-engine--quota-architecture)).

#### Related features
- [3.5 Multi-Transaction Split Reconciliation](#35-multi-transaction-split-reconciliation-workbench)
- [3.7 Human-in-the-Loop Exception Review](#37-human-in-the-loop-exception-review-escrow)

---

### 3.5 Multi-Transaction Split Reconciliation Workbench

#### What is it?
A combinatorial subset-sum engine designed to identify multiple partial bank deposits that collectively settle a single vendor invoice (e.g., two deposits of $600 and $400 settling a $1,000 invoice).

#### Why does it exist?
Enterprise clients and large customers frequently pay invoices in split milestones, deposits, or installments. Legacy software fails to match these without manual formulas.

#### When should I use it?
- When an invoice remains unpaid despite multiple incoming bank credits from the same vendor.
- When reviewing split payment candidates staged by the AI agent.

#### How to use it
1. Navigate to **Split Reconciliation** (`/split-reconciliation`).
2. Click **Scan Split Matches** or select an exception invoice.
3. Review proposed candidate bundles showing:
   - Target Invoice details (ID, Vendor, Due Date, Total Amount).
   - Candidate Bank Transactions (IDs, Dates, Individual Amounts, Descriptions).
   - Aggregated Sum and Match Confidence score.
4. Verify that all transactions belong to the same vendor and reference.
5. Click **Approve & Apply Split Match**.

#### What happens in the backend?
1. Evaluated via `POST /api/reconciliation/multi-match/scan` and applied via `POST /api/reconciliation/multi-match/apply` in [`controllers/reconciliation_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/reconciliation_controller.py).
2. Combinatorial solver in [`multi_reconciler.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/multi_reconciler.py) evaluates candidate combinations of $k \in [2, 5]$ unmatched deposits.
3. Enforces strict safety rules: **Cross-vendor aggregation is strictly prohibited**. Transactions must share vendor tokens or reference keys.
4. On approval, atomically executes:
   - `Invoice.status = "paid"`.
   - `Invoice.matched_ledger_id = ledger_ids[0]`.
   - `Invoice.matched_ledger_ids = json.dumps(ledger_ids)`.
   - All participating `BankLedger` records updated to `is_matched = True`, `matched_invoice_id = invoice.id`.
   - Writes immutable `AuditLog` entry.

#### Possible statuses
- `MATCHED_AFTER_AGGREGATION`: Candidate combination exactly equals invoice amount.
- `AMBIGUOUS_COMBINATION`: Multiple distinct subsets yield the target amount; requires manual selection.
- `REJECTED_CANDIDATE`: Candidate sum matches mathematically but violates vendor identity rules.

#### Example
Invoice #512 for $2,000.00 is matched to Transaction #301 ($1,200.00) and Transaction #304 ($800.00) from the same vendor. Upon approval, both ledger entries lock to Invoice #512.

#### Common mistakes
- Attempting to combine transactions across different vendors. The engine strictly blocks this to prevent ledger contamination.

#### Related features
- [3.6 Partial Payment Matching](#36-partial-payment-matching-workbench)
- [3.7 Exception Review](#37-human-in-the-loop-exception-review-escrow)

---

### 3.6 Partial Payment Matching Workbench

#### What is it?
A dedicated workbench for managing single partial payments where an incoming transaction covers only a portion of an invoice, leaving an active outstanding balance.

#### Why does it exist?
Invoices should not be forced into a binary paid/unpaid state. Partial matching records received cash immediately while keeping the remaining debt actively tracked.

#### When should I use it?
- When a customer or debtor remits an installment or partial deposit.
- When an invoice has an outstanding balance requiring a payment reminder.

#### How to use it
1. Navigate to **Partial Matching** (`/partial-matching`).
2. Review the **Active Invoices with Outstanding Partial Balances** register.
3. Select an invoice to view correlated candidate transactions.
4. Click **Accept Partial Match**.
5. Input optional CFO review notes and choose whether to dispatch an automated statement notice to the vendor.
6. Click **Confirm Partial Settlement**.
7. The paid amount is credited, the remaining balance is updated, and an automated reminder is scheduled.

#### What happens in the backend?
1. Request processed by `POST /api/partial-matching/accept` in [`controllers/reconciliation_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/reconciliation_controller.py).
2. Executes logic in [`partial_reconciler.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/partial_reconciler.py):
   - Validates that the transaction is not already allocated to another invoice.
   - Marks the `BankLedger` transaction as `is_matched = True`, `matched_invoice_id = invoice.id`.
   - Calculates `new_total_paid` and `new_remaining = invoice.amount - new_total_paid`.
   - **Crucial Rule:** If `new_remaining > 0.01`, the invoice **remains in `exception_human_review` status** (it is NOT marked paid).
   - Appends transaction ID to `Invoice.matched_ledger_ids`.
   - Automatically creates an active `Reminder` record for the outstanding balance.
   - (Optional) Dispatches a plain-text statement notice via Gmail SMTP.

#### Possible statuses
- `Partially Paid (Active Exception)`: `status = "exception_human_review"`, `remaining_balance > 0.01`.
- `Fully Settled`: `status = "paid"`, `remaining_balance <= 0.01`.

#### Example
Invoice #601 is for $1,000.00. Bank deposit #902 for $400.00 is accepted as a partial match. The invoice status remains `exception_human_review`, `$400.00` is credited, and an active reminder for `$600.00` due on the original due date is generated.

#### Common mistakes
- Expecting a partially matched invoice to move to `paid`. Invoices only transition to `paid` when the remaining balance reaches $0.00.

#### Related features
- [3.5 Multi-Transaction Split Reconciliation](#35-multi-transaction-split-reconciliation-workbench)
- [3.7 Exception Review](#37-human-in-the-loop-exception-review-escrow)

---

### 3.7 Human-in-the-Loop Exception Review Escrow

#### What is it?
A dedicated review queue where all flagged discrepancies, unresolved fee overages, suspected duplicates, and partial payment proposals are held for authorized human review.

#### Why does it exist?
Provides a failsafe security gate ensuring that autonomous AI agents never settle ambiguous, high-risk, or disputed financial transactions without human oversight.

#### When should I use it?
- Daily during exception clearance.
- When an invoice has been flagged by the 5-layer shortfall engine as exceeding fee thresholds.

#### How to use it
1. Navigate to **Reconciliation** (`/reconciliation`) and scroll to the **Exception Invoices (Human-in-the-Loop)** table.
2. Click **Review** on any exception record.
3. Review AI reasoning, discrepancy notes, and proposed transactions.
4. Execute one of three actions:
   - **Approve & Mark Paid:** Forces settlement and locks selected ledger transactions.
   - **Accept Partial Match:** Credits available transactions and retains active balance tracking.
   - **Reject / Flag Fraud:** Rejects match, releases transactions, and marks invoice as `rejected`.
5. (Optional) Click **Generate Vendor Email** to create a zero-markdown plain-text inquiry.

#### What happens in the backend?
1. Handled by endpoints in [`controllers/exceptions_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/exceptions_controller.py):
   - `POST /api/exceptions/{id}/resolve`
   - `POST /api/exceptions/{id}/accept-partial-match`
   - `POST /api/exceptions/{id}/generate-email`
2. **Anti-Double-Spend Guard:** Backend verifies that none of the candidate bank ledger transactions are already claimed by another paid invoice. If a conflict exists, HTTP 409 Conflict is returned.
3. **Reference Mismatch Guard:** Checks if bank memos contain conflicting invoice references.
4. Status and audit notes are updated, and full compliance traces are committed to `audit_logs`.

#### Possible statuses
- `exception_human_review`: Awaiting operator sign-off.
- `paid`: Approved and settled.
- `rejected`: Rejected and closed.

#### Example
An invoice for $10,000 has a bank deposit of $9,200 (shortfall $800, exceeding the $100 ceiling). The AI halts and routes it to Escrow. The CFO reviews the contract, notes an authorized $800 early-settlement discount, enters audit notes, and clicks **Approve & Mark Paid**.

#### Common mistakes
- Attempting to approve an invoice when the associated bank transaction has already been linked to another invoice. The system will throw a 409 Conflict error.

#### Related features
- [3.4 Autonomous AI Reconciliation](#34-autonomous-ai-reconciliation-11--5-layer-fee-protocol)
- [3.8 Anti-Duplicate Auditor](#38-anti-duplicate-detection--ledger-conflict-auditor)

---

### 3.8 Anti-Duplicate Detection & Ledger Conflict Auditor

#### What is it?
A forensic integrity service that detects duplicate invoices, identical bank transaction claims, and conflicting ledger allocations across the entire database.

#### Why does it exist?
Double-paying a vendor or assigning one bank deposit to multiple invoices creates severe financial leakage, fictitious revenue, and audit failure.

#### When should I use it?
- Whenever duplicate invoice alerts appear on the dashboard.
- Before closing monthly accounts to audit ledger allocations.

#### How to use it
1. Navigate to **Duplicates** (`/duplicates`).
2. View detected duplicate clusters and confidence scores.
3. Click **Audit Ledger Matches** to run a cross-table integrity scan.
4. If duplicate ledger allocations are found, click **Auto-Resolve Duplicate Matches**.
5. The system preserves the primary match and unlinks secondary conflicts, routing them back to Exception Review.

#### What happens in the backend?
1. Handled by `GET /api/reconciliation/audit-duplicate-matches` and `POST /api/reconciliation/resolve-duplicate-matches`.
2. [`reconciliation_auditor.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/reconciliation_auditor.py) executes SQL group-by queries over `bank_ledger.matched_invoice_id` and `invoices.matched_ledger_id`.
3. Finds any bank transaction linked to more than one invoice.
4. Auto-resolution retains the oldest valid match, sets `is_matched = False` on duplicates, reverts conflicting invoices to `exception_human_review`, and writes an audit event.

#### Possible statuses
- `RESOLVED`: Duplicate link broken; conflicting invoice routed to review.
- `FLAGGED_DUPLICATE`: Transaction or invoice identified as identical in amount, vendor, and date window.

#### Example
Bank Ledger #410 ($1,500.00) is mistakenly linked to both Invoice #201 and Invoice #204. The auditor detects the conflict, preserves Invoice #201, unlinks Invoice #204, and flags Invoice #204 for human review.

#### Common mistakes
- Manually editing database records without running the auditor, leaving orphaned ledger IDs in `Invoice.matched_ledger_ids`.

#### Related features
- [3.7 Exception Review](#37-human-in-the-loop-exception-review-escrow)
- [3.11 Fraud Detection Shield](#311-fraud-detection--anti-impersonation-shield)

---

### 3.9 AI Search Agent (Find Invoice & Financial Intelligence)

#### What is it?
A natural language financial intelligence search engine capable of answering complex inquiries regarding invoices, vendors, payment statuses, and discrepancies in English, Hindi, and Hinglish.

#### Why does it exist?
Enables CFOs and executives to get instantaneous answers to operational questions without navigating complex database filters or running SQL queries.

#### When should I use it?
- To check payment status: *"Has invoice #1042 been paid yet?"*
- To inspect vendor totals: *"What is the total unpaid balance for Cloudflare?"*
- To identify urgent issues: *"Are there any fire invoices or payment discrepancies right now?"*

#### How to use it
1. Navigate to **Find Invoice** (`/find-invoice` or `/search`).
2. Type or dictate your query in the conversational search bar.
3. View the structured response containing bold financial figures, status badges, direct records, and contextual related records.

#### What happens in the backend?
1. Query sent to `POST /api/search/ai` in [`merge_search_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/merge_search_controller.py).
2. Handled by [`ai_search_agent.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/ai_search_agent.py):
   - Detects language (English vs. Hinglish).
   - Extracts vendor tokens, invoice numbers, transaction IDs, amounts, and dates.
   - Executes exact database relationship lookups (**Direct Records**).
   - Identifies contextual records (**Related Records**).
   - **Strict Scope Isolation:** Primary metrics, counts, and statuses are computed **strictly from Direct Records**. Related records are presented in an auxiliary section and cannot mutate primary financial totals.
   - Formats clean Markdown response via Fireworks AI MiniMax or deterministic fallback engine.

#### Possible statuses
- Returns structured responses categorized by `Direct Match` or `Related Context`.

#### Example
Query: *"Transaction #890 status kya hai?"*  
Response: *"Bank Ledger Transaction #890 Detail: Reference `TXN-890`, Received Amount: **$1,250.00**. Status: ✅ **Reconciled / Matched to Invoice #452** (Acme Cloud Inc., **$1,250.00**, Status: **PAID**)."*

#### Common mistakes
- Expecting related context records to be added into the primary transaction totals. (See [Section 10](#10-ai-search-agent-direct-records-vs-related-records-architecture)).

#### Related features
- [3.1 Invoices Dashboard](#31-invoices-dashboard--document-ingestion)
- [3.3 Bank Ledger](#33-bank-ledger--transaction-import)

---

### 3.10 Cash Flow Intelligence & Predictive Treasury

#### What is it?
A predictive treasury analytics engine providing real-time cash position calculations, 13-week rolling cash flow forecasts, liquidity stress scenarios, and working capital metrics (DSO/DPO).

#### Why does it exist?
Provides forward-looking visibility into enterprise liquidity, preventing cash shortfalls and enabling strategic capital deployment.

#### When should I use it?
- Weekly treasury planning and liquidity stress testing.
- Calculating runway under conservative or stressed market conditions.

#### How to use it
1. Navigate to **Cash Flow** (`/cash-flow`).
2. Inspect the **Current Cash Position** card (Opening Balance + Inflows - Outflows).
3. Toggle between forecast horizons: **30-Day**, **60-Day**, **90-Day**, or **13-Week Rolling**.
4. Select scenario drivers: **Base**, **Conservative**, **Stress**, or **Optimistic**.
5. Inspect the **Liquidity Risk Engine** cards for buffer deficit warnings or vendor concentration risks.

#### What happens in the backend?
1. Queries handled by `GET /api/cash-flow/analytics` in [`controllers/cash_flow_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/cash_flow_controller.py).
2. Executed by [`cash_flow_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/cash_flow_service.py):
   - Strict separation of Current Position, Actual Inflows, Actual Outflows, and Scheduled AP Outflows.
   - Classifies line items into Operating, Investing, Financing, or Unclassified.
   - Computes daily rolling balances:
     $$\text{Balance}_{t} = \text{Balance}_{t-1} + \text{Inflows}_{t} - \text{Outflows}_{t}$$
   - Runs 12 automated liquidity risk checks (runway, burn rate, concentration, buffer breaches).

#### Possible statuses
- `HEALTHY`: Cash balance exceeds minimum safety buffer across all horizons.
- `WARNING`: Buffer breach projected within 30 to 60 days.
- `CRITICAL`: Immediate deficit projected; action required.

#### Example
A company with $250,000 cash and $80,000 in scheduled AP due over 30 days runs a Stress Scenario (15% delayed collections). The engine warns of a $12,000 buffer deficit in Week 4 and recommends rescheduling Net 60 disbursements.

#### Common mistakes
- Confusing historical cash ledger balances with scheduled future accounts payable obligations.

#### Related features
- [3.2 Payment Terms](#32-payment-terms--due-date-governance)
- [3.4 Autonomous AI Reconciliation](#34-autonomous-ai-reconciliation-11--5-layer-fee-protocol)

---

### 3.11 Fraud Detection & Anti-Impersonation Shield

#### What is it?
A security engine that intercepts vendor invoices before reconciliation to detect bank account hijacking, lookalike email spoofing, ghost shell vendors, and historical billing spikes.

#### Why does it exist?
B2B payment fraud (such as CEO fraud or vendor account takeover) causes billions in unrecoverable enterprise losses. SynaptiFi catches these threats before funds are disbursed.

#### When should I use it?
- Automatically on every invoice ingestion.
- Manually in **Fraud Detection** (`/fraud-detection`) to audit quarantined invoices.

#### How to use it
1. Navigate to **Fraud Detection** (`/fraud-detection`).
2. Review the **Quarantined Invoices** queue.
3. Inspect fraud risk scores (0 to 100) and triggered fraud signals.
4. Verify banking details against the **Trusted Vendor Registry**.
5. Take action:
   - **Release & Verify:** Confirm legitimate vendor banking updates.
   - **Quarantine / Reject:** Permanently block fraudulent disbursement.
6. Export the verified clean invoices CSV for ERP ingestion.

#### What happens in the backend?
1. Evaluated by [`fraud_detection_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/fraud_detection_service.py) via [`controllers/fraud_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/fraud_controller.py).
2. Runs 5 automated security layers:
   - **Bank Account Hijack:** Compares bank account & routing numbers against `Vendor` records.
   - **Domain Spoofing:** Uses Levenshtein distance and homoglyph detection (e.g. `c1oudflare.com` vs `cloudflare.com`).
   - **Ghost Vendor Detection:** Validates Tax ID formatting and flags residential PO Box addresses.
   - **Velocity & Spike Anomalies:** Flags amounts >200% of 6-month historical averages.
   - **Clean Invoice Exporter:** Generates verified RFC 4180 CSVs.

#### Possible statuses
- `CLEAN`: Passed all fraud checks (Risk Score < 30).
- `SUSPICIOUS`: Minor signal triggered (Risk Score 30 - 69); review suggested.
- `QUARANTINED`: Critical fraud signal detected (Risk Score $\ge$ 70); blocked from reconciliation.

#### Example
An invoice arrives from `billing@c1oudflare.com` with a new bank routing number. The engine detects homoglyph substitution and an unregistered bank account, assigns a Risk Score of 95, quarantines the invoice, and halts reconciliation.

#### Common mistakes
- Approving an invoice in Exception Review without resolving its active Fraud Quarantine status.

#### Related features
- [3.1 Invoices Dashboard](#31-invoices-dashboard--document-ingestion)
- [3.8 Anti-Duplicate Auditor](#38-anti-duplicate-detection--ledger-conflict-auditor)

---

### 3.12 Multi-Company & Role-Based Access Control (RBAC)

#### What is it?
An enterprise governance architecture supporting up to 10 legal entity companies per organization, 20 team seats, 6 system roles, and granular custom permissions.

#### Why does it exist?
Ensures strict multi-tenant data isolation, enforces separation of duties, and complies with SOC2/ISO27001 regulatory standards.

#### When should I use it?
- When managing multiple subsidiaries, global entities, or currency books.
- When inviting accountants, auditors, or department approvers to the platform.

#### How to use it
1. Navigate to **Companies** (`/settings/companies`) to register legal entities (name, currency, tax ID).
2. Switch active entities using the company dropdown in the top navigation bar.
3. Navigate to **Team** (`/settings/team`) and click **Invite Member**.
4. Enter email, select allowed companies, and assign a role (`Admin`, `Accountant`, `Approver`, etc.).
5. Navigate to **Roles** (`/settings/roles`) to build custom role matrices.

#### What happens in the backend?
1. Managed via [`controllers/organization_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/organization_controller.py) and [`rbac_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/rbac_service.py).
2. Active company resolved via `X-Company-ID` HTTP header.
3. Tenancy verified against `CompanyMembership` and `OrganizationMember`.
4. Permissions checked via FastAPI dependency `require_permission(permission_key)`.
5. Privilege escalation guard blocks users from granting permissions they do not possess.

#### Possible statuses
- Roles: `OWNER`, `ADMIN`, `FINANCE_MANAGER`, `ACCOUNTANT`, `APPROVER`, `VIEWER`.
- Invitation Statuses: `pending`, `accepted`, `expired`, `revoked`.

#### Example
A holding company creates two entities: "SynaptiFi US (USD)" and "SynaptiFi UK (GBP)". An external accountant is assigned the `ACCOUNTANT` role scoped exclusively to the UK entity. The accountant cannot view US invoices or approve payments.

#### Common mistakes
- Forgetting to pass the `X-Company-ID` header when interacting with the REST API directly, causing the backend to fall back to the default company.

#### Related features
- [3.14 Subscription Billing](#314-subscription-billing--quota-management)
- [Forensic Audit Trail (`/settings/audit-logs`)](#11-multi-company-tenancy-rbac--security-matrix)

---

### 3.13 Customer Support Helpdesk Agent

#### What is it?
An embedded AI technical support agent that answers user inquiries, troubleshoots reconciliation discrepancies, and creates support tickets with guaranteed 24 to 48-hour SLAs.

#### Why does it exist?
Provides immediate operational guidance without requiring users to leave the workflow.

#### When should I use it?
- When encountering reconciliation errors, fee protocol questions, or billing inquiries.
- To open a formal support ticket with engineering.

#### How to use it
1. Navigate to **Support** (`/support`).
2. Type your question in the chat console (e.g., *"Why was invoice #452 sent to exception review?"*).
3. The AI agent analyzes platform context and explains the relevant rule or fee threshold.
4. If unresolved, click **Create Support Ticket**, select priority, and submit.

#### What happens in the backend?
1. Evaluated by [`support_agent.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/support_agent.py) via [`controllers/support_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/support_controller.py).
2. **Strict Guardrail Policy:** The agent is strictly restricted to SynaptiFi operations. Queries on general trivia, coding, or non-finance topics are politely refused.
3. Creates a `SupportTicket` record with `sla_deadline = now() + 24h/48h`.

#### Possible statuses
- `open`, `in_progress`, `resolved`, `closed`.

#### Example
User asks: *"Can I combine 3 bank deposits for one invoice?"*  
Agent responds: *"Yes! SynaptiFi's Multi-Transaction Split Reconciliation Engine automatically scans combinations of up to 5 transactions for the same vendor. Navigate to Split Reconciliation to approve the match."*

#### Common mistakes
- Asking the support agent general non-financial questions. The guardrail engine will reject the query.

#### Related features
- [3.4 Autonomous AI Reconciliation](#34-autonomous-ai-reconciliation-11--5-layer-fee-protocol)

---

### 3.14 Subscription Billing & Quota Management

#### What is it?
The automated billing and entitlement engine managing B2B SaaS tiers, monthly invoice reconciliation quotas, team seat caps, and payment gateway webhooks.

#### Why does it exist?
Enforces fair-use resource limits, automates monthly billing cycles, and gates advanced enterprise capabilities.

#### When should I use it?
- To upgrade or downgrade your subscription tier.
- To inspect current month invoice processing usage and remaining quota.
- To access Stripe Customer Portal for tax invoices and payment methods.

#### How to use it
1. Navigate to **Billing** (`/billing`).
2. View current plan details, renewal dates, and invoice usage meters.
3. Click **Upgrade Plan** on any desired tier (Starter, Pro, Business, Enterprise).
4. Complete payment via Stripe Checkout or Razorpay modal.
5. Instantaneous plan activation occurs upon webhook confirmation.

#### What happens in the backend?
1. Handled by [`billing_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/billing_service.py) and [`stripe_billing_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/stripe_billing_service.py).
2. Validates usage limits using FastAPI dependency `check_usage_limit`.
3. Verifies incoming webhook HMAC-SHA256 signatures (`stripe-signature` or `X-Razorpay-Signature`).
4. On `checkout.session.completed` or `subscription.charged`:
   - Updates `User.current_plan_id` and `Organization.current_plan_id`.
   - Resets `UsageTracker.invoices_processed_count = 0`.
   - Adjusts `max_companies` and `max_seats`.

#### Possible statuses
- `active`, `trialing`, `past_due`, `canceled`, `halted`.

#### Example
A company on the Pro Plan processes 480 of their 500 monthly invoices. Upon reaching 500, the system prompts them to upgrade to Business Plan (3,000 invoices/month) to continue processing.

#### Common mistakes
- Confusing the monthly plan quota (e.g. 500 invoices/mo) with the background job batch size (e.g. 100 invoices/run).

#### Related features
- [3.12 Multi-Company & RBAC](#312-multi-company--role-based-access-control-rbac)

---

## 4. End-to-End Invoice Lifecycle Specification

The complete end-to-end lifecycle of a vendor invoice within SynaptiFi is governed by a 13-stage deterministic state machine:

```
[1. Upload Document] (PDF / CSV / Image)
       │
       ▼
[2. File Security & Validation] (MIME, Size, Path Traversal Defense)
       │
       ▼
[3. OCR / Vision Extraction] (PyPDF2 Text or Gemini Vision / MiniMax OCR)
       │
       ▼
[4. Invoice Record Creation] (Stored in `invoices` with Status: PENDING)
       │
       ▼
[5. Tax Detection & Breakdown] (Generates `invoice_taxes` record; sets `tax_applied`)
       │
       ▼
[6. Fraud & Impersonation Shield] (Checks Bank Hijack, Lookalike Domains, Spikes)
       ├──► [High Risk] ──► [Quarantine Queue] (Blocked from matching)
       │
       ▼ [Clean]
[7. Due Date & Terms Scheduling] (Calculates Net 15/30/60 Due Date & Reminders)
       │
       ▼
[8. Reconciliation Eligibility] (Verifies Status: PENDING, Amount > 0, Company Match)
       │
       ▼
[9. Autonomous AI Reconciliation Core]
       ├──► Exact 1:1 Match ──────────────► [Settlement] ──► Status: PAID
       ├──► 5-Layer Fee Tolerance Pass ──► [Settlement] ──► Status: PAID
       ├──► Multi-Txn Split Detected ────► Staged in Split Workbench
       └──► Fee / Amount Mismatch ───────► Staged in Exception Escrow
                                                   │
                                                   ▼
                                      [10. Human Review Escrow]
                                           ├── Approve & Mark Paid ──► Status: PAID
                                           ├── Accept Partial Match ─► Status: EXCEPTION (Active)
                                           └── Reject / Dispute ─────► Status: REJECTED
                                                   │
                                                   ▼
                                      [11. Ledger Lock & Settlement]
                                           ├── BankLedger.is_matched = True
                                           ├── BankLedger.matched_invoice_id = Invoice.id
                                           └── Unique Constraint Enforced
                                                   │
                                                   ▼
                                      [12. Compliance Audit Logging]
                                           └── Append-only AuditLog record committed
```

### Stage Details & Rules
1. **Upload:** User or API submits invoice document to `/api/invoices/upload`.
2. **Validation:** Checks file extensions (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.csv`), validates MIME type, sanitizes filename via `os.path.basename`, and assigns a UUID storage path in `./temp`.
3. **Extraction:** Fast text extraction via `pdfplumber` executes first. If text density is below threshold (<50 characters), routes to Gemini Vision OCR or Fireworks MiniMax for high-accuracy vision parsing.
4. **Creation:** Inserts row into `invoices` table. Crucially, relational identity is established exclusively via `Invoice.id` (integer autoincrement primary key).
5. **Tax Detection:** Parses subtotal, tax amounts, and rates. If tax is present, sets `tax_applied = True`, creates `InvoiceTax` child record, and aligns `Invoice.amount = InvoiceTax.subtotal`.
6. **Fraud Screening:** Compares extracted bank account numbers against `Vendor` registry. If mismatch or lookalike domain is detected, sets `risk_level="HIGH"`, routes to Quarantine, and blocks reconciliation.
7. **Terms Scheduling:** If payment terms are specified, sets `due_date`, flags `ai_reconciliation_scheduled = True`, and schedules automated reminders.
8. **Eligibility Check:** AI agent queries only invoices where `status = "pending"` and `company_id = active_company_id`.
9. **Reconciliation Core:** Evaluates 1:1 match, 5-layer fee protocol, and subset-sum split combinations.
10. **Exception Escrow:** If discrepancies exceed thresholds, invoice moves to `exception_human_review`. AI ReAct agent drafts plain-text vendor inquiry email.
11. **Human Resolution:** Operator executes Approve, Accept Partial, or Reject via `/api/exceptions/{id}/resolve`.
12. **Ledger Locking:** Matched bank transactions are cryptographically locked (`is_matched = True`, `matched_invoice_id = invoice.id`). Unique foreign key barriers prevent double-reconciliation.
13. **Audit Trail:** An immutable JSON event is committed to `audit_logs` detailing the actor, IP address, timestamp, previous status, and new status.

---

## 5. Tax System Implementation & Derived Reconciliation Amount

### 5.1 The Current Implementation
SynaptiFi implements a dual-entity tax model separating gross document totals from net reconciliation amounts.

#### Database Architecture:
- [`Invoice.tax_applied`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/models.py#L93): Boolean flag indicating whether tax breakdown is active.
- [`InvoiceTax`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/models.py): Child table linked via foreign key `invoice_id -> invoices.id`:
  - `subtotal`: Net amount before tax (Float).
  - `tax_amount`: Calculated tax amount (Float).
  - `total`: Gross document total inclusive of tax (Float).
  - `tax_type`: String enum (`GST`, `VAT`, `Sales Tax`).
  - `tax_rate`: Percentage rate (e.g., 18.0 for 18% GST).

### 5.2 The Derived Reconciliation Amount Formula
In B2B commerce, enterprise customers frequently remit payments net of withholding taxes (TDS/WHT) or against pre-tax subtotals when taxes are settled via separate reverse-charge mechanisms. 

To handle this seamlessly, SynaptiFi enforces the **Derived Reconciliation Amount Rule**:

$$\text{reconciliation\_amount} = \begin{cases} \text{InvoiceTax.subtotal}, & \text{if } \text{Invoice.tax\_applied} = \text{true} \\ \text{Invoice.amount}, & \text{if } \text{Invoice.tax\_applied} = \text{false} \end{cases}$$

> [!IMPORTANT]
> **The original gross invoice total is NEVER lost or mutated.**  
> When `tax_applied` is true, the gross legal total remains preserved in `InvoiceTax.total`. The active field `Invoice.amount` is adjusted to reflect the net subtotal to enable automated matching against bank ledger deposits.

### 5.3 General Invoice vs Payment Term Invoice Tax Handling
Both **General Invoices** and **Payment Term Invoices** pass through the **exact same tax pipeline**:
- In the Invoices Register, any invoice can have tax applied via `POST /api/invoices/{id}/apply-tax` or removed via `POST /api/invoices/{id}/remove-tax`.
- When tax is removed, `Invoice.tax_applied` is reset to `False`, the `InvoiceTax` record is deleted, and `Invoice.amount` reverts to the gross total (`InvoiceTax.total`).

> [!WARNING]
> **Legal Disclaimer:** SynaptiFi is an operational financial reconciliation and matching tool. It is **not** a certified statutory tax filing engine or global tax-law advisory system. Users must verify local tax compliance with qualified legal advisors.

---

## 6. Reconciliation Engine & Quota Architecture

### 6.1 Reconciliation Engine Capabilities
The SynaptiFi reconciliation engine provides five primary matching capabilities:
1. **Exact 1:1 Matching:** Matches a single bank deposit to a single invoice when reference numbers, vendor tokens, and amounts match exactly.
2. **5-Layer Fee Shortfall Matching:** Absorbs normal wire/gateway fees when underpayments fall within allowable tolerances (shortfall $\le 5\%$ and $\le \$100$).
3. **Multi-Transaction Split Matching:** Combines multiple partial deposits ($k \in [2, 5]$) belonging to the same vendor to settle a single invoice.
4. **Partial Payment Matching:** Allocates a deposit smaller than the invoice, leaving the invoice in active exception status with an updated balance.
5. **Overpayment & Shortfall Detection:** Identifies overpayments or severe underpayments and routes them to Human Escrow with automated vendor inquiry drafts.

### 6.2 Key Reconciliation Statuses
- `MATCHED_AFTER_AGGREGATION`: Invoice settled via combination of multiple bank transactions.
- `PARTIALLY_PAID`: Partial tranche credited; balance remains active under human review.
- `OVERPAID`: Incoming deposits exceed the total invoice liability; flagged for credit memo or refund.
- `REJECTED_CANDIDATE`: Candidate match rejected due to vendor token conflict or memo mismatch.
- `AMBIGUOUS_COMBINATION`: Multiple distinct transaction subsets yield the same amount; human selection required.

### 6.3 The 1-Invoice = 1-Credit Quota Rule
A fundamental architectural invariant in SynaptiFi is the reconciliation quota credit rule:

> [!NOTE]
> **One invoice consumes at most ONE reconciliation credit/allowance unit**, regardless of whether 1, 2, or 5 bank ledger transactions are combined to settle it.  
> Bank ledger transactions do not consume invoice reconciliation credits.

### 6.4 Batch Execution Size vs Monthly Plan Allowance
It is critical to distinguish between **Job Execution Batch Size** and **Monthly Plan Quota**:
- **Monthly Plan Quota:** The total number of invoices an organization is entitled to reconcile during a 30-day billing cycle (e.g., Starter = 100, Pro = 500, Business = 3,000, Enterprise = 5,000).
- **Execution Batch Size:** An execution safety limit controlling how many candidate invoices the AI agent processes in a single run (default = 100 invoices).

#### Practical Example:
Suppose an enterprise on the Business Plan (3,000 invoices/month) has 1,000 pending invoices in their account:
1. The operator clicks **Run AI Reconcile** with a batch size of 100.
2. The agent processes **100 invoices** and halts.
3. The remaining **900 invoices remain pending** in the database.
4. The organization's usage tracker records that 100 of their 3,000 monthly allowance credits have been consumed.

---

## 7. Split Payment Combinatorial Engine & Safety Gates

### 7.1 Real-World Split Payment Example
Consider an invoice issued by "Acme Logistics" for **$200.00**:
- On Sept 10, Bank Transaction A arrives: **$80.00** (Memo: `ACME DEP 1`).
- On Sept 14, Bank Transaction B arrives: **$120.00** (Memo: `ACME FINAL BAL`).
- Neither transaction matches $200.00 individually.
- The Split Payment Engine identifies the subset $\{A, B\}$:
  $$\$80.00 + \$120.00 = \$200.00$$
- The combination is staged in the Split Reconciliation Workbench with a high confidence score.
- The operator reviews and clicks **Approve & Apply Split Match**.
- The invoice transitions to `paid`, Transactions A and B are locked to the invoice, and an immutable audit record is committed.

### 7.2 Safety Gates Against Blind Aggregation
A critical flaw in naive matching algorithms is the blind aggregation of arbitrary numbers (e.g., summing an unrelated coffee receipt of $15 with a software charge of $185 to settle a $200 hardware invoice).

SynaptiFi enforces five strict safety gates in [`multi_reconciler.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/multi_reconciler.py):
1. **Strict Vendor Identity Gate:** Candidate transactions **must** share normalized vendor name tokens or vendor acronyms with the target invoice. Transactions from different vendors are never aggregated.
2. **Invoice Reference Conflict Gate:** If a bank transaction's memo explicitly cites a different invoice reference (e.g. `INV-9999`), it is disqualified from being aggregated into `INV-2000`.
3. **Date Window Horizon:** Candidate transactions must occur within a bounded window: $[\text{invoice\_date} - 14\text{ days}, \text{due\_date} + 45\text{ days}]$.
4. **Anti-Reuse Guard:** Any transaction marked `is_matched = True` is excluded from the candidate pool.
5. **Mandatory Human Verification:** Split matches are **never** auto-settled silently in the background; they are staged for explicit operator approval.

---

## 8. Partial Match Workflow & Remainder Tracking

### 8.1 Step-by-Step Operational Flow
When an incoming payment covers only a fraction of an invoice, the system executes the Partial Match Workflow:

```
[Exception Review Table]
          │
          ▼ Click "Accept Partial Match"
[Partial Matching Workbench] (/partial-matching)
          │
          ├── 1. Automatically selects target Invoice by immutable `id`
          ├── 2. Filters candidate transactions (Vendor-matched & Unallocated only)
          ├── 3. Computes Paid Amount and Outstanding Balance
          ├── 4. Operator selects transaction(s) and clicks "Apply Partial Match"
          │
          ▼
[Backend Atomic Transaction Execution]
          ├── Updates BankLedger: `is_matched = True`, `matched_invoice_id = invoice.id`
          ├── Updates Invoice: Appends ledger ID to `matched_ledger_ids`
          ├── Status: Retains `exception_human_review` (NOT marked paid!)
          ├── Creates active Reminder record for outstanding balance
          ├── Writes human review trail to `Invoice.resolution_notes`
          └── Dispatches optional plain-text statement notice to vendor
```

### 8.2 Rejecting a Partial Match Candidate
If an operator inspects a proposed partial match and determines that the bank deposit does not belong to this invoice:
1. Operator clicks **Reject Candidate**.
2. Handled by `POST /api/partial-matching/reject`.
3. **Crucial Rule:** Rejecting a partial match proposal **does NOT cancel, reject, or void the invoice**.
4. The invoice remains active in `exception_human_review` status.
5. The bank transaction remains completely unallocated (`is_matched = False`) and available for other matches.
6. The rejection note is appended to `Invoice.resolution_notes` so the AI agent does not suggest the same pairing again.

---

## 9. Exception Review Operations & State Transitions

The Exception Review Escrow ([`controllers/exceptions_controller.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/controllers/exceptions_controller.py)) supports three primary operations:

### 9.1 Operation Comparison Matrix
| Dimension | Approve & Mark Paid | Accept Partial Match | Reject / Void Invoice |
| :--- | :--- | :--- | :--- |
| **API Endpoint** | `POST /api/exceptions/{id}/resolve` (`action="paid"`) | `POST /api/exceptions/{id}/accept-partial-match` | `POST /api/exceptions/{id}/resolve` (`action="rejected"`) |
| **Frontend Action** | "Approve & Mark Paid" button in modal | "Accept Partial Match" button in modal | "Reject" button in modal |
| **Validation** | Anti-double-spend check; reference conflict check. | Candidate ledger must be unmatched and vendor-relevant. | Scoping check; verifies user authorization. |
| **Invoice Status** | Transitions to `paid`. | Retains `exception_human_review`. | Transitions to `rejected`. |
| **Bank Ledger State** | Linked ledger(s) updated to `is_matched = True`. | Linked ledger(s) updated to `is_matched = True`. | If previously matched, releases ledger (`is_matched = False`). |
| **Outstanding Balance** | Becomes `$0.00`. | Recalculated: $\text{amount} - \text{paid}$. | Canceled; excluded from AP reports. |
| **Reminder Creation** | Completes/resolves all active reminders. | Creates new active `Reminder` for remainder. | Deactivates reminders. |
| **Audit Logging** | Commits `ACTION_APPROVE` audit record. | Commits `ACTION_PARTIAL_ACCEPT` audit record. | Commits `ACTION_REJECT` audit record. |

---

## 10. AI Search Agent: Direct Records vs Related Records Architecture

When an executive queries the AI Search Agent regarding an invoice, vendor, or bank deposit, SynaptiFi enforces strict separation between **Direct Records** and **Related Records**:

```
                                Executive Query
                                       │
                                       ▼
                     ┌───────────────────────────────────┐
                     │   DIRECT DATABASE RELATIONSHIPS   │
                     │  - Exact `Invoice.id` lookup       │
                     │  - `BankLedger.matched_invoice_id`│
                     │  - `Invoice.matched_ledger_id`    │
                     └─────────────────┬─────────────────┘
                                       │
                                       ▼
                   ┌───────────────────────────────────────┐
                   │            PRIMARY VERDICT            │
                   │  - Primary Transaction & Status       │
                   │  - Total Invoiced & Total Paid        │
                   │  - Exact Reconciliation Status        │
                   │  (Computed EXCLUSIVELY from Direct)   │
                   └───────────────────┬───────────────────┘
                                       │
                                       ▼
                   ┌───────────────────────────────────────┐
                   │       AUXILIARY RELATED CONTEXT       │
                   │  - Other invoices for same vendor     │
                   │  - Prior historical transactions      │
                   │  - Presented in "Related Records"     │
                   │  (CANNOT alter Primary Verdict)       │
                   └───────────────────────────────────────┘
```

### Architectural Guarantees:
1. **Direct Records:** Established strictly via foreign key relationships in the database (e.g., Transaction #890 linked via `matched_invoice_id` to Invoice #1016).
2. **Related Records:** Discovered via fuzzy token correlation, vendor name similarity, or broad date windows.
3. **Data Integrity Rule:** Related records are displayed purely as helpful context. **Related records must NEVER alter primary totals, invoice counts, transaction counts, payment statuses, or final verdicts.**

---

## 11. Multi-Company Tenancy, RBAC & Security Matrix

### 11.1 Tenancy Resolution Protocol
1. User authenticates via JWT Bearer token (`auth.py`).
2. Incoming HTTP requests present the active legal entity ID in the `X-Company-ID` header.
3. The RBAC dependency ([`rbac_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/rbac_service.py)) verifies:
   - Does the user hold an active `CompanyMembership` for this `company_id`?
   - Or is the user the `owner_user_id` of the parent `Organization`?
4. If verified, the database session scopes all queries to `company_id = active_company_id`.
5. If the header is missing, the backend resolves the user's default company. Cross-tenant access attempts return HTTP 403 Forbidden.

### 11.2 The 6 Default System Roles
| Role Code | Role Name | Intended Operator | Key Permissions Summary |
| :--- | :--- | :--- | :--- |
| `OWNER` | Owner | Organization Creator / Founder | Full unrestricted access across all companies, billing, team, custom roles, API keys, and financial data. |
| `ADMIN` | Admin | Finance Director / VP | Manage companies, team members, custom roles, and all financial operations. Cannot modify billing or delete org. |
| `FINANCE_MANAGER` | Finance Manager | Treasury Manager / AP Lead | Full operational finance access (invoices, ledgers, AI reconcile, splits, partials, alerts, email). |
| `ACCOUNTANT` | Accountant | Senior Accountant / Bookkeeper | Create and read invoices, import bank statements, view reconciliation and audit logs. No approvals or team mutations. |
| `APPROVER` | Approver | Department Head / Controller | Review and approve/reject reconciliation exceptions and matches. Read-only across invoices and ledgers. |
| `VIEWER` | Viewer | Executive / External Auditor | Read-only access across invoices, bank ledgers, reconciliation reports, and audit logs. Zero mutation rights. |

### 11.3 Complete Permissions Matrix (33 Granular Permissions)
```
Category        Permission Key             Description
------------------------------------------------------------------------------------------------
organization    organization.read          View organization profile and subscription details
organization    organization.update        Modify organization settings and name
company         company.create             Create and register new legal entity companies
company         company.read               View company details, settings, and entities
company         company.update             Update legal entity company profile and currency
company         company.delete             Delete or archive legal entity company
team            member.invite              Send invitations to prospective team members
team            member.read                View team members, invitations, and active seats
team            member.update              Update member roles and company assignments
team            member.remove              Remove or deactivate team members
role            role.create                Create custom roles with tailored permission subsets
role            role.read                  View system and custom roles with permissions
role            role.update                Update custom role permissions and metadata
role            role.delete                Delete custom roles
invoice         invoice.create             Upload, ingest, or create vendor invoices
invoice         invoice.read               View vendor invoices and document attachments
invoice         invoice.update             Edit invoice status, amount, vendor, and notes
invoice         invoice.delete             Delete invoice records
invoice         invoice.export             Export invoices to CSV, JSON, or external systems
bank_ledger     bank_ledger.create         Create individual bank ledger transaction entries
bank_ledger     bank_ledger.read           View bank ledger records and statements
bank_ledger     bank_ledger.update         Update bank ledger records and status
bank_ledger     bank_ledger.delete         Delete bank ledger entries
bank_ledger     bank_ledger.import         Batch upload and extract bank statement documents
reconciliation  reconciliation.run         Execute autonomous AI multi-agent reconciliation
reconciliation  reconciliation.read        View reconciliation matches, splits, and history
reconciliation  reconciliation.approve     Approve matched transactions and exception resolutions
reconciliation  reconciliation.reject      Reject proposed matches and flag duplicate payments
billing         billing.read               View plan limits, invoices, and payment history
billing         billing.update             Upgrade/downgrade subscription tiers and payment methods
audit_log       audit_log.read             Inspect immutable audit logs and compliance history
developer       api_key.manage             Issue, list, and revoke programmatic API keys
developer       webhook.manage             Configure and test external webhook endpoints
```

---

## 12. B2B SaaS Subscription Billing & Webhook Engine

### 12.1 Subscription Plans & Entitlements Specification
Audited directly from [`billing_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/billing_service.py#L51):

| Feature / Limit | 3-Day Free Trial | Starter Plan | Pro Plan (Popular) | Business Plan | Enterprise Plan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Monthly Price (USD)** | $0 | $15 / month | $49 / month | $300 / month | $199 / month |
| **Monthly Price (INR)** | ₹0 | ₹1,250 / month | ₹4,100 / month | ₹25,000 / month | ₹16,500 / month |
| **Invoice Monthly Limit** | 50 (Total) | 100 / month | 500 / month | 3,000 / month | 5,000 / month |
| **Duration / Billing Cycle**| 3 days | 30 days | 30 days | 30 days | 30 days |
| **Max Legal Companies** | 1 | 1 | 1 | **10 Companies** | 1 |
| **Max Team Seats** | 1 | 1 | 1 | **20 Seats** | 10 Seats |
| **AI Reconciliation** | Yes (50 free) | Yes | Yes | Yes (3,000/mo) | Yes (5,000/mo) |
| **AI Split Matching** | No | No | Yes | Yes | Yes |
| **Duplicate Review** | No | No | Yes | Yes | Yes |
| **File Merging** | No | No | Yes | Yes | Yes |
| **Automated Alerts** | No | Yes | Yes | Yes | Yes |
| **Vendor Email Notices** | No | Yes | Yes | Yes (10,000/mo)| Yes |
| **Find Invoice AI Queries**| 10 | 50 | 150 | 500 / month | 1,000 / month |
| **Multi-Company & RBAC** | No | No | No | Yes | Yes |
| **Developer API & Webhooks**| No | No | No | Yes | Yes |
| **Audit Log History** | 3 days | 30 days | 90 days | Unlimited (SOC2)| Unlimited (SOC2)|

### 12.2 Webhook Lifecycle & Security
SynaptiFi provides dual payment gateway webhook support:
- **Stripe Webhooks:** Handled in [`stripe_billing_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/stripe_billing_service.py). Verifies `stripe-signature` via `stripe.Webhook.construct_event`. Processes `checkout.session.completed`, `customer.subscription.updated`, and `customer.subscription.deleted`.
- **Razorpay Webhooks:** Handled in [`billing_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/billing_service.py). Computes HMAC-SHA256 over raw payload body using `RAZORPAY_WEBHOOK_SECRET`.
- **Idempotency Protection:** Event IDs are verified against `stripe_processed_events` table before execution. Duplicate event payloads are rejected with HTTP 200 OK.
- **Quota Resets:** Upon subscription renewal confirmation, `UsageTracker.invoices_processed_count` is atomically reset to 0, and the billing cycle timestamps are advanced by 30 days.

---

## 13. File Storage, Ingestion & Ingestion Security

### 13.1 File Ingestion Architecture
- **Temporary Upload Directory:** `./temp` relative to the workspace root.
- **Bulk Concatenation Directory:** `./data/merged_invoices`.
- **Naming Protocol:** `<uuid4>_<sanitized_filename>`.
- **Security Defenses:**
  - `os.path.basename` enforcement prevents directory traversal (`../`) attacks.
  - File extension whitelist: `.pdf`, `.csv`, `.xlsx`, `.png`, `.jpg`, `.jpeg`.
  - Rate limiting enforced via SlowAPI (`UPLOAD_RATE_LIMIT = "10/minute"`).

### 13.2 Hybrid OCR & Text Extraction Pipeline
```
                    Incoming Invoice / Statement Document
                                      │
                                      ▼
                        Is Document a Native PDF?
                                      ├──► [YES] ──► Extract via PyPDF2 / pdfplumber
                                      │                 │
                                      │                 ▼
                                      │        Text Length > 50 chars?
                                      │        ├──► [YES] ──► Parse Structured Fields
                                      │        │
                                      ▼        ▼ [NO]
                       Route to Vision OCR Engine
                       ├── Primary: Gemini Vision API (`models/gemini-1.5-flash`)
                       └── Fallback: Fireworks AI MiniMax Vision
                                      │
                                      ▼
                       Pydantic Validation (`schemas.py`)
                                      │
                                      ▼
                       Database Insertion (`Invoice` / `BankLedger`)
```

---

## 14. AI Multi-Agent System Architecture

SynaptiFi operates as an ensemble of six specialized, coordinated AI agents:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                SYNAPTIFI AI AGENT ENSEMBLE                             │
│                                                                                        │
│  ┌────────────────────────┐  ┌────────────────────────┐  ┌──────────────────────────┐  │
│  │   DOCUMENT VISION OCR  │  │ LANGGRAPH RECONCILER   │  │ REACT DUPLICATE CHECKER  │  │
│  │ Gemini Vision / MiniMax│  │ LangGraph StateGraph   │  │ Multi-Signal AI Audit    │  │
│  │ Zero-Template Ingestion│  │ 5-Layer Fee Protocol   │  │ Connected Component Dedup│  │
│  └────────────────────────┘  └────────────────────────┘  └──────────────────────────┘  │
│                                                                                        │
│  ┌────────────────────────┐  ┌────────────────────────┐  ┌──────────────────────────┐  │
│  │ CONVERSATIONAL SEARCH  │  │  PREDICTIVE TREASURY   │  │ SUPPORT HELPDESK AGENT   │  │
│  │ Eng / Hindi / Hinglish │  │ 13-Week Cash Forecast  │  │ Strict Domain Guardrails │  │
│  │ Direct vs Related Scope│  │ Scenario Driver Engine │  │ 24/48H SLA Ticket Triage │  │
│  └────────────────────────┘  └────────────────────────┘  └──────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

1. **Document Vision OCR Agent:** Ingests complex, unstructured invoices and bank statements without manual templates.
2. **LangGraph Autonomous Reconciliation Agent ([`agent.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/agent.py)): Iterates through pending transactions, executes candidate pairing, evaluates tolerances, and manages state transitions.
3. **ReAct Duplicate Transaction Checker ([`duplicate_checker.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/duplicate_checker.py)): Employs two-pass calibration, multi-signal scoring, and connected component grouping to catch subtle duplicates.
4. **Natural Language Financial Intelligence Agent ([`ai_search_agent.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/ai_search_agent.py)): Answers natural language inquiries while enforcing strict Direct vs Related data scope separation.
5. **Predictive Treasury Agent ([`cash_flow_service.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/cash_flow_service.py)): Generates 13-week rolling cash forecasts and executes 12 automated liquidity risk checks.
6. **Customer Support Helpdesk Agent ([`support_agent.py`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/support_agent.py)): Provides technical support with domain guardrails that refuse non-finance queries.

---

## 15. Database Schema & Entity-Relationship Reference

### 15.1 Complete Mermaid Entity-Relationship Diagram

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ COMPANIES : "has many"
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : "has many"
    ORGANIZATIONS ||--o{ ROLES : "owns custom"
    ORGANIZATIONS ||--o{ INVITATIONS : "issues"
    ORGANIZATIONS ||--o{ AUDIT_LOGS : "logs events"
    USERS ||--o{ ORGANIZATIONS : "owns as owner_user_id"
    USERS ||--o{ ORGANIZATION_MEMBERS : "belongs to"
    USERS ||--o{ COMPANY_MEMBERSHIPS : "member in"
    USERS ||--o{ INVOICES : "creates"
    USERS ||--o{ BANK_LEDGER : "imports"
    USERS ||--o{ USAGE_TRACKERS : "tracked by"
    USERS ||--o{ SUPPORT_TICKETS : "opens"
    USERS ||--o{ API_KEYS : "owns"

    COMPANIES ||--o{ COMPANY_MEMBERSHIPS : "has members"
    COMPANIES ||--o{ INVOICES : "scopes"
    COMPANIES ||--o{ BANK_LEDGER : "scopes"
    COMPANIES ||--o{ TRANSACTIONS : "scopes"
    COMPANIES ||--o{ REMINDERS : "scopes"
    COMPANIES ||--o{ VENDORS : "scopes"
    COMPANIES ||--o{ FRAUD_DETECTION_RECORDS : "scopes"
    COMPANIES ||--o{ WEBHOOK_ENDPOINTS : "configures"
    COMPANIES ||--o{ API_KEYS : "scopes"
    COMPANIES ||--o{ AUDIT_LOGS : "scopes"

    ROLES ||--o{ COMPANY_MEMBERSHIPS : "assigned to"
    ROLES ||--o{ INVITATIONS : "assigned to"
    ROLES ||--o{ ROLE_PERMISSIONS : "contains"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "granted via"

    INVOICES ||--o| INVOICE_TAXES : "has breakdown"
    INVOICES ||--o| BANK_LEDGER : "1-to-1 match (matched_ledger_id)"
    BANK_LEDGER ||--o| INVOICES : "1-to-1 match (matched_invoice_id)"

    ORGANIZATIONS {
        int id PK
        string name
        string slug
        int owner_user_id FK
        string current_plan_id
        int max_companies
        int max_seats
        datetime created_at
    }

    COMPANIES {
        int id PK
        int organization_id FK
        string name
        string legal_name
        string tax_id
        string currency
        string country
        boolean is_active
        boolean is_default
    }

    USERS {
        int id PK
        string email
        string hashed_password
        string full_name
        string role
        string current_plan_id
        string subscription_status
        string stripe_customer_id
        string razorpay_customer_id
    }

    INVOICES {
        int id PK
        string invoice_number
        string vendor_name
        float amount
        date due_date
        string status
        boolean tax_applied
        int matched_ledger_id FK
        string matched_ledger_ids
        string reasoning
        string resolution_notes
        int user_id FK
        int company_id FK
    }

    INVOICE_TAXES {
        int id PK
        int invoice_id FK
        float subtotal
        float tax_amount
        float total
        string tax_type
        float tax_rate
    }

    BANK_LEDGER {
        int id PK
        string reference_id
        date transaction_date
        float received_amount
        string description
        boolean is_matched
        int matched_invoice_id FK
        int user_id FK
        int company_id FK
    }

    AUDIT_LOGS {
        int id PK
        int organization_id FK
        int company_id FK
        int user_id FK
        string action
        string resource_type
        string resource_id
        string details
        string ip_address
        datetime created_at
    }
```

---

## 16. Production Deployment, Extensibility & Operational Runbooks

### 16.1 System Requirements & Deployment Architecture
- **Operating System:** Linux (Ubuntu 22.04 LTS / Debian 12 recommended).
- **Python Runtime:** Python 3.11+ virtual environment (`venv`).
- **Node.js Runtime:** Node.js 18.x or 20.x LTS.
- **Relational Database:** PostgreSQL 15+ (Production) or SQLite 3.35+ (Development).
- **Process Supervision:** Systemd, Supervisord, or Docker Compose.
- **Reverse Proxy:** Nginx with SSL/TLS termination and HTTP/2.

### 16.2 Environment Configuration Reference
Key environment variables configured in [`.env`](file:///home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/.env):
```bash
# Application Server
PORT=8000
ENVIRONMENT=production
SECRET_KEY=synaptifi_jwt_production_secret_key_change_in_prod

# Database Connection (Async SQLAlchemy)
DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/synaptifi

# AI & LLM Inference Providers
GEMINI_API_KEY=AIzaSy...
FIREWORKS_API_KEY=fw_...
FIREWORKS_MODEL=accounts/fireworks/models/minimax-m3

# Payment Gateways (Stripe & Razorpay)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...

# Email Automation (Gmail SMTP)
GMAIL_USER=finance@yourdomain.com
GMAIL_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx
```

### 16.3 Production Service Management Runbook
```bash
# 1. Activate Python 3.11 virtual environment
source /home/ubuntu/.ao/data/worktrees/autonomous-office-of-the-cfo/autonomous-office-of-the-cfo-4/venv/bin/activate

# 2. Execute database table initialization and RBAC seeding
python3 -c "import asyncio; from database import init_db; asyncio.run(init_db())"

# 3. Launch FastAPI backend via Uvicorn
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4

# 4. Compile React Frontend
cd frontend
npm run build
```

---

## 17. Known Limitations & Implementation Status Roadmap

In accordance with strict technical documentation integrity, the following items document the current implementation boundaries and roadmap status:

| Module / Capability | Implementation Status | Ground-Truth Architectural Notes |
| :--- | :--- | :--- |
| **Direct 1:1 Reconciliation** | `Production Ready` | Fully implemented via LangGraph agent and direct matching controller. |
| **5-Layer Fee Protocol** | `Production Ready` | Active in `shortfall_evaluator.py`; validates percentage, absolute cap, and gateway patterns. |
| **Multi-Transaction Splits** | `Production Ready` | Combinatorial subset-sum solver active in `multi_reconciler.py` ($k \in [2, 5]$). |
| **Partial Payment Tracking** | `Production Ready` | Active in `partial_reconciler.py`; maintains active exception balance and reminders. |
| **Dual Tax Breakdown** | `Production Ready` | `invoice.tax_applied` and `InvoiceTax` maintain gross invariant and net reconciliation amount. |
| **Anti-Duplicate Auditor** | `Production Ready` | Forensic conflict scanner and 1-click auto-resolver active in `reconciliation_auditor.py`. |
| **Multi-Company Tenancy** | `Production Ready` | Dynamic `X-Company-ID` resolution with IDOR/BOLA cross-tenant validation. |
| **Global Multi-Currency FX** | `Implementation Status: Partial / Roadmap` | Companies support individual base currencies (USD, EUR, GBP, INR). Automated real-time cross-currency FX conversion during matching is planned for v2.2. |
| **Direct Bank Open Banking Sync**| `Implementation Status: Roadmap (TODO)` | Currently ingests bank statements via CSV, Excel, PDF, and image uploads. Direct Plaid / Yapily / Salt Edge API webhooks are scheduled for v2.3. |
| **Automated Tax Authority Filing**| `Out of Scope` | Explicitly marked: SynaptiFi is an operational matching system, not a statutory tax filing portal. |

---

*© 2026 SynaptiFi Technologies Inc. All rights reserved. Autonomous Finance Operations.*
