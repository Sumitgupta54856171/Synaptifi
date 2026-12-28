"""FastAPI application for SynaptiFi: Autonomous Finance Operations (AutoCFO).

Exposes modular RESTful endpoints organized across domain controllers and services:
- System & Health (`backend/api/controllers/system_controller.py`)
- Authentication & OAuth (`backend/api/controllers/auth_controller.py`)
- Billing & Subscriptions (`backend/api/controllers/billing_controller.py`)
- Invoice Management & Tax (`backend/api/controllers/invoices_controller.py`)
- Bank Ledger (`backend/api/controllers/ledger_controller.py`)
- Reconciliation Agent & Matching (`backend/api/controllers/reconciliation_controller.py`)
- Exceptions & Human Review (`backend/api/controllers/exceptions_controller.py`)
- Analytics & History (`backend/api/controllers/analytics_controller.py`)
- Duplicate Transactions Review (`backend/api/controllers/duplicate_controller.py`)
- File Merge & AI Search (`backend/api/controllers/merge_search_controller.py`)
- Alerts & Reminders (`backend/api/controllers/alerts_reminders_controller.py`)
- Customer Support & Helpdesk (`backend/api/controllers/support_controller.py`)
- Multi-Company, Team & RBAC (`backend/api/controllers/organization_controller.py`)
- Cash Flow Intelligence & Predictive Treasury (`backend/api/controllers/cash_flow_controller.py`)
- Fraud Detection & Anti-Impersonation Shield (`backend/api/controllers/fraud_controller.py`)
"""

import asyncio
import logging
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

load_dotenv()

from backend.api.controllers import (
    alerts_reminders_router,
    analytics_router,
    auth_router,
    billing_router,
    cash_flow_router,
    duplicate_router,
    exceptions_router,
    fraud_router,
    invoices_router,
    ledger_router,
    merge_search_router,
    organization_router,
    reconciliation_router,
    support_router,
    system_router,
)
from backend.api.controllers.billing_controller import get_subscription_history
from backend.db.database import close_db, init_db
from backend.api.controllers.agent_controller import router as agent_router
from backend.api.controllers.reconciliation_jobs import router as jobs_router
from backend.reconciliation.relationships.cache import cleanup
from backend.services.rbac_service import seed_system_roles_and_permissions

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("autocfo.api")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan event handler to ensure DB tables are created and system roles seeded on startup."""
    logger.info("Initializing AutoCFO database tables...")
    await init_db()
    try:
        from backend.db.database import AsyncSessionLocal
        async with AsyncSessionLocal() as session:
            await seed_system_roles_and_permissions(session)
    except Exception as exc:
        logger.warning("Could not auto-seed system roles on startup: %s", exc)
    logger.info("AutoCFO database and RBAC system roles ready.")
    cleaner = asyncio.create_task(cleanup())
    try:
        yield
    finally:
        cleaner.cancel()
        await asyncio.gather(cleaner, return_exceptions=True)
        await close_db()


app = FastAPI(
    title="SynaptiFi - Autonomous Finance Operations API",
    description=(
        "Autonomous Agent backend that reconciles incoming vendor invoices with bank ledger "
        "records, detects invoice fraud & duplicates, and routes exceptions to a human-in-the-loop review workflow."
    ),
    version="2.0.0",
    lifespan=lifespan,
)

from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from backend.core.rate_limiter import limiter, rate_limit_exceeded_handler

# Enable CORS for frontend integration (React, Vite, Next.js)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# SlowAPI Rate Limiting setup
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Global crash-proof exception handler."""
    logger.error("Unhandled exception processing %s %s: %s", request.method, request.url.path, exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An internal error occurred while processing this request.",
            "path": request.url.path,
            "error": str(exc),
        },
    )


# ---------------------------------------------------------------------------
# Mount Modular Domain Routers
# ---------------------------------------------------------------------------
app.include_router(system_router)
app.include_router(auth_router)
app.include_router(billing_router)
app.include_router(invoices_router)
app.include_router(ledger_router)
app.include_router(agent_router)
app.include_router(jobs_router)
app.include_router(reconciliation_router)
app.include_router(exceptions_router)
app.include_router(analytics_router)
app.include_router(duplicate_router)
app.include_router(merge_search_router)
app.include_router(alerts_reminders_router)
app.include_router(support_router)
app.include_router(organization_router)
app.include_router(cash_flow_router)
app.include_router(fraud_router)

__all__ = ["app", "get_subscription_history"]
