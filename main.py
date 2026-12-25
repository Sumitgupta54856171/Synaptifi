"""Compatibility entry point for uvicorn main:app."""

from backend.main import app, get_subscription_history

__all__ = ["app", "get_subscription_history"]
