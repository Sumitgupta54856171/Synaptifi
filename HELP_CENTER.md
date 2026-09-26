# 📘 SynaptiFi Customer Help Center & User Guide
### The Complete Plain-Language Guide to Autonomous Invoice Processing, Bank Reconciliation, and Financial Operations

Welcome to the **SynaptiFi Help Center**. This guide is written specifically for finance teams, business owners, accountants, controllers, and operations specialists who use the SynaptiFi platform.

No technical knowledge or coding is required. This guide explains how every feature works from your perspective in the web browser, what buttons to click, what each status means, and what to do when something requires your attention.

---

## Table of Contents
1. [Getting Started with SynaptiFi](#1-getting-started-with-synaptifi)
   - [What is SynaptiFi?](#what-is-synaptifi)
   - [First-Time Account Setup (Step-by-Step)](#first-time-account-setup-step-by-step)
   - [Understanding Your Dashboard](#understanding-your-dashboard)
   - [How to Navigate SynaptiFi](#how-to-navigate-synaptifi)
2. [Managing Invoices](#2-managing-invoices)
   - [What is an Invoice in SynaptiFi?](#what-is-an-invoice-in-synaptifi)
   - [How to Upload an Invoice (Single & Bulk)](#how-to-upload-an-invoice-single--bulk)
   - [Invoice Types: General vs Payment Terms](#invoice-types-general-vs-payment-terms)
   - [Understanding Invoice Details](#understanding-invoice-details)
   - [Invoice Statuses: What They Mean and What to Do](#invoice-statuses-what-they-mean-and-what-to-do)
3. [Tax Handling & Net Subtotal Matching](#3-tax-handling--net-subtotal-matching)
   - [What Does the Tax Feature Do?](#what-does-the-tax-feature-do)
   - [How SynaptiFi Detects Tax](#how-synaptifi-detects-tax)
   - [Viewing and Editing Tax Information](#viewing-and-editing-tax-information)
   - [Tax and Reconciliation: How Subtotal Matching Works](#tax-and-reconciliation-how-subtotal-matching-works)
4. [Bank Transactions & Bank Ledger](#4-bank-transactions--bank-ledger)
   - [What are Bank Transactions?](#what-are-bank-transactions)
   - [How to Import Bank Statements](#how-to-import-bank-statements)
   - [Understanding Bank Transaction Details](#understanding-bank-transaction-details)
   - [Bank Transaction Statuses](#bank-transaction-statuses)
5. [AI Reconciliation Engine](#5-ai-reconciliation-engine)
   - [What is AI Reconciliation?](#what-is-ai-reconciliation)
   - [How the AI Matching Workflow Works](#how-the-ai-matching-workflow-works)
   - [Step-by-Step: How to Run AI Reconciliation](#step-by-step-how-to-run-ai-reconciliation)
   - [Batch Reconciliation vs Monthly Plan Allowance](#batch-reconciliation-vs-monthly-plan-allowance)
   - [Exact 1:1 Matching Example](#exact-11-matching-example)
   - [Payment Gateway & Wire Fee Tolerance (5-Layer Protocol)](#payment-gateway--wire-fee-tolerance-5-layer-protocol)
   - [Split Payment Matching Example](#split-payment-matching-example)
   - [Partial Payment Example](#partial-payment-example)
   - [Overpayment Example](#overpayment-example)
6. [Exception Review & Dispute Resolution](#6-exception-review--dispute-resolution)
   - [What is an Exception?](#what-is-an-exception)
   - [How to Review an Exception](#how-to-review-an-exception)
   - [Action 1: Approve & Mark Paid](#action-1-approve--mark-paid)
   - [Action 2: Accept Partial Match](#action-2-accept-partial-match)
   - [Action 3: Reject / Dispute](#action-3-reject--dispute)
   - [Why Rejecting a Partial Match Does NOT Cancel the Invoice](#why-rejecting-a-partial-match-does-not-cancel-the-invoice)
   - [Drafting Plain-Text Vendor Inquiry Emails](#drafting-plain-text-vendor-inquiry-emails)
7. [Duplicate Detection & Conflict Resolution](#7-duplicate-detection--conflict-resolution)
   - [What is Duplicate Detection?](#what-is-duplicate-detection)
   - [How SynaptiFi Identifies Duplicates](#how-synaptifi-identifies-duplicates)
   - [How to Review and Resolve Duplicates](#how-to-review-and-resolve-duplicates)
8. [Search & Natural Language AI Search](#8-search--natural-language-ai-search)
   - [How to Search Your Financial Records](#how-to-search-your-financial-records)
   - [Example Questions You Can Ask](#example-questions-you-can-ask)
   - [Direct Records vs Related Records (Why This Matters)](#direct-records-vs-related-records-why-this-matters)
9. [Find Invoice AI](#9-find-invoice-ai)
   - [What it Does and When to Use It](#what-it-does-and-when-to-use-it)
   - [Plan Search Allowances](#plan-search-allowances)
10. [AI CFO & Predictive Treasury](#10-ai-cfo--predictive-treasury)
    - [What is the AI CFO?](#what-is-the-ai-cfo)
    - [What Questions Can You Ask?](#what-questions-can-you-ask)
    - [Important Advisory on Financial Decisions](#important-advisory-on-financial-decisions)
11. [Alerts & Payment Reminders](#11-alerts--payment-reminders)
    - [What are Alerts?](#what-are-alerts)
    - [What are Reminders?](#what-are-reminders)
    - [How to Set and Manage Reminders](#how-to-set-and-manage-reminders)
12. [Email Automation](#12-email-automation)
    - [What Emails Can SynaptiFi Send?](#what-emails-can-synaptifi-send)
    - [Plain-Text Delivery Format](#plain-text-delivery-format)
    - [Email Quotas and Limits](#email-quotas-and-limits)
13. [Finance Calendar & Treasury Schedule](#13-finance-calendar--treasury-schedule)
    - [How the Due Date Calendar Works](#how-the-due-date-calendar-works)
    - [13-Week Treasury Schedule](#13-week-treasury-schedule)
14. [Team Members, Roles & Permissions](#14-team-members-roles--permissions)
    - [How to Invite a Colleague](#how-to-invite-a-colleague)
    - [Available Roles and What Each Role Can Do](#available-roles-and-what-each-role-can-do)
    - [How to Change or Remove Access](#how-to-change-or-remove-access)
15. [Managing Multiple Companies (Legal Entities)](#15-managing-multiple-companies-legal-entities)
    - [What is a Company in SynaptiFi?](#what-is-a-company-in-synaptifi)
    - [How to Add and Switch Between Companies](#how-to-add-and-switch-between-companies)
    - [How Data Separation Works](#how-data-separation-works)
16. [Subscription Plans & Billing](#16-subscription-plans--billing)
    - [Available Plans Overview](#available-plans-overview)
    - [Features & Limits Comparison Table](#features--limits-comparison-table)
    - [Monthly Plan Allowance vs Batch Size](#monthly-plan-allowance-vs-batch-size)
    - [How to Upgrade, Downgrade, or Cancel](#how-to-upgrade-downgrade-or-cancel)
17. [Visual Step-by-Step Workflows](#17-visual-step-by-step-workflows)
    - [Workflow 1: Processing a New Invoice](#workflow-1-processing-a-new-invoice)
    - [Workflow 2: Reconciling an Invoice with a Bank Deposit](#workflow-2-reconciling-an-invoice-with-a-bank-deposit)
    - [Workflow 3: Handling a Partial Payment](#workflow-3-handling-a-partial-payment)
    - [Workflow 4: Approving a Split Payment](#workflow-4-approving-a-split-payment)
    - [Workflow 5: Resolving an Exception](#workflow-5-resolving-an-exception)
18. ["What Should I Do?" Troubleshooting Guides](#18-what-should-i-do-troubleshooting-guides)
19. [Glossary of Financial Terms](#19-glossary-of-financial-terms)

---

## 1. Getting Started with SynaptiFi

### What is SynaptiFi?
**SynaptiFi** is your autonomous finance operations assistant. It connects your incoming vendor bills (invoices) with the actual money coming into or leaving your bank account (bank transactions) and automatically matches them up.

In traditional finance teams, someone has to open a spreadsheet, look at hundreds of bank deposits, find the matching bill from a vendor, check if wire transfer fees were deducted, and mark it as paid. This process often takes 2 to 3 weeks every single month.

SynaptiFi automates this entire loop:

$$\text{Invoices} \longrightarrow \text{Bank Transactions} \longrightarrow \text{AI Matching} \longrightarrow \text{Discrepancy Review} \longrightarrow \text{Reconciled & Paid}$$

1. **You upload your invoices** (PDFs, images, or spreadsheets). SynaptiFi automatically reads the vendor name, invoice number, due date, subtotal, and tax amount.
2. **You import your bank statement** (CSV, spreadsheet, or PDF). SynaptiFi lists every transaction.
3. **SynaptiFi matches them up.** If the bank deposit matches the invoice, it marks it as **Paid**.
4. **If there's a difference** (for example, the customer paid partially, or your bank deducted a $15 wire fee, or multiple payments came in for one bill), SynaptiFi places the invoice into **Exception Review** and shows you exactly what happened so you can approve it with one click.

---

### First-Time Account Setup (Step-by-Step)
When you first log in to SynaptiFi, follow these 8 simple steps to get fully up and running:

1. **Check Your Organization:** Your organization is created automatically when you sign up. You can view your plan details anytime by clicking **Subscription & Plans** in the sidebar.
2. **Review Your Default Company:** Click **Legal Entities** (`/settings/companies`) to verify your company name, official currency (USD, EUR, GBP, or INR), and tax ID.
3. **Upload Your First Invoice:** Click **Invoices** in the sidebar, click **Upload Invoice**, and drag in a vendor bill. Wait 3 to 5 seconds for SynaptiFi to read the details.
4. **Import Your Bank Transactions:** Click **Bank Ledger** in the sidebar, click **Upload Bank Statement**, and drop in your bank statement CSV or PDF.
5. **Run AI Reconciliation:** Click **AI Reconciliation** in the sidebar, then click the purple **Run AI Reconcile** button.
6. **Watch the Matches Happen:** Invoices that match your bank deposits will automatically turn green and be marked as **Paid**.
7. **Check the Exception Escrow:** Scroll down on the Reconciliation page to the **Exception Invoices** table. If any invoices have fee differences or partial payments, click **Review** to see SynaptiFi's explanation.
8. **Approve or Adjust:** Click **Approve & Mark Paid** if the fee is acceptable, or click **Accept Partial Match** to record an installment.

---

### Understanding Your Dashboard
When you open SynaptiFi (`/`), the main Dashboard gives you an executive birds-eye view of your company's financial health:

- **Total Invoiced Volume:** The total dollar amount of all bills currently tracked in your account.
- **Reconciled / Paid Amount:** How much money has been successfully verified and matched against bank deposits, along with your overall **Reconciliation Rate %**.
- **Pending Reconciliation:** Invoices that are currently waiting for matching bank deposits to arrive.
- **Exceptions / Discrepancies:** Invoices that need your human eye because the amount was slightly different, a wire fee was charged, or multiple deposits were received.
- **Invoice Volume & Match Trends:** A visual chart showing how your payments and invoice volume are progressing over the month.
- **Invoice Status Breakdown Donut:** A quick pie chart showing the exact percentage of your invoices that are Paid, Pending, in Exception Review, or Rejected.
- **Critical Exceptions Requiring Attention:** A quick-action list showing the highest-priority invoices waiting for your approval. You can click **Review** right from here!

---

### How to Navigate SynaptiFi
The left sidebar is organized into 5 intuitive sections:

- **CORE FINANCE:**
  - `Dashboard`: Your high-level overview.
  - `Cash Flow`: 13-week cash projections and bank balance tracking.
  - `Invoices`: Where you upload, view, and manage all vendor bills.
  - `Bank Ledger`: Your bank deposits and statement transactions.
  - `Tax System`: Where you view tax breakdowns, GST/VAT rates, and pre-tax subtotals.
- **AI RECONCILIATION:**
  - `AI Reconciliation`: Run autonomous matching and resolve exceptions.
  - `Split Matching`: Review invoices paid across multiple bank deposits.
  - `Partial Matching`: Track installment payments and remaining unpaid balances.
  - `Search`: Ask natural-language questions about any invoice or payment.
  - `Duplicate Review`: Catch and resolve accidental double-invoices.
  - `Fraud Detection`: Block unauthorized bank account changes or spoofed vendor bills.
- **ALERTS & REMINDERS:**
  - `Alert Center`: Critical alerts and 48-hour exception countdown timers.
  - `Reminders`: Vendor payment due dates and overdue reminder emails.
- **TOOLS & AUDIT:**
  - `Merge Files`: Combine multiple PDF invoices into a single document.
  - `Audit History`: A tamper-proof history of every action taken in your account.
  - `Subscription & Plans`: Upgrade, change tiers, or view your usage meter.
  - `Documentation`: This interactive Help Center!
  - `Support & Helpdesk`: Chat with our AI support specialist or open a ticket.
- **ORGANIZATION & RBAC:**
  - `Legal Entities`: Manage multiple companies or subsidiaries.
  - `Team & Seats`: Invite team members and manage their roles.
  - `Roles & Permissions`: View what each team role is allowed to do.

---

## 2. Managing Invoices

### What is an Invoice in SynaptiFi?
In SynaptiFi, an **Invoice** represents a bill or payment request from a vendor or supplier. It records who you owe money to, how much is owed, the issue date, the due date, and whether taxes apply.

---

### How to Upload an Invoice (Single & Bulk)
You can upload single invoices or large packets containing dozens of invoices at once.

#### Single Invoice Upload:
1. Click **Invoices** (`/invoices`) in the sidebar.
2. Click the blue **Upload Invoice** button in the top right.
3. In the upload popup, drag and drop your file or click **Browse Files**.
   - *Supported file types:* PDF, PNG, JPG, JPEG, or CSV.
4. SynaptiFi automatically scans the file using artificial intelligence. You will see a brief progress spinner.
5. SynaptiFi extracts:
   - Vendor Name (e.g., "Google Cloud")
   - Invoice Number (e.g., "INV-2026-901")
   - Total Amount (e.g., "$1,250.00")
   - Issue Date and Due Date
   - Tax breakdown (if taxes like GST, VAT, or Sales Tax are listed)
6. Click **Save Invoice**. The invoice is now in your register with the status **Pending**.

#### Bulk Invoice Upload:
If you have a multi-page PDF containing 10 or 20 separate bills:
1. Click **Bulk Upload** next to the Upload Invoice button.
2. Select your multi-page PDF document.
3. SynaptiFi analyzes every page concurrently, identifies where each invoice begins and ends, and extracts all of them into your register simultaneously.

#### What if extraction misses something?
If an invoice was handwritten, blurry, or had unusual formatting, you can always click the **Edit** pencil icon next to the invoice in your table to adjust the vendor name, due date, or amount manually.

---

### Invoice Types: General vs Payment Terms
SynaptiFi recognizes two primary kinds of invoices:

1. **General Invoice (Spot / Immediate):**
   - A standard bill without special credit agreements.
   - Typically expected to be reconciled as soon as the matching bank deposit or payment appears.
2. **Payment Term Invoice (Scheduled Credit):**
   - A bill issued under structured business credit terms, such as **Net 15**, **Net 30**, **Net 60**, or **Net 90** days.
   - You can click **Edit Terms** on any invoice to apply these terms.
   - When terms are applied, SynaptiFi automatically calculates the exact due date ($\text{invoice date} + \text{terms days}$) and schedules an automated reconciliation check right before the payment is due.

Both types of invoices use the exact same tax handling and reconciliation rules.

---

### Understanding Invoice Details
When viewing an invoice in the table, you will see the following columns:

| Column | What It Means | Why It Matters |
| :--- | :--- | :--- |
| **Invoice #** | The vendor's bill reference (e.g., `INV-8891`). | Used to match memos on bank wires. |
| **Vendor** | The company that sent the invoice. | Ensures payments are only matched to the right company. |
| **Amount** | The active amount needed to settle the bill. | When tax applies, this shows the pre-tax subtotal. |
| **Due Date** | The date the payment must be completed. | Triggers alerts and calendar reminders when approaching. |
| **Type** | Either "General Invoice" or "Payment Terms (Net Xd)". | Helps you distinguish immediate bills from scheduled credit. |
| **Status** | Current reconciliation state (`Pending`, `Paid`, `Exception`, `Rejected`). | Tells you whether action is required. |
| **Actions** | Action buttons (`Review`, `Edit Terms`, `Apply Tax`, `Delete`). | Quick tools to manage the invoice. |

---

### Invoice Statuses: What They Mean and What to Do
Every invoice has a clear status badge:

- 🟡 **Pending:**
  - *What it means:* The invoice has been uploaded and verified, but no matching bank transaction has been paired with it yet.
  - *What you should do:* Nothing! Once your bank statement is imported, click **Run AI Reconcile** to match it.
- 🟢 **Paid:**
  - *What it means:* The invoice has been completely matched to a bank deposit. The full balance is settled.
  - *What you should do:* No action needed. The invoice is reconciled and locked.
- 🔴 **Exception Review:**
  - *What it means:* SynaptiFi found a possible match, but there is a discrepancy. Examples include a bank fee deduction, a partial payment, or multiple payments.
  - *What you should do:* Click the **Review** button to open the Exception Review window and choose whether to approve it.
- ⚪ **Rejected:**
  - *What it means:* The invoice was marked as a duplicate, fraudulent, or voided by an operator.
  - *What you should do:* Rejected invoices do not count toward your payable liabilities and are kept only for audit history.

---

## 3. Tax Handling & Net Subtotal Matching

### What Does the Tax Feature Do?
In business accounting, many invoices include sales taxes, Value Added Tax (VAT), or Goods and Services Tax (GST).

However, bank payments often arrive **net of withholding taxes**, or businesses pay the net vendor subtotal while remitting the tax portion directly to local tax authorities.

SynaptiFi's Tax feature automatically separates the **pre-tax subtotal** from the **tax amount** so your bank reconciliation matches smoothly without causing false discrepancy errors.

---

### How SynaptiFi Detects Tax
When you upload an invoice:
1. SynaptiFi's AI looks for tax identifiers such as "Tax", "GST", "VAT", "Sales Tax", "CGST/SGST", or "HST".
2. If tax lines are found:
   - SynaptiFi sets **Tax Applied = Yes**.
   - It records the **Subtotal** (the amount before tax).
   - It records the **Tax Amount** and the **Tax Rate %**.
   - It preserves the **Gross Total** (Subtotal + Tax).
3. If no tax lines exist on the document, SynaptiFi sets **Tax Applied = No**, and the amount is simply the document total.

---

### Viewing and Editing Tax Information
You can view your complete tax register anytime:
1. Click **Tax System** (`/tax-system`) in the sidebar.
2. In the top cards, you will see your total tax volume, total pre-tax subtotal, and average tax rate.
3. In the table, filter by **Tax Applied Only** to see every tax bill.
4. You can also manually add or remove tax from any invoice by clicking **Apply Tax** or **Remove Tax** right in the Invoices table.

---

### Tax and Reconciliation: How Subtotal Matching Works
This is one of the most useful features in SynaptiFi:

> [!IMPORTANT]
> **If an invoice has tax applied, SynaptiFi matches your bank deposit against the pre-tax Subtotal.**  
> The gross total (inclusive of tax) is never lost—it remains safely recorded in your tax history.

#### Realistic Example:
- You receive an invoice from "Acme Cloud Services":
  - **Subtotal:** $1,000.00
  - **Tax (18% GST):** $180.00
  - **Total:** $1,180.00
- Your bank account shows a payment of **$1,000.00** to Acme Cloud.
- **What SynaptiFi does:** Because Tax is applied, SynaptiFi knows the settlement target is the **$1,000.00 subtotal**. It matches the $1,000.00 bank payment perfectly, marks the invoice as **Paid**, and records that the $180.00 tax was accounted for separately.
- You do **not** get a false "$180 underpayment" error!

*Disclaimer: SynaptiFi is a financial matching and reconciliation tool. It does not provide legal tax advice or submit statutory tax returns to governments.*

---

## 4. Bank Transactions & Bank Ledger

### What are Bank Transactions?
Bank transactions are the actual records of money entering or leaving your real bank accounts. In SynaptiFi, your bank transactions live in the **Bank Ledger** (`/ledger`).

---

### How to Import Bank Statements
You can import bank statements in seconds:
1. Click **Bank Ledger** (`/ledger`) in the sidebar.
2. Click the blue **Upload Bank Statement** button.
3. Select your statement file:
   - *Supported formats:* CSV, Excel (.xlsx), PDF, or statement screenshots.
4. If uploading a CSV, SynaptiFi automatically recognizes standard columns (Date, Description, Amount, Reference).
5. Click **Import Ledger Entries**.
6. All transactions appear in your ledger with an **Available (Unmatched)** status, ready for reconciliation.

---

### Understanding Bank Transaction Details
In the Bank Ledger table, you will see:
- **Date:** When the transaction cleared your bank.
- **Reference / UTR:** The unique bank wire or transfer reference (e.g., `TXN-89012` or `REF-9921`).
- **Description / Memo:** The bank wire narrative (e.g., `WIRE IN: ACME CORP INV-1092`).
- **Received Amount:** The exact dollar amount received or disbursed.
- **Status:** Whether this deposit is currently unallocated or linked to a settled invoice.
- **Matched Invoice:** If reconciled, shows a direct link to the corresponding invoice.

---

### Bank Transaction Statuses
- 🟡 **Available (Unmatched):** The deposit is sitting in your ledger and has not yet been matched to any invoice.
- 🟢 **Reconciled (Matched):** The deposit has been paired with an invoice. It is locked so it cannot accidentally be used again.

---

## 5. AI Reconciliation Engine

### What is AI Reconciliation?
AI Reconciliation is SynaptiFi's core intelligence engine. Instead of a person spending days cross-referencing bank memos against open bills, the AI scans both sides, compares vendor names, reference numbers, dates, and amounts, and reconciles them automatically.

---

### How the AI Matching Workflow Works
```
Open Invoices + Unmatched Bank Deposits
                  │
                  ▼
         Click "Run AI Reconcile"
                  │
                  ▼
         AI Evaluates Records:
         - Looks for exact reference numbers (e.g., "INV-1092")
         - Compares vendor names and abbreviations
         - Compares amounts and checks pre-tax subtotals
         - Applies 5-layer bank fee tolerance
                  │
         ┌────────┴────────┐
         ▼                 ▼
   [Exact Match]     [Discrepancy / Fee Exceeded]
         │                 │
         ▼                 ▼
   Marked PAID      Routed to Exception Review
```

---

### Step-by-Step: How to Run AI Reconciliation
1. Navigate to **AI Reconciliation** (`/reconciliation`) in the sidebar.
2. Click the purple **Run AI Reconcile** button at the top.
3. (Optional) If you have special fee instructions (e.g., *"Allow wire fees up to $30 for international vendors"*), you can enter them in the prompt box.
4. Click **Start Reconciliation**.
5. The live progress indicator will show invoices being processed.
6. When complete, a summary banner shows:
   - Number of invoices processed
   - Number of invoices successfully marked **Paid**
   - Number of invoices routed to **Exception Review**

---

### Batch Reconciliation vs Monthly Plan Allowance
It is very important to understand the difference between a **batch** and your **monthly allowance**:

- **Monthly Plan Allowance:** The total number of invoices your subscription plan allows you to reconcile during a 30-day billing cycle (for example, Pro Plan = 500 invoices/month; Business Plan = 3,000 invoices/month).
- **Batch Size:** The safety limit for a single click of the "Run AI Reconcile" button (default is 100 invoices per run).

#### Example:
If you have **1,000 pending invoices** in your account:
- Clicking **Run AI Reconcile** will process the first **100 invoices**.
- The remaining **900 invoices stay pending**.
- You simply click the button again when you want to run the next batch!
- Running a batch of 100 invoices only uses 100 credits from your monthly plan allowance.

---

### Exact 1:1 Matching Example
- **Invoice:** Acme Corp, Invoice #1042, Amount: **$500.00**
- **Bank Deposit:** Memo: `ACME WIRE INV-1042`, Amount: **$500.00**
- **Result:** Exact match! SynaptiFi automatically marks the invoice as **Paid** and marks the bank deposit as **Matched**. No human action required.

---

### Payment Gateway & Wire Fee Tolerance (5-Layer Protocol)
When money is wired internationally or paid through Stripe/PayPal, banks and payment processors deduct fees:
- **Invoice:** $6,550.00
- **Bank Deposit:** $6,400.00 ($150 difference)

SynaptiFi uses an intelligent **5-Layer Fee Protocol**:
1. **Percentage Check:** Is the fee 5% or less of the invoice?
2. **Dollar Ceiling Check:** Is the fee $100 or less?
3. **Gateway Verification:** Does the bank memo mention a known processor like Stripe, Wire, or PayPal?
4. **Auto-Absorption:** If the fee is within tolerance (e.g. $15 wire fee on $2,000), SynaptiFi absorbs the fee, marks the invoice as **Paid**, and notes the bank fee.
5. **Human Escrow:** If the fee exceeds $100 or 5%, SynaptiFi halts and routes the invoice to **Exception Review** so you can confirm it.

---

### Split Payment Matching Example
Sometimes an invoice is paid in multiple tranches (e.g. 50% deposit and 50% upon delivery):
- **Invoice:** $200.00 from "Delta Logistics"
- **Bank Transaction 1:** $80.00 (`DELTA PART 1`)
- **Bank Transaction 2:** $120.00 (`DELTA PART 2`)
- **What SynaptiFi does:** SynaptiFi notices that $80 + $120 = $200, and that both deposits belong to Delta Logistics.
- It stages this match in the **Split Matching** page (`/split-reconciliation`).
- You review the two transactions and click **Approve & Apply Split Match**. Both deposits are locked, and the invoice is marked **Paid**.

---

### Partial Payment Example
When a customer pays an installment, but money is still owed:
- **Invoice:** $1,000.00
- **Bank Deposit:** $600.00
- **What SynaptiFi does:** It routes the invoice to Exception Review.
- You click **Accept Partial Match**.
- SynaptiFi credits the $600.00, updates the **Outstanding Balance to $400.00**, and automatically creates a payment reminder for the remaining $400.00!
- The invoice stays active under review until the final $400.00 arrives.

---

### Overpayment Example
If a customer accidentally pays more than what was billed:
- **Invoice:** $1,000.00
- **Bank Deposit:** $1,050.00 ($50 overpayment)
- **What SynaptiFi does:** SynaptiFi flags this as an overpayment exception. It prevents the extra $50 from being absorbed so you can issue a credit note or refund to the vendor.

---

## 6. Exception Review & Dispute Resolution

### What is an Exception?
An **Exception** means SynaptiFi found a possible match or an issue that requires your human confirmation. SynaptiFi never guesses on ambiguous financial records.

Common reasons an invoice goes to Exception Review:
- A bank wire fee was higher than $100.
- A partial payment was received, leaving an unpaid balance.
- Multiple transactions might match this invoice, and you need to pick the right one.
- The vendor's bank memo mentioned an unfamiliar invoice number.
- An overpayment was detected.

---

### How to Review an Exception
1. Open **AI Reconciliation** (`/reconciliation`) and scroll to the **Exception Invoices (Human-in-the-Loop)** table.
2. Look at the **Discrepancy Reason / AI Notes** column. SynaptiFi will tell you in plain English why the invoice is there (e.g., *"Shortfall of $150 exceeds $100 ceiling"* or *"Partial deposit of $600 received"*).
3. Click the blue **Review** button on the right.
4. A review window opens showing the invoice details alongside the candidate bank transactions.

---

### Action 1: Approve & Mark Paid
- **When to use it:** When the difference is an authorized deduction (such as an early payment discount, an agreed wire fee, or an authorized adjustment).
- **What happens:**
  1. The invoice status immediately becomes **Paid**.
  2. The selected bank transaction is locked to this invoice.
  3. Your notes are saved in the permanent audit history.

---

### Action 2: Accept Partial Match
- **When to use it:** When the payment was a legitimate partial deposit or installment.
- **What happens:**
  1. The money received is credited to the invoice.
  2. The invoice **remains in Exception status** (it is NOT marked paid).
  3. The remaining unpaid balance is updated.
  4. SynaptiFi automatically creates a **Payment Reminder** with the due date.

---

### Action 3: Reject / Dispute
- **When to use it:** When the invoice is wrong, fraudulent, or the bank transaction does not belong to it.
- **What happens:**
  1. The invoice is marked as **Rejected**.
  2. Any bank transactions previously associated with it are freed up so they can be matched to other invoices.

---

### Why Rejecting a Partial Match Does NOT Cancel the Invoice
> [!NOTE]
> **If you reject a suggested partial match, your invoice is NOT canceled or deleted.**  
> It simply tells SynaptiFi: *"This particular bank deposit was not meant for this invoice."*  
> The invoice stays safely in your exception list so you can match it to the correct deposit later, and the bank transaction returns to the ledger.

---

### Drafting Plain-Text Vendor Inquiry Emails
When there is a discrepancy, you don't have to waste time writing an email from scratch:
1. In the Exception Review window, click **Generate Vendor Email**.
2. SynaptiFi drafts a professional, polite, plain-text email quoting the invoice number, due date, amount billed, amount received, and the exact difference.
3. The email is formatted in clean plain text so it renders perfectly in Outlook, Apple Mail, and mobile phones without broken asterisks or weird code.
4. You can edit the text and click **Send Email** to dispatch it directly to the vendor!

---

## 7. Duplicate Detection & Conflict Resolution

### What is Duplicate Detection?
Duplicate detection protects your company from paying the same bill twice or assigning a single bank deposit to multiple invoices.

---

### How SynaptiFi Identifies Duplicates
SynaptiFi continuously scans your records for:
- Two invoices from the same vendor with the identical invoice number.
- Invoices with identical dollar amounts issued within a few days of each other.
- Bank transactions that were accidentally linked to more than one invoice.

---

### How to Review and Resolve Duplicates
1. Click **Duplicate Review** (`/duplicates`) in the sidebar.
2. Review the duplicate clusters. SynaptiFi shows both records side by side with a **Confidence Score** (e.g., 95% Duplicate).
3. If you find duplicate bank allocations, click **Auto-Resolve Duplicate Matches**.
4. SynaptiFi automatically keeps the verified original match and frees up the duplicate record for human review.

---

## 8. Search & Natural Language AI Search

### How to Search Your Financial Records
SynaptiFi features an AI Search bar where you can type questions just like you would ask a human accountant. It supports **English, Hindi, and Hinglish**.

1. Click **Search** (`/search`) or **Find Invoice** in the sidebar.
2. Type your question in the search box and press Enter.

---

### Example Questions You Can Ask
- *"Has invoice #1042 been paid yet?"*
- *"Show me all unpaid invoices for Cloudflare."*
- *"What is our total outstanding balance this month?"*
- *"Are there any fire invoices or discrepancies right now?"*
- *"Kya sabhi invoices approve ho gayi hai?"*
- *"Datadog ka payment kitna bacha hai?"*

---

### Direct Records vs Related Records (Why This Matters)
When you ask about a specific invoice or transaction, SynaptiFi strictly separates your answer into two sections:

1. **Direct Record (Primary Answer):**
   - The exact invoice or transaction you asked about.
   - The status, total amount, and payment verification are based **only** on this specific record.
2. **Related Records (Context Only):**
   - Other past invoices or deposits from the same vendor shown below for your reference.
   - **Related records will NEVER change your primary totals, invoice count, or payment status.**

This ensures you always get mathematically accurate, trustworthy answers.

---

## 9. Find Invoice AI

### What it Does and When to Use It
**Find Invoice AI** is your fast lookup tool when you only have a partial piece of information—such as a vendor name, an approximate amount, or a date range.

- Use it when a vendor calls asking: *"Where is payment for our August bill around $4,500?"*
- SynaptiFi instantly pulls up the matching bill, tells you whether the bank deposit cleared, and gives you the exact date.

### Plan Search Allowances
- **Free Trial:** 10 searches
- **Starter:** 50 searches / month
- **Pro:** 150 searches / month
- **Business:** 500 searches / month
- **Enterprise:** 1,000 searches / month

---

## 10. AI CFO & Predictive Treasury

### What is the AI CFO?
The **AI CFO** (`/cash-flow`) is your forward-looking treasury intelligence tool. While the Reconciliation page looks at what has already been paid, the AI CFO looks at **what will happen to your bank balance in the next 13 weeks**.

---

### What Questions Can You Ask?
- *"What is our projected cash position in 30 days?"*
- *"Will we have enough cash to cover vendor bills due next week?"*
- *"What happens to our runway if customer collections are delayed by 15 days?"*

You can test these questions using the scenario buttons:
- **Base Scenario:** Standard expected cash flow.
- **Conservative Scenario:** Assumes slightly slower collections.
- **Stress Scenario:** Simulates severe collection delays to test your safety buffer.
- **Optimistic Scenario:** Assumes all receivables arrive early.

### Important Advisory on Financial Decisions
> [!TIP]
> The AI CFO projections are an analytical tool designed to help you plan. For major capital disbursements, board presentations, or credit decisions, always cross-reference the source bank statements and verified accounting ledgers.

---

## 11. Alerts & Payment Reminders

### What are Alerts?
**Alerts** (`/alerts`) notify you when something needs immediate action:
- **48-Hour SLA Timers:** When an invoice enters Exception Review, a 48-hour countdown timer begins. If unresolved after 48 hours, it escalates to High Priority.
- **High Discrepancy Warnings:** Alerts when a payment is missing or severely short.
- **Duplicate Warnings:** Alerts when a duplicate bill is uploaded.

---

### What are Reminders?
**Reminders** (`/reminders`) track specific calendar dates:
- **Vendor Payment Due:** Alerts you 3 days and 1 day before an invoice due date.
- **Partial Payment Remainder:** Automatically created when you accept a partial match, reminding you when the remaining balance is due.
- You can mark reminders as completed or click **Send Reminder Notice** to email the vendor.

---

## 12. Email Automation

### What Emails Can SynaptiFi Send?
SynaptiFi can send two types of automated emails:
1. **Discrepancy Inquiries:** Sent to vendors when an invoice has a fee difference or shortfall, asking them to clarify the deduction.
2. **Remainder Notices:** Sent to vendors or customers when an installment was received, confirming the amount credited and stating the remaining balance due.

---

### Plain-Text Delivery Format
All automated emails are sent in clean, standard plain text. SynaptiFi intentionally avoids markdown asterisks, bold codes, or HTML cards so that your emails never get flagged as spam and look like a personal note from your finance department in Outlook and mobile inboxes.

---

### Email Quotas and Limits
- **Free Trial:** Email drafting simulated (no live dispatch).
- **Starter Plan:** Automated alerts and vendor emails enabled.
- **Pro Plan:** Up to 1,000 automated emails per month.
- **Business Plan:** Up to 10,000 automated emails per month.

---

## 13. Finance Calendar & Treasury Schedule

### How the Due Date Calendar Works
In SynaptiFi, your financial calendar connects your invoice due dates with your cash flow:
- In **Reminders** (`/reminders`), every bill appears in chronological order by due date.
- In **Cash Flow** (`/cash-flow`), click the **13-Week Treasury Schedule** tab to see a weekly view of scheduled outflows, expected collections, and projected ending bank balances.

---

## 14. Team Members, Roles & Permissions

### How to Invite a Colleague
1. Navigate to **Team & Seats** (`/settings/team`) in the sidebar.
2. Click the blue **Invite Member** button.
3. Enter your colleague's email address.
4. Select the legal companies they are allowed to access.
5. Choose their role from the dropdown.
6. Click **Send Invitation**. Your colleague receives an email invitation valid for 7 days.

---

### Available Roles and What Each Role Can Do
SynaptiFi provides 6 built-in roles designed for clear separation of duties:

| Role Name | Who It's For | What They Can Do | What They Cannot Do |
| :--- | :--- | :--- | :--- |
| **Owner** | Account Creator / CFO | Full unrestricted access across all companies, billing, custom roles, and team settings. | Nothing (Full Access). |
| **Admin** | Finance Director / Controller | Can manage companies, invite team members, and manage all invoices and reconciliations. | Cannot modify subscription billing or delete the organization. |
| **Finance Manager**| AP / AR Team Lead | Full access to invoices, bank ledger, AI reconciliations, exceptions, and alerts. | Cannot invite team members or modify company legal settings. |
| **Accountant** | Staff Accountant | Can upload invoices, import bank statements, and run AI reconciliations. | Cannot approve exceptions or delete records. |
| **Approver** | Department Head / VP | Can review and approve/reject reconciliation exceptions and split matches. Read-only on ledgers. | Cannot upload or delete invoices. |
| **Viewer** | Auditor / Executive | Read-only view across invoices, bank ledgers, and reconciliation reports. | Cannot make any changes, approve payments, or upload files. |

---

### How to Change or Remove Access
- On the **Team & Seats** page, locate the team member.
- Click the **Role** dropdown next to their name to switch their permissions immediately.
- To revoke access, click the **Remove** button. Their session is revoked instantly.

---

## 15. Managing Multiple Companies (Legal Entities)

### What is a Company in SynaptiFi?
If your business operates multiple subsidiaries, brands, or regional entities (for example, a US company operating in USD and a UK subsidiary operating in GBP), SynaptiFi lets you manage all of them under one master account.

---

### How to Add and Switch Between Companies
- **To add a company:** Navigate to **Legal Entities** (`/settings/companies`) and click **Add Company**. Enter the legal name, tax ID, and native currency.
- **To switch companies:** Click the **Company Dropdown** in the top navigation bar at any time. The entire application (invoices, bank ledger, dashboard, and reports) instantly switches to that company's records!

---

### How Data Separation Works
Each company is strictly isolated:
- Invoices for Company A never mix with Company B.
- Bank transactions are kept completely separate.
- Team members only see the specific companies you grant them access to.

---

## 16. Subscription Plans & Billing

### Available Plans Overview
SynaptiFi offers flexible plans tailored to your processing volume:

| Plan | Price (USD) | Price (INR) | Invoices / Month | Max Companies | Max Seats | Key Capabilities |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **3-Day Free Trial** | $0 | ₹0 | 50 (Total) | 1 Company | 1 Seat | Core AI matching on 50 free invoices. |
| **Starter** | $15 / mo | ₹1,250 / mo | 100 / month | 1 Company | 1 Seat | Core AI matching, alerts, and vendor emails. |
| **Pro (Most Popular)**| $49 / mo | ₹4,100 / mo | 500 / month | 1 Company | 1 Seat | Full AI: Split payments, duplicate review, and file merging. |
| **Business** | $300 / mo | ₹25,000 / mo | 3,000 / month | **10 Companies**| **20 Seats** | Multi-company, custom roles, audit logs, developer API. |
| **Enterprise** | $199 / mo | ₹16,500 / mo | 5,000 / month | 1 Company | 10 Seats | High volume, automated bulk ingestion, 10 team seats. |

---

### Monthly Plan Allowance vs Batch Size
- **Your Monthly Allowance:** The total number of invoices you can reconcile in a 30-day billing cycle (e.g. 500 for Pro).
- **Your Batch Size:** How many invoices are evaluated in a single click of "Run AI Reconcile" (100 invoices).
- *Remember: One invoice consumes at most 1 reconciliation credit, even if 2 or 3 bank transactions are used to pay it!*

---

### How to Upgrade, Downgrade, or Cancel
1. Click **Subscription & Plans** (`/billing`) in the sidebar.
2. View your current usage meter to see how many invoices you have processed this month.
3. Click **Upgrade Plan** on your chosen tier to pay via Stripe or Razorpay.
4. To update your payment method or download past billing receipts, click **Manage Billing Portal**.
5. You can cancel anytime from the portal; your plan will remain active until the end of your billing cycle.

---

## 17. Visual Step-by-Step Workflows

### Workflow 1: Processing a New Invoice
```
Step 1: Upload Invoice (PDF/Image)
  │
Step 2: AI automatically reads Vendor, Amount, Due Date & Taxes
  │
Step 3: Review details in Invoices Table
  │
Step 4: Status becomes "Pending"
  │
Step 5: Ready for Bank Reconciliation!
```

---

### Workflow 2: Reconciling an Invoice with a Bank Deposit
```
Step 1: Upload Bank Statement (CSV/PDF) in Bank Ledger
  │
Step 2: Navigate to AI Reconciliation
  │
Step 3: Click "Run AI Reconcile"
  │
Step 4: AI pairs Invoice ($500) with Bank Deposit ($500)
  │
Step 5: Invoice marked "Paid" and Bank Transaction marked "Matched"
```

---

### Workflow 3: Handling a Partial Payment
```
Step 1: Customer owes $1,000 but bank shows $600 deposit
  │
Step 2: AI detects difference and routes invoice to Exception Review
  │
Step 3: Open Exception Review and click "Accept Partial Match"
  │
Step 4: SynaptiFi credits $600 and updates Outstanding Balance to $400
  │
Step 5: Automated Reminder scheduled for the remaining $400
```

---

### Workflow 4: Approving a Split Payment
```
Step 1: Invoice is for $200
  │
Step 2: Bank receives Deposit A ($80) and Deposit B ($120)
  │
Step 3: AI finds the pair in Split Matching ($80 + $120 = $200)
  │
Step 4: You review and click "Approve & Apply Split Match"
  │
Step 5: Invoice marked "Paid" and both bank deposits are locked
```

---

### Workflow 5: Resolving an Exception
```
Step 1: Discrepancy detected (e.g. $15 bank wire fee)
  │
Step 2: Invoice appears in Exception Invoices table
  │
Step 3: Click "Review" to see AI explanation of the fee
  │
Step 4: Click "Approve & Mark Paid" to accept the deduction
  │
Step 5: Invoice settled to "Paid" and audit note recorded
```

---

## 18. "What Should I Do?" Troubleshooting Guides

### "What should I do if my invoice is not reconciled?"
- **Why it happened:** The matching bank deposit has not been uploaded yet, or the amount in the bank statement was different.
- **What to check:**
  1. Go to **Bank Ledger** and check if the deposit has cleared.
  2. Check if the deposit amount matches the invoice amount (or pre-tax subtotal).
- **What action to take:** Import your latest bank statement, then go to **AI Reconciliation** and click **Run AI Reconcile**.

---

### "What should I do if an invoice shows Partial Payment?"
- **Why it happened:** The customer paid an installment that was less than the full bill.
- **What to check:** Open **Partial Matching** (`/partial-matching`) to view the credited amount and the remaining unpaid balance.
- **What action to take:** Click **Accept Partial Match**. SynaptiFi will record the money received and create an automatic reminder for the remaining balance.

---

### "What should I do if the payment amount is higher than the invoice?"
- **Why it happened:** The vendor or customer overpaid.
- **What to check:** Open Exception Review to see the extra amount.
- **What action to take:** Click **Review**. You can approve the invoice for its invoiced amount and issue a credit memo or refund for the surplus.

---

### "What should I do if the AI matched the wrong transaction?"
- **Why it happened:** Two transactions had very similar dates and amounts.
- **What to check:** Open **Duplicate Review** (`/duplicates`) or inspect the invoice in Exception Review.
- **What action to take:** Click **Reject Candidate**. The transaction is immediately unlinked and returned to your available bank ledger.

---

### "What should I do if I reject a partial match?"
- **Why it happened:** The suggested bank transaction was not meant for this invoice.
- **What to check:** Confirm which invoice the payment actually belonged to.
- **What action to take:** Click **Reject Candidate**. Remember: **Your invoice is NOT deleted or canceled.** It stays active so you can pair it with the right transaction later.

---

### "What should I do if my invoice contains tax?"
- **Why it happened:** Your bill includes GST, VAT, or Sales Tax.
- **What to check:** Open **Tax System** (`/tax-system`) to verify the pre-tax Subtotal and Tax Amount.
- **What action to take:** Nothing special! SynaptiFi automatically uses the **Subtotal** for bank reconciliation so you don't get a false discrepancy error.

---

### "What should I do if a duplicate invoice is detected?"
- **Why it happened:** The same invoice was uploaded twice, or the vendor sent a reminder copy with the same bill number.
- **What to check:** Go to **Duplicate Review** (`/duplicates`).
- **What action to take:** Compare the two copies. Click **Auto-Resolve** to keep the original and dismiss the duplicate.

---

### "What should I do if a bank transaction is unmatched?"
- **Why it happened:** The corresponding vendor bill has not been uploaded yet, or the transaction was a miscellaneous bank charge, tax payment, or transfer.
- **What to check:** Check the transaction memo in **Bank Ledger**.
- **What action to take:** Upload the missing invoice. Then run AI Reconcile.

---

### "What should I do if invoice extraction is incorrect?"
- **Why it happened:** The uploaded document was blurry, handwritten, or had complex multi-column layouts.
- **What to check:** View the invoice row in the Invoices table.
- **What action to take:** Click the **Edit** icon next to the invoice to correct the vendor name, amount, or due date manually.

---

## 19. Glossary of Financial Terms

- **Invoice:** A formal bill issued by a vendor requesting payment for goods or services rendered.
- **Bank Transaction:** A record of money received (credit) or disbursed (debit) on an official bank statement.
- **Reconciliation:** The process of verifying that an invoice matches an actual bank transaction.
- **Matched:** A state where an invoice and bank transaction have been verified and locked together.
- **Unmatched:** A bank deposit or invoice that has not yet been paired with a counter-record.
- **Partial Payment:** A payment that covers only a portion of the total amount owed, leaving an unpaid balance.
- **Split Payment:** When multiple separate bank deposits combine to pay off a single invoice.
- **Overpayment:** When the amount received in the bank is greater than the total amount billed.
- **Outstanding Balance:** The remaining dollar amount that is still unpaid on an invoice.
- **Exception:** An invoice held in a review queue because of a fee, shortfall, or discrepancy requiring human approval.
- **Duplicate:** An invoice or bank transaction that has been entered into the system more than once.
- **Subtotal:** The net cost of goods or services before any sales tax, VAT, or GST is added.
- **Tax Amount:** The specific sales tax, GST, or VAT portion of an invoice.
- **AI Reconciliation:** SynaptiFi's automated multi-agent matching engine.
- **Batch Size:** The number of invoices evaluated during a single reconciliation run (default: 100).
- **Plan Allowance:** The total number of invoices your subscription entitles you to process in a 30-day month.

---

*© 2026 SynaptiFi Technologies Inc. All rights reserved. User Documentation & Help Center.*
