"""Celery application for asynchronous document extraction via RabbitMQ."""

import logging
import os

from celery import Celery
from backend.workers.config import broker_url, upload_path
from backend.documents.file_extractor import extract_and_persist_invoice
from backend.documents.bank_extractor import extract_and_persist_bank_statement

logger = logging.getLogger("autocfo.celery")

# Broker and backend configuration
RABBITMQ_BROKER_URL = broker_url()
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND") or "rpc://"

celery_app = Celery(
    "autocfo_tasks",
    broker=RABBITMQ_BROKER_URL,
    backend=CELERY_RESULT_BACKEND,
)

# Celery Configuration Options
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    worker_prefetch_multiplier=1,
    task_time_limit=300,        # 5 minutes max
    broker_connection_retry_on_startup=True,
)


@celery_app.task(bind=True, name="extract_invoice_task")
def extract_invoice_task(self, file_path: str, user_id: int = 1, company_id: int | None = None):
    """Celery background task that extracts invoice data and saves to PostgreSQL.

    Args:
        file_path: Path to the saved invoice file in ./temp directory.
        user_id: ID of the authenticated user.

    Returns:
        Dict with extracted invoice details and database invoice_id.
    """
    logger.info("Celery Task [%s] triggered for invoice file: %s (user_id=%s)", self.request.id, file_path, user_id)
    self.update_state(state="PROGRESS", meta={"status": "Extracting text and vision with AI..."})

    try:
        result = extract_and_persist_invoice(upload_path(file_path), user_id=user_id, company_id=company_id)
        logger.info("Celery Task [%s] completed successfully", self.request.id)
        return result
    except Exception as exc:
        logger.error("Celery Task [%s] failed with exception: %s", self.request.id, exc, exc_info=True)
        # Re-raise so Celery marks task as FAILURE
        raise exc


@celery_app.task(bind=True, name="extract_bank_statement_task")
def extract_bank_statement_task(self, file_path: str, user_id: int = 1, company_id: int | None = None):
    """Celery background task that extracts bank transactions and saves to PostgreSQL bank_ledger.

    Args:
        file_path: Path to the saved bank statement file in ./temp directory.
        user_id: ID of the authenticated user.

    Returns:
        Dict with extracted transactions and total count.
    """
    logger.info("Celery Task [%s] triggered for bank statement file: %s (user_id=%s)", self.request.id, file_path, user_id)
    self.update_state(state="PROGRESS", meta={"status": "Extracting bank transactions with AI..."})

    try:
        result = extract_and_persist_bank_statement(upload_path(file_path), user_id=user_id, company_id=company_id)
        logger.info("Celery Bank Task [%s] completed successfully", self.request.id)
        return result
    except Exception as exc:
        logger.error("Celery Bank Task [%s] failed with exception: %s", self.request.id, exc, exc_info=True)
        raise exc



from backend.workers.reconciliation import register

reconcile_invoices = register(celery_app)
