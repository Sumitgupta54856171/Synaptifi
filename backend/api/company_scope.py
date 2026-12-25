"""Reject inaccessible selectors rather than silently reconciling another company."""
from fastapi import HTTPException, Request
from sqlalchemy import select

from backend.db.models import Company, CompanyMembership, Organization


async def selected_company(request: Request, db, uid: int):
    raw = request.headers.get("X-Company-ID") or request.query_params.get("company_id")
    if not raw:
        return None
    if not raw.isascii() or not raw.isdigit() or len(raw) > 10 or not 0 < int(raw) < 2**31:
        raise HTTPException(400, "Invalid company ID")
    cid = int(raw)
    membership = select(CompanyMembership).where(
        CompanyMembership.user_id == uid, CompanyMembership.company_id == cid,
        CompanyMembership.is_active.is_(True),
    ).exists()
    allowed = await db.scalar(select(Company.id).join(Organization, Organization.id == Company.organization_id)
        .where(Company.id == cid, Company.is_active.is_(True), (Organization.owner_user_id == uid) | membership))
    if not allowed:
        raise HTTPException(403, "Company access required")
    return cid
