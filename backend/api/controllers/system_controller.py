"""backend/api/controllers/system_controller.py - Root metadata and system health endpoints."""

import logging
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.db.database import get_db

logger = logging.getLogger("autocfo.controllers.system")

router = APIRouter(tags=["System"])


@router.get("/")
async def root():
    """Root metadata endpoint."""
    return {
        "app": "AutoCFO Backend",
        "description": "Autonomous Invoice Reconciliation and Exception Management",
        "docs": "/docs",
        "redoc": "/redoc",
        "status": "operational",
    }


@router.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    """Health check endpoint that verifies database connectivity."""
    try:
        await db.execute(select(1))
        db_status = "connected"
    except Exception as e:
        logger.error("Database health check failed: %s", e)
        db_status = f"unhealthy: {str(e)}"
    return {
        "status": "ok" if db_status == "connected" else "degraded",
        "database": db_status,
    }
