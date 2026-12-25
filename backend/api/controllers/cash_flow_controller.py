"""backend/api/controllers/cash_flow_controller.py - Predictive cash flow analytics, 13-week forecast & AI CFO explain."""

import logging
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.auth import get_current_user, get_user_id
from backend.services.cash_flow_service import generate_ai_cfo_explanation, get_cash_flow_analytics
from backend.db.database import get_db
from backend.db.models import User
from backend.services.rbac_service import get_active_company
from backend.api.schemas import CashFlowAnalyticsResponse, CashFlowExplainRequest, CashFlowExplainResponse

logger = logging.getLogger('autocfo.controllers.cash_flow')

router = APIRouter(tags=['Cash Flow Intelligence'])

# CASH FLOW INTELLIGENCE & PREDICTIVE TREASURY ENDPOINTS
# ============================================================================
@router.get(
    "/api/cash-flow/analytics",
    response_model=CashFlowAnalyticsResponse,
    tags=["Cash Flow Intelligence"],
    summary="Get multi-horizon predictive cash flow analytics, burn rate, 13-week forecast, and runway projections",
)
async def get_cash_flow_analytics_endpoint(
    request: Request,
    forecast_days: int = Query(30, description="Forecast horizon in days: 30, 60, or 90"),
    forecast_mode: str = Query("daily", description="Forecast mode: 'daily' or '13w' (13-week rolling)"),
    scenario: str = Query("base", description="Forecast scenario: 'base', 'conservative', 'stress', 'optimistic'"),
    consolidated: bool = Query(False, description="Consolidated multi-company analytics for organization"),
    custom_buffer_value: Optional[float] = Query(None, description="Custom cash buffer value"),
    custom_buffer_type: Optional[str] = Query(None, description="Custom cash buffer type: 'months_of_opex', 'fixed_amount', 'percent_of_burn'"),
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Retrieve predictive cash flow analytics scoped to active entity (with multi-company consolidated option)."""
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    active_company = await get_active_company(request, user, db)

    analytics = await get_cash_flow_analytics(
        session=db,
        user=user,
        active_company=active_company,
        forecast_days=forecast_days,
        forecast_mode=forecast_mode,
        scenario=scenario,
        consolidated=consolidated,
        custom_buffer_value=custom_buffer_value,
        custom_buffer_type=custom_buffer_type,
    )
    return analytics


@router.post(
    "/api/cash-flow/explain",
    response_model=CashFlowExplainResponse,
    tags=["Cash Flow Intelligence"],
    summary="Generate deterministic AI CFO narrative explanation citing actual records",
)
async def explain_cash_flow_endpoint(
    payload: CashFlowExplainRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    """Answer natural language treasury/cash flow queries citing verified records and explicit forecast assumptions."""
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    active_company = await get_active_company(request, user, db)

    explanation = await generate_ai_cfo_explanation(
        session=db,
        user=user,
        active_company=active_company,
        query=payload.query,
        horizon_days=payload.horizon_days,
        scenario=payload.scenario,
    )
    return explanation


