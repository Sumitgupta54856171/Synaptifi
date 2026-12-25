"""backend/workers/task_service.py - In-memory async task tracking and local document extractors."""

import logging
import time
from typing import Any, Dict

from backend.core.paths import TEMP_DIR
from backend.documents.bank_extractor import extract_and_persist_bank_statement
from backend.documents.file_extractor import extract_and_persist_invoice

logger = logging.getLogger("autocfo.services.task")

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".csv"}
ALLOWED_LEDGER_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".csv"}

# In-memory tracking for extraction tasks: provides self-healing when Celery worker is unavailable/stopped
IN_MEMORY_TASKS: Dict[str, Dict[str, Any]] = {}


def _run_local_extract(task_id: str, file_path: str, user_id: int = 1, company_id: int | None = None):
    """Fallback local executor that processes extraction directly when Celery is inactive."""
    logger.info("Starting local async extraction for task [%s] on file: %s (user_id=%s)", task_id, file_path, user_id)
    try:
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "PROGRESS"
            IN_MEMORY_TASKS[task_id]["message"] = "Processing document with PyMuPDF and AI Vision..."
        result = extract_and_persist_invoice(file_path, user_id=user_id, company_id=company_id)
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "SUCCESS"
            IN_MEMORY_TASKS[task_id]["message"] = "Invoice extracted and persisted to database with status='pending'."
            IN_MEMORY_TASKS[task_id]["result"] = result
            IN_MEMORY_TASKS[task_id]["completed_at"] = time.time()
        logger.info("Local extraction completed successfully for task [%s]", task_id)
    except Exception as exc:
        logger.error("Local extraction failed for task [%s]: %s", task_id, exc, exc_info=True)
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "FAILURE"
            IN_MEMORY_TASKS[task_id]["message"] = "AI invoice extraction encountered an error."
            IN_MEMORY_TASKS[task_id]["error"] = str(exc)
            IN_MEMORY_TASKS[task_id]["completed_at"] = time.time()


def _run_local_bank_extract(task_id: str, file_path: str, user_id: int = 1, company_id: int | None = None):
    """Fallback local executor that processes bank statement extraction directly when Celery is inactive."""
    logger.info("Starting local async bank extraction for task [%s] on file: %s (user_id=%s)", task_id, file_path, user_id)
    try:
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "PROGRESS"
            IN_MEMORY_TASKS[task_id]["message"] = "Processing bank statement with PyMuPDF & AI..."
        result = extract_and_persist_bank_statement(file_path, user_id=user_id, company_id=company_id)
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "SUCCESS"
            IN_MEMORY_TASKS[task_id]["message"] = (
                f"Successfully extracted {result.get('total_extracted', 0)} bank transaction(s) and persisted to ledger."
            )
            IN_MEMORY_TASKS[task_id]["result"] = result
            IN_MEMORY_TASKS[task_id]["completed_at"] = time.time()
        logger.info("Local bank extraction completed successfully for task [%s]", task_id)
    except Exception as exc:
        logger.error("Local bank extraction failed for task [%s]: %s", task_id, exc, exc_info=True)
        if task_id in IN_MEMORY_TASKS:
            IN_MEMORY_TASKS[task_id]["status"] = "FAILURE"
            IN_MEMORY_TASKS[task_id]["message"] = "AI bank statement extraction encountered an error."
            IN_MEMORY_TASKS[task_id]["error"] = str(exc)
            IN_MEMORY_TASKS[task_id]["completed_at"] = time.time()
