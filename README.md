# 🏛️ AutoCFO — Autonomous Office of the CFO

> **Syndicate Hackathon (Track 2: Autonomous Office of the CFO)**  
> Production-grade Autonomous Financial Operations Co-pilot built with FastAPI, PostgreSQL, LangGraph, Celery + RabbitMQ, PyMuPDF, Clerk Authentication, and React + Tailwind + shadcn/ui.

---

## 📋 Table of Contents
- [Overview & Core Value Proposition](#-overview--core-value-proposition)
- [Key Features](#-key-features)
  - [1. Asynchronous AI Invoice Vision Extraction](#1-asynchronous-ai-invoice-vision-extraction)
  - [2. Autonomous Reconciliation Engine (LangGraph)](#2-autonomous-reconciliation-engine-langgraph)
  - [3. Human-in-the-Loop Exception Management](#3-human-in-the-loop-exception-management)
  - [4. Autonomous Vendor Follow-up (Real Gmail SMTP)](#4-autonomous-vendor-follow-up-real-gmail-smtp)
  - [5. Executive React Dashboard with Lazy Loading](#5-executive-react-dashboard-with-lazy-loading)
- [System Architecture & Flow](#-system-architecture--flow)
- [Project Structure](#-project-structure)
- [API Reference](#-api-reference)
  - [Invoice Vision & Processing](#1-invoice-vision--processing)
  - [Invoices Management](#2-invoices-management)
  - [Bank Ledger Operations](#3-bank-ledger-operations)
  - [AI Agent Reconciliation](#4-ai-agent-reconciliation)
  - [Human Review & Vendor Follow-up Email](#5-human-review--vendor-follow-up-email)
  - [Environment Variables Configuration](#-environment-variables-configuration)
  - [Backend Configuration (.env)](#1-backend-configuration-env)
  - [Frontend Configuration (frontend/.env)](#2-frontend-configuration-frontendenv)
- [Getting Started & Local Setup](#-getting-started--local-setup)
  - [1. Backend API Setup](#1-backend-api-setup)
  - [2. Background Task Worker (Celery + RabbitMQ)](#2-background-task-worker-celery--rabbitmq)
  - [3. Frontend Dashboard Setup (React + Vite)](#3-frontend-dashboard-setup-react--vite)
- [Running Automated Tests](#-running-automated-tests)
- [Seed Demonstration Data](#-seed-demonstration-data)
- [License](#-license)

---

## 🚀 Overview & Core Value Proposition

Modern finance departments spend hundreds of hours manually cross-referencing vendor invoices against bank statements, keying PDF data into accounting ledgers, and chasing vendors for missing receipts or partial wire payments.

**AutoCFO** transforms this workflow into an autonomous, self-healing system:
1. **Intelligent Ingestion:** Ingests single or multi-page invoice PDFs via PyMuPDF and extracts structured invoice data with Fireworks AI in background Celery worker queues.
2. **Autonomous Multi-Way Matching:** Uses a LangGraph AI workflow to compare invoices against bank transactions, automatically approving exact matches and preventing double-matching.
3. **Safe Exception Routing:** Detects anomalies (partial payments, vendor mismatches, missing bank deposits) and routes them to the CFO Exception Queue.
4. **Autonomous Vendor Communication:** Autonomously drafts discrepancy emails and dispatches them via Gmail SMTP with human sign-off.
5. **Enterprise Auditability:** Every decision, match, and edit is logged with an immutable audit trail.

---

## ✨ Key Features

### 1. Asynchronous AI Invoice Vision Extraction
- **Celery + RabbitMQ:** Non-blocking file upload architecture. Uploaded documents return immediately with a `task_id` for real-time polling.
- **PyMuPDF (`fitz`) Text & Layout Analysis:** Rapidly extracts raw text and positional layout information from single-page receipts and multi-page PDF packets.
- **Multi-Invoice Splitting:** The extractor processes each invoice page separately. Tesseract reads scanned pages locally and Fireworks extracts structured fields from text.
- **Auto-Persistence:** Extracted invoices are validated and saved into PostgreSQL in `pending` status, ready for autonomous reconciliation.

For local development, install Tesseract with English language data on the API and worker hosts. The Docker image includes both packages. Restart both processes after changing the environment. The extraction service sends document text or sample CSV rows to Fireworks when configured. If the API is unavailable, local parsing handles supported layouts. Check the extracted dates and totals before reconciliation.

### 2. Autonomous Reconciliation Engine (LangGraph)
The [LangGraph workflow](backend/reconciliation/README.md) checks merchant names, verified parents, individual amounts and open balances. It records partial receipts and sends unresolved invoices to human review. One deposit can cover multiple invoices only when the user enables that option.

### 3. Human-in-the-Loop Exception Management
- Dedicated **Exceptions Review Queue** allows finance officers to inspect discrepancy notes, view invoice details, and take human action.
- One-click **Approve** (marks as paid with audit note) or **Reject** (marks as rejected with dispute rationale).

### 4. Autonomous Vendor Follow-up (Real Gmail SMTP)
- **On-demand Draft Generation:** When a reviewer requests an email, the application drafts a personalized email to the vendor explaining the discrepancy.
- **Markdown-Free Plain Text Sanitization:** All raw markdown symbols (`**`, `###`, `---`, `*`) are automatically stripped, producing executive plain text.
- **Real Gmail Delivery:** Integrates with `smtp.gmail.com` via Google App Passwords on SSL (port 465) or STARTTLS (port 587) with live audit logging.
- **Human Review Dialog:** Review, customize, and edit the recipient and message before dispatching.

### 5. Executive React Dashboard with Lazy Loading
- Modern UI built with **React 18**, **Vite**, **Tailwind CSS**, and **shadcn/ui**.
- **Clerk Authentication:** Enterprise security with Clerk JWT verification on FastAPI endpoints.
- **Progressive Scroll Lazy Loading:** Custom `useLazyLoad` hook powered by `IntersectionObserver` across all four views (`Dashboard`, `Invoices`, `Ledger`, `History`) with throttle protection and instant batching.

---

## 🏗️ System Architecture & Flow

```mermaid
flowchart TD
    subgraph Ingestion ["1. Document & Ingestion Pipeline"]
        A["Vendor PDF Upload"] -->|"POST /api/invoices/upload-async"| B["FastAPI Endpoint"]
        B -->|"Enqueue Task"| C[(RabbitMQ Broker)]
        C --> D["Celery Async Worker"]
        D -->|"PyMuPDF Text Extract"| E["Fireworks structured extraction"]
        E -->|"Multi-Invoice Parsing"| F[(PostgreSQL Database)]
    end

    subgraph Reconciliation ["2. Autonomous LangGraph Reconciliation"]
        G["Reconciliation page"] -->|"POST /api/reconciliation/runs"| Queue["RabbitMQ and Celery"]
        Queue --> H["LangGraph"]
        H --> DBTool["Database agent"]
        F -->|"Scoped invoices and free receipts"| DBTool
        DBTool --> Identity["Decision tool with Fireworks for name variants"]
        Identity --> Rules["Matching and balance checks"]
        Rules --> Review["Decision tool with Fireworks for payment proposals"]
        Review -->|"Preview"| Summary["Proposed results"]
        Review -->|"Save"| I{"Validated settlement"}
        I -->|"Exact Match"| J["Status: paid & Link Ledger Record"]
        I -->|"Partial"| P1["Status: partial_payment"] --> F
        I -->|"Unmatched"| K["Status: exception_human_review"]
        K --> L["On-demand Vendor Email Draft"]
        L -->|"Save Draft"| F
        J --> F
    end

    subgraph HumanLoop ["3. Human-in-the-Loop & Vendor Follow-up"]
        F -->|"GET /api/exceptions/"| M["React CFO Command Center"]
        M --> N["Review Exception Queue"]
        N -->|"Inspect & Edit Draft"| O["Vendor Email Review Dialog"]
        O -->|"POST /api/exceptions/:id/send-email"| P["Gmail SMTP Delivery Service"]
        P -->|"Real Delivery SSL/TLS"| Q["Vendor Inbox"]
        N -->|"Approve or Reject"| R["POST /api/exceptions/:id/resolve"]
        R -->|"Update Audit Trail"| F
    end
```

---

## 📁 Project Structure

```
autonomous-office-of-the-cfo/
├── backend/
│   ├── main.py                 # FastAPI startup, middleware and router registration
│   ├── api/                    # Request and response schemas
│   │   └── controllers/        # HTTP endpoints grouped by domain
│   ├── core/                   # Authentication, rate limits and shared paths
│   ├── db/                     # Async sessions, schema setup and ORM models
│   ├── reconciliation/         # Matching agents, fee rules, duplicates and audits
│   ├── ai/                     # Model providers, entity resolution, search and support
│   ├── documents/              # Invoice and bank statement extraction and merging
│   ├── services/               # Billing, permissions, tax, fraud, cash flow and email
│   ├── workers/                # Celery tasks and local extraction fallback
│   └── scripts/                # Demo seeding and dataset reconciliation
├── main.py                     # Compatibility entry point for uvicorn main:app
├── celery_app.py               # Compatibility entry point for Celery
├── requirements.txt            # Python dependencies (FastAPI, Celery, LangGraph, etc.)
├── Dockerfile                  # Container build instructions
├── docker-compose.yml          # PostgreSQL, FastAPI, RabbitMQ and Celery
├── tests/
│   └── test_api.py             # Pytest async test suite
└── frontend/                   # React (Vite) + Tailwind + shadcn/ui Dashboard
    ├── index.html              # HTML entry point with fonts
    ├── vite.config.ts          # Vite configuration and path aliases
    ├── package.json            # Frontend dependencies
    └── src/
        ├── App.tsx             # Root component with ClerkProvider & navigation
        ├── main.tsx            # React DOM mounting
        ├── types.ts            # TypeScript interfaces & domain models
        ├── hooks/
        │   └── useLazyLoad.ts  # Throttled IntersectionObserver scroll lazy loading
        ├── services/
        │   └── api.ts          # Axios API client with Clerk token injection
        ├── pages/
        │   ├── DashboardPage.tsx  # KPI cards, AI trigger & Exceptions Review Queue
        │   ├── InvoicesPage.tsx   # PDF Uploader, manual entry & invoices list
        │   ├── LedgerPage.tsx     # Bank transactions and deposits management
        │   └── HistoryPage.tsx    # Complete audit trail of resolved decisions
        └── components/
            ├── Navbar.tsx         # Responsive navigation bar with Clerk user button
            ├── InvoiceUpload.tsx  # Drag-and-drop async PDF invoice uploader
            └── ui/                # shadcn/ui components (card, table, dialog, badge, button, etc.)
```

---

## 🔌 API Reference

Interactive Swagger documentation: `http://localhost:8000/docs`  
ReDoc documentation: `http://localhost:8000/redoc`

### 1. Invoice Vision & Processing

#### **Upload Invoice PDF (Async Celery Task)**
- **Endpoint**: `POST /api/invoices/upload-async`
- **Payload**: `multipart/form-data` with `file: <PDF Document>`
- **Response**:
  ```json
  {
    "task_id": "8f3b23e1-7cb4-4d89-9c56-42d8c36b13b1",
    "filename": "vendor_invoices_batch.pdf",
    "status": "processing",
    "message": "Invoice PDF queued for asynchronous AI vision extraction."
  }
  ```

#### **Check Upload Task Status**
- **Endpoint**: `GET /api/invoices/tasks/{task_id}`
- **Response (when completed)**:
  ```json
  {
    "task_id": "8f3b23e1-7cb4-4d89-9c56-42d8c36b13b1",
    "status": "completed",
    "invoices_extracted": 3,
    "invoice_ids": [14, 15, 16],
    "message": "Successfully extracted and recorded 3 invoices from document."
  }
  ```

---

### 2. Invoices Management

#### **Create Invoice (Manual)**
- **Endpoint**: `POST /api/invoices/`
- **Request Body**:
  ```json
  {
    "vendor_name": "Datadog APM",
    "amount": 2300.50,
    "due_date": "2026-10-01",
    "vendor_email": "billing@datadoghq.com"
  }
  ```

#### **List Invoices**
- **Endpoint**: `GET /api/invoices/?status=pending&skip=0&limit=50`
- **Filters**: `status` (`all`, `pending`, `paid`, `exception_human_review`, `rejected`).

---

### 3. Bank Ledger Operations

#### **Record Bank Transaction**
- **Endpoint**: `POST /api/ledger/`
- **Request Body**:
  ```json
  {
    "transaction_date": "2026-09-20",
    "received_amount": 2300.50,
    "description": "INCOMING WIRE: Datadog APM Services"
  }
  ```

#### **List Bank Ledger Records**
- **Endpoint**: `GET /api/ledger/?is_matched=false`

---

### 4. AI Agent Reconciliation

#### Run a preview

1. Send `{"preview": true}` to `POST /api/reconciliation/runs`. The response includes a run ID.
2. Read `GET /api/reconciliation/runs/{id}` until the status is `completed`, `cancelled` or `failed`. A completed run includes proposed invoice statuses in `result.details`, LangChain counts in `result.tool_calls` and Fireworks counts in `result.ai_requests` and `result.ai_responses`.
3. To stop an active run, send `POST /api/reconciliation/runs/{id}/cancel` and check the returned status.

Use the same company scope throughout. The [reconciliation guide](backend/reconciliation/README.md) explains matching settings and the synchronous API. The frontend defaults to preview. **API calls without a preview flag can save results.**

---

### 5. Human Review & Vendor Follow-up Email

#### **Fetch Exceptions Requiring Human Review**
- **Endpoint**: `GET /api/exceptions/`
- **Description**: Returns all invoices in `exception_human_review` status with their AI-drafted follow-up emails.

#### **Resolve Exception**
- **Endpoint**: `POST /api/exceptions/{invoice_id}/resolve`
- **Request Body**:
  ```json
  {
    "action": "paid",
    "notes": "Verified off-cycle wire transfer reference #WT-98211. Approved by CFO."
  }
  ```
  *(Supported actions: `"paid"` or `"rejected"`)*

#### **Dispatch Vendor Follow-up Email (Real Gmail SMTP)**
- **Endpoint**: `POST /api/exceptions/{invoice_id}/send-email`
- **Request Body**:
  ```json
  {
    "vendor_email": "billing@vendor.com",
    "email_content": "Subject: Payment Discrepancy Notice - Invoice #INV-2\n\nDear Vendor Team,\n..."
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "is_real_email": true,
    "sender_email": "guptaashish2531@gmail.com",
    "vendor_email": "billing@vendor.com",
    "email_content": "Subject: Payment Discrepancy Notice...",
    "message": "Real email successfully dispatched via Gmail to billing@vendor.com."
  }
  ```

#### **Get Email Configuration Status**
- **Endpoint**: `GET /api/email/status`
- **Response**:
  ```json
  {
    "is_configured": true,
    "sender_email": "guptaashish2531@gmail.com"
  }
  ```

---

### 6. Dashboard Analytics

#### **Get CFO Key Metrics**
- **Endpoint**: `GET /api/stats`
- **Response**:
  ```json
  {
    "total_invoices": 12,
    "pending_count": 2,
    "paid_count": 8,
    "exception_count": 2,
    "rejected_count": 0,
    "total_invoice_amount": 48250.00,
    "total_ledger_amount": 42100.00,
    "reconciliation_rate_percent": 80.0
  }
  ```

---

## ⚙️ Environment Variables Configuration

Both the backend and frontend utilize separate `.env` files. **Demo templates (`.env.example`) are provided for both.**

### 1. Backend Configuration (`.env`)

Create a `.env` file in the root project directory by copying `.env.example`:
```bash
cp .env.example .env
```

| Variable | Description | Demo / Placeholder Value |
|:---|:---|:---|
| `DATABASE_URL` | PostgreSQL async connection URI | `postgresql+asyncpg://postgres:postgres@localhost:5432/autocfo` |
| `FIREWORKS_API_KEY` | Server-side Fireworks credential | Set in the backend and worker environments |
| `FIREWORKS_MODEL` | Fireworks model ID | `accounts/fireworks/models/minimax-m3` |
| `CELERY_BROKER_URL` | RabbitMQ broker URL for async task queues | `amqp://guest:guest@localhost:5672//` |
| `CELERY_RESULT_BACKEND` | Celery result storage backend | `rpc://` |
| `CLERK_SECRET_KEY` | Clerk secret key for backend JWT verification | `sk_test_demo1234567890abcdefghijklmnopqrstuvwxyz` |
| `CLERK_JWKS_URL` | Clerk JWKS URL for cryptographic JWT verification | `https://your-instance.clerk.accounts.dev/.well-known/jwks.json` |
| `gmail` | Gmail address used for SMTP follow-up emails | `cfo-operations@demo-company.com` |
| `gmail_secret` | 16-character Google App Password (without spaces) | `abcdfakeapplpass` |

#### Demo Backend `.env` Template:
```bash
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/autocfo
FIREWORKS_API_KEY=your_fireworks_api_key_here
FIREWORKS_MODEL=accounts/fireworks/models/minimax-m3
CELERY_BROKER_URL=amqp://guest:guest@localhost:5672//
CELERY_RESULT_BACKEND=rpc://
CLERK_SECRET_KEY=sk_test_demo1234567890abcdefghijklmnopqrstuvwxyz
CLERK_JWKS_URL=https://your-instance.clerk.accounts.dev/.well-known/jwks.json

# Gmail SMTP Delivery (Simulated automatically if omitted)
gmail=cfo-operations@demo-company.com
gmail_secret=abcdfakeapplpass
```

---

### 2. Frontend Configuration (`frontend/.env`)

The React application uses Vite environment variables prefixed with `VITE_`.  
Create a `frontend/.env` file by copying `frontend/.env.example`:
```bash
cd frontend
cp .env.example .env
```

| Variable | Description | Demo / Placeholder Value |
|:---|:---|:---|
| `VITE_API_URL` | Backend FastAPI server base URL | `http://localhost:8000` |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk publishable key for `<ClerkProvider>` auth | `pk_test_demo1234567890abcdefghijklmnopqrstuvwxyz` |

#### Demo Frontend `.env` Template (`frontend/.env`):
```bash
# Backend FastAPI API URL (Local development default)
VITE_API_URL=http://localhost:8000

# Clerk Authentication Publishable Key (Demo / Placeholder)
VITE_CLERK_PUBLISHABLE_KEY=pk_test_demo1234567890abcdefghijklmnopqrstuvwxyz
```

> **Note on Clerk Auth:** If `VITE_CLERK_PUBLISHABLE_KEY` is omitted or left blank, the frontend gracefully falls back to Unauthenticated / Demo Mode so you can still preview and test all features without requiring a Clerk account.

---

## 🛠️ Getting Started & Local Setup

### 1. Backend API Setup
```bash
# 1. Create and activate Python virtual environment
python3 -m venv venv
source venv/bin/activate

# 2. Install backend dependencies
pip install -r requirements.txt

# 3. Ensure PostgreSQL is running and initialize database
python -c "import asyncio; from backend.db import database, models; asyncio.run(database.init_db())"

# 4. Start the FastAPI server
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Background Task Worker (Celery + RabbitMQ)

For a host FastAPI server and an existing PostgreSQL on port 5432, run from the project root. Set a unique `RABBITMQ_DEFAULT_PASS` in the private `.env` before the first start. Keep the existing database URL and Fireworks settings. The local setup runs only the broker and worker in Docker.

```bash
mkdir -p temp
docker compose -f docker-compose.local.yml up -d --build --wait
docker compose -f docker-compose.local.yml ps
celery -A backend.workers.celery_app:celery_app inspect ping
```

The [RabbitMQ dashboard](http://127.0.0.1:15672) uses `RABBITMQ_DEFAULT_USER` and `RABBITMQ_DEFAULT_PASS`. The broker initializes these credentials when its persistent volume is first created. Later password changes must also be applied to the existing RabbitMQ user. The API connects on localhost port 5672. The worker uses Docker DNS for RabbitMQ and maps local database hosts to `host.docker.internal`. PostgreSQL must allow connections from Docker's bridge.

Both processes use the same `temp/` folder. If the host account differs from UID/GID 1000, set `LOCAL_UID` and `LOCAL_GID` in `.env` to an account with write access. Restart the host API after environment changes and rerun the Compose command when worker code or settings change. To stop just these containers, use `docker compose -f docker-compose.local.yml stop`.

For an entirely containerized stack with its own PostgreSQL, use `docker compose up -d --build` instead. This requires free ports 5432 and 8000. Avoid switching stacks while uploads are queued.

### 3. Frontend Dashboard Setup (React + Vite)
```bash
# Navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Setup frontend environment variables (demo template)
cp .env.example .env

# Start the development server
npm run dev
# Dashboard accessible at: http://localhost:5173
```

---

## 🔬 Running Automated Tests

Execute the comprehensive test suite to verify reconciliation logic and API endpoints:
```bash
pytest -v
```

Test coverage includes:
- ✅ Database lifecycle & asyncpg connection pooling
- ✅ Invoice creation & status initialization
- ✅ Bank transaction ledger recording
- ✅ Exact multi-way matching (`pending` -> `paid`)
- ✅ Partial payment exception detection (`exception_human_review`)
- ✅ Missing bank ledger deposit detection (`exception_human_review`)
- ✅ Double-matching protection on bank ledger entries
- ✅ Human review resolution workflow (`paid` & `rejected`)
- ✅ Real & simulated Gmail SMTP delivery verification
- ✅ CFO KPI metrics calculation

---

## 🧪 Seed Demonstration Data

Populate the database with realistic demo scenarios (exact matches, partial payments, unmatched invoices, and multi-vendor transactions):
```bash
# This clears invoices and bank ledger records. Use a disposable demo database.
python -m backend.scripts.seed_data
```

Then visit the web dashboard at `http://localhost:5173` or trigger the AI reconciliation engine via the UI or cURL:
```bash
curl -X POST http://localhost:8000/api/reconciliation/runs -H 'Content-Type: application/json' -d '{"preview":true}'
```

---

## 📄 License

This project is licensed under the MIT License — see the [`LICENSE`](LICENSE) file for details.
