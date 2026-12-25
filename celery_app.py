"""Compatibility entry point for existing Celery workers."""

from backend.workers.celery_app import celery_app, extract_bank_statement_task, extract_invoice_task

__all__ = ["celery_app", "extract_bank_statement_task", "extract_invoice_task"]
