"""controllers package - Modular FastAPI route controllers for AutoCFO."""

from .alerts_reminders_controller import router as alerts_reminders_router
from .analytics_controller import router as analytics_router
from .auth_controller import router as auth_router
from .billing_controller import router as billing_router
from .cash_flow_controller import router as cash_flow_router
from .duplicate_controller import router as duplicate_router
from .exceptions_controller import router as exceptions_router
from .fraud_controller import router as fraud_router
from .invoices_controller import router as invoices_router
from .ledger_controller import router as ledger_router
from .merge_search_controller import router as merge_search_router
from .organization_controller import router as organization_router
from .reconciliation_controller import router as reconciliation_router
from .support_controller import router as support_router
from .system_controller import router as system_router

__all__ = [
    "alerts_reminders_router",
    "analytics_router",
    "auth_router",
    "billing_router",
    "cash_flow_router",
    "duplicate_router",
    "exceptions_router",
    "fraud_router",
    "invoices_controller",
    "invoices_router",
    "ledger_router",
    "merge_search_router",
    "organization_router",
    "reconciliation_router",
    "support_router",
    "system_router",
]
