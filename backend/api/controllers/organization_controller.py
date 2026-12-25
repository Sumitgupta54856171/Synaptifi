"""backend/api/controllers/organization_controller.py - Multi-company, team invitations, RBAC roles, audit logs, API keys & webhooks."""

import hashlib
import json
import logging
import os
import secrets
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.auth import get_current_user, get_user_id, verify_clerk_token
from backend.db.database import get_db
from backend.db.models import (
    ApiKey,
    AuditLog,
    Company,
    CompanyMembership,
    Invitation,
    Organization,
    OrganizationMember,
    Permission,
    Role,
    RolePermission,
    User,
    WebhookEndpoint,
)
from backend.services.rbac_service import (
    ALL_PERMISSIONS,
    check_company_limit,
    check_team_seat_limit,
    check_user_permission,
    get_active_company,
    get_or_create_user_organization,
    get_user_permissions_for_company,
    has_plan_feature,
    log_audit_event,
    require_permission,
    validate_can_assign_permissions,
)
from backend.api.schemas import (
    AcceptInviteRequest,
    ApiKeyCreatedResponse,
    ApiKeyCreateRequest,
    ApiKeyResponse,
    AuditLogListResponse,
    AuditLogResponse,
    CompanyCreate,
    CompanyListResponse,
    CompanyResponse,
    CompanyUpdate,
    PermissionListResponse,
    PermissionResponse,
    RoleCreateRequest,
    RoleListResponse,
    RoleResponse,
    RoleUpdateRequest,
    TeamInviteRequest,
    TeamInviteResponse,
    TeamMemberListResponse,
    TeamMemberResponse,
    TeamMemberUpdateRequest,
    WebhookCreateRequest,
    WebhookResponse,
)

logger = logging.getLogger('autocfo.controllers.organization')

router = APIRouter(tags=['Multi-Company & Organization'])

# MULTI-COMPANY & LEGAL ENTITY MANAGEMENT ENDPOINTS
# ============================================================================
@router.get(
    "/api/companies",
    response_model=CompanyListResponse,
    tags=["Multi-Company Management"],
    summary="List active legal entity companies accessible to current user",
)
async def list_companies_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, default_company = await get_or_create_user_organization(user, db)

    if org.owner_user_id == user.id:
        comp_res = await db.execute(
            select(Company)
            .where(Company.organization_id == org.id, Company.is_active == True)
            .order_by(Company.is_default.desc(), Company.id.asc())
        )
        companies = comp_res.scalars().all()
    else:
        comp_res = await db.execute(
            select(Company)
            .join(CompanyMembership, CompanyMembership.company_id == Company.id)
            .where(
                Company.organization_id == org.id,
                Company.is_active == True,
                CompanyMembership.user_id == user.id,
                CompanyMembership.is_active == True,
            )
            .order_by(Company.is_default.desc(), Company.id.asc())
        )
        companies = comp_res.scalars().all()

    active_company = await get_active_company(request, user, db)

    return CompanyListResponse(
        items=[
            CompanyResponse(
                id=c.id,
                organization_id=c.organization_id,
                name=c.name,
                legal_name=c.legal_name,
                tax_id=c.tax_id,
                currency=c.currency,
                country=c.country,
                fiscal_year_start=c.fiscal_year_start,
                is_active=c.is_active,
                is_default=c.is_default,
                created_at=c.created_at,
            )
            for c in companies
        ],
        total_count=len(companies),
        active_company_id=active_company.id if active_company else None,
        max_companies=org.max_companies,
    )


@router.post(
    "/api/companies",
    response_model=CompanyResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Multi-Company Management"],
    summary="Create a new legal entity company under current organization",
)
async def create_company_endpoint(
    payload: CompanyCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, active_company = await get_or_create_user_organization(user, db)

    if org.current_plan_id != "business":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Multi-company legal entities are exclusively available on the $300 Business plan. Starter ($15), Pro ($49), and Enterprise ($199) operate with a single legal company.",
        )

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, active_company.id, "company.create", db)
        if not has_perm:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Permission 'company.create' required to add new company entities.",
            )

    await check_company_limit(org, db)

    new_company = Company(
        organization_id=org.id,
        name=payload.name.strip(),
        legal_name=payload.legal_name.strip() if payload.legal_name else None,
        tax_id=payload.tax_id.strip() if payload.tax_id else None,
        currency=payload.currency.strip().upper(),
        country=payload.country.strip(),
        fiscal_year_start=payload.fiscal_year_start.strip(),
        is_active=True,
        is_default=False,
    )
    db.add(new_company)
    await db.commit()
    await db.refresh(new_company)

    role_res = await db.execute(
        select(Role).where(Role.code == "OWNER", Role.is_system == True)
    )
    role = role_res.scalar_one_or_none()
    role_id = role.id if role else 1

    cm = CompanyMembership(
        company_id=new_company.id,
        user_id=user.id,
        role_id=role_id,
        is_active=True,
    )
    db.add(cm)
    await db.commit()

    await log_audit_event(
        db=db,
        action="company.created",
        resource_type="company",
        company_id=new_company.id,
        organization_id=org.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(new_company.id),
        details={"name": new_company.name, "currency": new_company.currency},
    )

    return CompanyResponse(
        id=new_company.id,
        organization_id=new_company.organization_id,
        name=new_company.name,
        legal_name=new_company.legal_name,
        tax_id=new_company.tax_id,
        currency=new_company.currency,
        country=new_company.country,
        fiscal_year_start=new_company.fiscal_year_start,
        is_active=new_company.is_active,
        is_default=new_company.is_default,
        created_at=new_company.created_at,
    )


@router.get(
    "/api/companies/{company_id}",
    response_model=CompanyResponse,
    tags=["Multi-Company Management"],
    summary="Get single legal entity company details",
)
async def get_company_endpoint(
    company_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, _ = await get_or_create_user_organization(user, db)

    comp_res = await db.execute(
        select(Company).where(Company.id == company_id, Company.is_active == True)
    )
    company = comp_res.scalar_one_or_none()
    if not company or company.organization_id != org.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    if org.owner_user_id != user.id:
        cm_res = await db.execute(
            select(CompanyMembership).where(
                CompanyMembership.company_id == company.id,
                CompanyMembership.user_id == user.id,
                CompanyMembership.is_active == True,
            )
        )
        if not cm_res.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this company.")

    return CompanyResponse(
        id=company.id,
        organization_id=company.organization_id,
        name=company.name,
        legal_name=company.legal_name,
        tax_id=company.tax_id,
        currency=company.currency,
        country=company.country,
        fiscal_year_start=company.fiscal_year_start,
        is_active=company.is_active,
        is_default=company.is_default,
        created_at=company.created_at,
    )


@router.patch(
    "/api/companies/{company_id}",
    response_model=CompanyResponse,
    tags=["Multi-Company Management"],
    summary="Update company entity details",
)
async def update_company_endpoint(
    company_id: int,
    payload: CompanyUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, _ = await get_or_create_user_organization(user, db)

    comp_res = await db.execute(select(Company).where(Company.id == company_id))
    company = comp_res.scalar_one_or_none()
    if not company or company.organization_id != org.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, company_id, "company.update", db)
        if not has_perm:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing 'company.update' permission.")

    if payload.name is not None:
        company.name = payload.name.strip()
    if payload.legal_name is not None:
        company.legal_name = payload.legal_name.strip()
    if payload.tax_id is not None:
        company.tax_id = payload.tax_id.strip()
    if payload.currency is not None:
        company.currency = payload.currency.strip().upper()
    if payload.country is not None:
        company.country = payload.country.strip()
    if payload.fiscal_year_start is not None:
        company.fiscal_year_start = payload.fiscal_year_start.strip()
    if payload.is_active is not None:
        company.is_active = payload.is_active

    await db.commit()
    await db.refresh(company)

    await log_audit_event(
        db=db,
        action="company.updated",
        resource_type="company",
        company_id=company.id,
        organization_id=org.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(company.id),
        details={"name": company.name},
    )

    return CompanyResponse(
        id=company.id,
        organization_id=company.organization_id,
        name=company.name,
        legal_name=company.legal_name,
        tax_id=company.tax_id,
        currency=company.currency,
        country=company.country,
        fiscal_year_start=company.fiscal_year_start,
        is_active=company.is_active,
        is_default=company.is_default,
        created_at=company.created_at,
    )


@router.delete(
    "/api/companies/{company_id}",
    tags=["Multi-Company Management"],
    summary="Deactivate/delete a company entity",
)
async def delete_company_endpoint(
    company_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, _ = await get_or_create_user_organization(user, db)

    comp_res = await db.execute(select(Company).where(Company.id == company_id))
    company = comp_res.scalar_one_or_none()
    if not company or company.organization_id != org.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    if company.is_default:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete the primary default operating entity.",
        )

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, company_id, "company.delete", db)
        if not has_perm:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing 'company.delete' permission.")

    company.is_active = False
    await db.commit()

    await log_audit_event(
        db=db,
        action="company.deleted",
        resource_type="company",
        company_id=company.id,
        organization_id=org.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(company.id),
    )

    return {"status": "deleted", "company_id": company_id}


# ============================================================================
# TEAM MANAGEMENT & INVITATIONS ENDPOINTS
# ============================================================================
@router.get(
    "/api/team/members",
    response_model=TeamMemberListResponse,
    tags=["Team Management"],
    summary="List active team members with company and role assignments",
)
async def list_team_members_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, active_company = await get_or_create_user_organization(user, db)

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, active_company.id, "member.read", db)
        if not has_perm:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing 'member.read' permission.")

    members_res = await db.execute(
        select(OrganizationMember)
        .where(OrganizationMember.organization_id == org.id, OrganizationMember.is_active == True)
        .order_by(OrganizationMember.joined_at.asc())
    )
    members = members_res.scalars().all()

    items: List[TeamMemberResponse] = []
    for m in members:
        u_res = await db.execute(select(User).where(User.id == m.user_id))
        u = u_res.scalar_one_or_none()
        if not u:
            continue

        cms_res = await db.execute(
            select(CompanyMembership, Company, Role)
            .join(Company, Company.id == CompanyMembership.company_id)
            .join(Role, Role.id == CompanyMembership.role_id)
            .where(
                CompanyMembership.user_id == u.id,
                Company.organization_id == org.id,
                CompanyMembership.is_active == True,
            )
        )
        cms = cms_res.all()

        company_ids = [row[1].id for row in cms]
        company_names = [row[1].name for row in cms]
        primary_role = cms[0][2] if cms else None
        role_id = primary_role.id if primary_role else (1 if u.id == org.owner_user_id else 6)
        role_code = primary_role.code if primary_role else ("OWNER" if u.id == org.owner_user_id else "VIEWER")
        role_name = primary_role.name if primary_role else ("Owner" if u.id == org.owner_user_id else "Viewer")

        items.append(
            TeamMemberResponse(
                id=m.id,
                user_id=u.id,
                full_name=u.full_name,
                email=u.email,
                role_id=role_id,
                role_code=role_code,
                role_name=role_name,
                company_ids=company_ids,
                company_names=company_names,
                is_active=m.is_active,
                joined_at=m.joined_at,
            )
        )

    return TeamMemberListResponse(
        items=items,
        total_count=len(items),
        max_seats=org.max_seats,
    )


@router.post(
    "/api/team/invite",
    response_model=TeamInviteResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Team Management"],
    summary="Invite a new team member with role and company scopes",
)
async def invite_team_member_endpoint(
    payload: TeamInviteRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, active_company = await get_or_create_user_organization(user, db)

    if org.current_plan_id in ("starter", "pro", "trial") or user.role in ("individual", "member"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Team invitations and member management require an Enterprise ($199) or Business ($300) plan.",
        )

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, active_company.id, "member.invite", db)
        if not has_perm:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing 'member.invite' permission.")

    # Check active team seat cap per plan
    if org.current_plan_id == "enterprise":
        member_cnt = await db.execute(
            select(func.count(OrganizationMember.id)).where(
                OrganizationMember.organization_id == org.id,
                OrganizationMember.is_active == True,
            )
        )
        if (member_cnt.scalar() or 0) >= 10:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Enterprise ($199) plan allows up to 10 members. Maximum limit reached.",
            )
    elif org.current_plan_id == "business":
        target_cids = payload.company_ids if payload.company_ids else [active_company.id]
        for cid in target_cids:
            cm_cnt = await db.execute(
                select(func.count(CompanyMembership.id)).where(
                    CompanyMembership.company_id == cid,
                    CompanyMembership.is_active == True,
                )
            )
            if (cm_cnt.scalar() or 0) >= 10:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Company #{cid} has reached the limit of 10 members per company.",
                )
    else:
        await check_team_seat_limit(org, db)

    # Verify role exists
    role_res = await db.execute(select(Role).where(Role.id == payload.role_id))
    role = role_res.scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role specified.")

    # Privilege escalation guard
    rp_res = await db.execute(select(RolePermission.permission_key).where(RolePermission.role_id == role.id))
    role_perms = rp_res.scalars().all()
    first_cid = payload.company_ids[0] if payload.company_ids else active_company.id
    await validate_can_assign_permissions(user, first_cid, role_perms, db)

    # Generate token
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)

    invitation = Invitation(
        organization_id=org.id,
        company_ids=json.dumps(payload.company_ids),
        role_id=role.id,
        email=payload.email.strip().lower(),
        token=token,
        status="pending",
        invited_by_user_id=user.id,
        expires_at=expires_at,
    )
    db.add(invitation)
    await db.commit()
    await db.refresh(invitation)

    frontend_base = os.getenv("FRONTEND_URL", "http://localhost:5173")
    invite_url = f"{frontend_base}/settings/team?token={token}"

    await log_audit_event(
        db=db,
        action="team.invited",
        resource_type="team",
        organization_id=org.id,
        user_id=user.id,
        user_email=user.email,
        details={"invited_email": payload.email, "role": role.code, "companies": payload.company_ids},
    )

    return TeamInviteResponse(
        id=invitation.id,
        email=invitation.email,
        token=invitation.token,
        role_id=invitation.role_id,
        company_ids=payload.company_ids,
        expires_at=invitation.expires_at,
        invite_url=invite_url,
    )


@router.post(
    "/api/team/accept-invite",
    tags=["Team Management"],
    summary="Accept team invitation token and join organization companies",
)
async def accept_team_invite_endpoint(
    payload: AcceptInviteRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[Dict[str, Any]] = Depends(verify_clerk_token),
):
    inv_res = await db.execute(
        select(Invitation).where(Invitation.token == payload.token.strip(), Invitation.status == "pending")
    )
    invitation = inv_res.scalar_one_or_none()
    if not invitation or invitation.expires_at < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invitation token is invalid or has expired.",
        )

    # Determine user identity
    target_user: Optional[User] = None
    if current_user and current_user.get("email"):
        u_res = await db.execute(select(User).where(User.email == current_user["email"]))
        target_user = u_res.scalar_one_or_none()

    if not target_user:
        u_res = await db.execute(select(User).where(User.email == invitation.email))
        target_user = u_res.scalar_one_or_none()

    if not target_user:
        target_user = User(
            email=invitation.email,
            full_name=invitation.email.split("@")[0].title(),
            country="United States",
            role="team_member",
            current_plan_id="business",
            subscription_status="active",
        )
        db.add(target_user)
        await db.commit()
        await db.refresh(target_user)

    # Add OrganizationMember if not present
    om_res = await db.execute(
        select(OrganizationMember).where(
            OrganizationMember.organization_id == invitation.organization_id,
            OrganizationMember.user_id == target_user.id,
        )
    )
    om = om_res.scalar_one_or_none()
    if not om:
        om = OrganizationMember(
            organization_id=invitation.organization_id,
            user_id=target_user.id,
            is_active=True,
        )
        db.add(om)

    # Add CompanyMemberships
    cids = json.loads(invitation.company_ids)
    for cid in cids:
        cm_res = await db.execute(
            select(CompanyMembership).where(
                CompanyMembership.company_id == cid,
                CompanyMembership.user_id == target_user.id,
            )
        )
        cm = cm_res.scalar_one_or_none()
        if not cm:
            db.add(
                CompanyMembership(
                    company_id=cid,
                    user_id=target_user.id,
                    role_id=invitation.role_id,
                    is_active=True,
                )
            )
        else:
            cm.role_id = invitation.role_id
            cm.is_active = True

    invitation.status = "accepted"
    await db.commit()

    await log_audit_event(
        db=db,
        action="team.invite_accepted",
        resource_type="team",
        organization_id=invitation.organization_id,
        user_id=target_user.id,
        user_email=target_user.email,
        details={"token": invitation.token, "companies": cids},
    )

    return {
        "status": "accepted",
        "user_id": target_user.id,
        "email": target_user.email,
        "organization_id": invitation.organization_id,
    }


@router.delete(
    "/api/team/members/{member_id}",
    tags=["Team Management"],
    summary="Remove a team member from organization",
)
async def remove_team_member_endpoint(
    member_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, active_company = await get_or_create_user_organization(user, db)

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, active_company.id, "member.remove", db)
        if not has_perm:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing 'member.remove' permission.")

    om_res = await db.execute(select(OrganizationMember).where(OrganizationMember.id == member_id))
    member = om_res.scalar_one_or_none()
    if not member or member.organization_id != org.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Team member not found.")

    if member.user_id == org.owner_user_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot remove organization owner.")

    member.is_active = False

    # Deactivate company memberships
    cms_res = await db.execute(
        select(CompanyMembership)
        .join(Company, Company.id == CompanyMembership.company_id)
        .where(
            CompanyMembership.user_id == member.user_id,
            Company.organization_id == org.id,
        )
    )
    for cm in cms_res.scalars().all():
        cm.is_active = False

    await db.commit()

    await log_audit_event(
        db=db,
        action="team.member_removed",
        resource_type="team",
        organization_id=org.id,
        user_id=user.id,
        user_email=user.email,
        details={"removed_user_id": member.user_id},
    )

    return {"status": "removed", "member_id": member_id}


# ============================================================================
# ROLES & PERMISSIONS ENDPOINTS
# ============================================================================
@router.get(
    "/api/roles",
    response_model=RoleListResponse,
    tags=["Roles & Permissions"],
    summary="List default system and custom roles with permissions",
)
async def list_roles_endpoint(
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, _ = await get_or_create_user_organization(user, db)

    roles_res = await db.execute(
        select(Role).where(
            or_(Role.is_system == True, Role.organization_id == org.id)
        ).order_by(Role.is_system.desc(), Role.id.asc())
    )
    roles = roles_res.scalars().all()

    items: List[RoleResponse] = []
    for r in roles:
        rp_res = await db.execute(
            select(RolePermission.permission_key).where(RolePermission.role_id == r.id)
        )
        perms = rp_res.scalars().all()
        items.append(
            RoleResponse(
                id=r.id,
                name=r.name,
                code=r.code,
                description=r.description,
                is_system=r.is_system,
                permissions=list(perms),
            )
        )

    return RoleListResponse(items=items, total_count=len(items))


@router.post(
    "/api/roles",
    response_model=RoleResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Roles & Permissions"],
    summary="Create a custom role with arbitrary permission subsets",
)
async def create_custom_role_endpoint(
    payload: RoleCreateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, active_company = await get_or_create_user_organization(user, db)

    # Entitlement check
    if not has_plan_feature(org.current_plan_id, "custom_roles"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Custom roles require an active SynaptiFi Business subscription ($300/mo).",
        )

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, active_company.id, "role.create", db)
        if not has_perm:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing 'role.create' permission.")

    # Privilege escalation guard
    await validate_can_assign_permissions(user, active_company.id, payload.permissions, db)

    code_slug = f"CUSTOM_{payload.name.upper().replace(' ', '_')}_{int(time.time())}"
    role = Role(
        organization_id=org.id,
        name=payload.name.strip(),
        code=code_slug,
        description=payload.description,
        is_system=False,
    )
    db.add(role)
    await db.commit()
    await db.refresh(role)

    for p in payload.permissions:
        db.add(RolePermission(role_id=role.id, permission_key=p))
    await db.commit()

    await log_audit_event(
        db=db,
        action="role.created",
        resource_type="role",
        organization_id=org.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(role.id),
        details={"name": role.name, "permissions": payload.permissions},
    )

    return RoleResponse(
        id=role.id,
        name=role.name,
        code=role.code,
        description=role.description,
        is_system=False,
        permissions=payload.permissions,
    )


@router.delete(
    "/api/roles/{role_id}",
    tags=["Roles & Permissions"],
    summary="Delete a custom role",
)
async def delete_custom_role_endpoint(
    role_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, active_company = await get_or_create_user_organization(user, db)

    role_res = await db.execute(select(Role).where(Role.id == role_id))
    role = role_res.scalar_one_or_none()
    if not role or role.organization_id != org.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found.")

    if role.is_system:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="System roles cannot be deleted.")

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, active_company.id, "role.delete", db)
        if not has_perm:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing 'role.delete' permission.")

    await db.delete(role)
    await db.commit()

    await log_audit_event(
        db=db,
        action="role.deleted",
        resource_type="role",
        organization_id=org.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(role_id),
    )

    return {"status": "deleted", "role_id": role_id}


@router.get(
    "/api/permissions",
    response_model=PermissionListResponse,
    tags=["Roles & Permissions"],
    summary="List all granular permissions available in the system",
)
async def list_permissions_endpoint():
    return PermissionListResponse(
        items=[
            PermissionResponse(key=p[0], description=p[1], category=p[2])
            for p in ALL_PERMISSIONS
        ]
    )


# ============================================================================
# AUDIT LOGS ENDPOINTS
# ============================================================================
@router.get(
    "/api/audit-logs",
    response_model=AuditLogListResponse,
    tags=["Audit Logs"],
    summary="Retrieve immutable append-only audit trail logs",
)
async def list_audit_logs_endpoint(
    request: Request,
    company_id: Optional[int] = Query(None),
    resource_type: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=1000),
    skip: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    org, active_company = await get_or_create_user_organization(user, db)

    if org.owner_user_id != user.id:
        has_perm = await check_user_permission(user, active_company.id, "audit_log.read", db)
        if not has_perm:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Missing 'audit_log.read' permission.")

    query = select(AuditLog).where(
        or_(AuditLog.organization_id == org.id, AuditLog.company_id == active_company.id)
    )
    if company_id:
        query = query.where(AuditLog.company_id == company_id)
    if resource_type:
        query = query.where(AuditLog.resource_type == resource_type)

    query = query.order_by(AuditLog.id.desc()).offset(skip).limit(limit)
    res = await db.execute(query)
    logs = res.scalars().all()

    return AuditLogListResponse(
        items=[
            AuditLogResponse(
                id=l.id,
                organization_id=l.organization_id,
                company_id=l.company_id,
                user_id=l.user_id,
                user_email=l.user_email,
                action=l.action,
                resource_type=l.resource_type,
                resource_id=l.resource_id,
                details=l.details,
                ip_address=l.ip_address,
                created_at=l.created_at,
            )
            for l in logs
        ],
        total_count=len(logs),
    )


# ============================================================================
# API KEYS & WEBHOOKS ENDPOINTS
# ============================================================================
@router.get(
    "/api/api-keys",
    response_model=List[ApiKeyResponse],
    tags=["API Keys & Webhooks"],
    summary="List API keys for active company",
)
async def list_api_keys_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    active_company = await get_active_company(request, user, db)

    keys_res = await db.execute(
        select(ApiKey).where(ApiKey.company_id == active_company.id, ApiKey.is_active == True)
    )
    return keys_res.scalars().all()


@router.post(
    "/api/api-keys",
    response_model=ApiKeyCreatedResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["API Keys & Webhooks"],
    summary="Create a programmatic API key for external integrations",
)
async def create_api_key_endpoint(
    payload: ApiKeyCreateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    active_company = await get_active_company(request, user, db)

    raw_token = f"syn_live_{secrets.token_hex(24)}"
    prefix = raw_token[:12]
    hashed_token = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    key_record = ApiKey(
        company_id=active_company.id,
        user_id=user.id,
        name=payload.name.strip(),
        key_prefix=prefix,
        hashed_key=hashed_token,
        scopes=payload.scopes or "read,write",
        is_active=True,
    )
    db.add(key_record)
    await db.commit()
    await db.refresh(key_record)

    await log_audit_event(
        db=db,
        action="api_key.created",
        resource_type="api_key",
        company_id=active_company.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(key_record.id),
        details={"name": key_record.name, "prefix": prefix},
    )

    return ApiKeyCreatedResponse(
        id=key_record.id,
        name=key_record.name,
        key_prefix=key_record.key_prefix,
        scopes=key_record.scopes,
        is_active=key_record.is_active,
        created_at=key_record.created_at,
        last_used_at=key_record.last_used_at,
        token=raw_token,
    )


@router.delete(
    "/api/api-keys/{key_id}",
    tags=["API Keys & Webhooks"],
    summary="Revoke an API key",
)
async def revoke_api_key_endpoint(
    key_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    active_company = await get_active_company(request, user, db)

    key_res = await db.execute(
        select(ApiKey).where(ApiKey.id == key_id, ApiKey.company_id == active_company.id)
    )
    key_record = key_res.scalar_one_or_none()
    if not key_record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API key not found.")

    key_record.is_active = False
    await db.commit()

    await log_audit_event(
        db=db,
        action="api_key.revoked",
        resource_type="api_key",
        company_id=active_company.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(key_id),
    )

    return {"status": "revoked", "key_id": key_id}


@router.get(
    "/api/webhooks",
    response_model=List[WebhookResponse],
    tags=["API Keys & Webhooks"],
    summary="List webhook endpoints for active company",
)
async def list_webhooks_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    active_company = await get_active_company(request, user, db)

    wh_res = await db.execute(
        select(WebhookEndpoint).where(
            WebhookEndpoint.company_id == active_company.id,
            WebhookEndpoint.is_active == True,
        )
    )
    return wh_res.scalars().all()


@router.post(
    "/api/webhooks",
    response_model=WebhookResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["API Keys & Webhooks"],
    summary="Register a new webhook subscription endpoint",
)
async def create_webhook_endpoint(
    payload: WebhookCreateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    active_company = await get_active_company(request, user, db)

    secret = f"whsec_{secrets.token_hex(16)}"
    webhook = WebhookEndpoint(
        company_id=active_company.id,
        url=payload.url.strip(),
        secret=secret,
        events=payload.events or "*",
        is_active=True,
    )
    db.add(webhook)
    await db.commit()
    await db.refresh(webhook)

    await log_audit_event(
        db=db,
        action="webhook.created",
        resource_type="webhook",
        company_id=active_company.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(webhook.id),
        details={"url": webhook.url, "events": webhook.events},
    )

    return webhook


@router.delete(
    "/api/webhooks/{webhook_id}",
    tags=["API Keys & Webhooks"],
    summary="Remove a webhook endpoint subscription",
)
async def delete_webhook_endpoint(
    webhook_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    uid = get_user_id(current_user)
    user_res = await db.execute(select(User).where(User.id == uid))
    user = user_res.scalar_one_or_none()
    if not user:
        user_res = await db.execute(select(User).where(User.id == 1))
        user = user_res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    active_company = await get_active_company(request, user, db)

    wh_res = await db.execute(
        select(WebhookEndpoint).where(
            WebhookEndpoint.id == webhook_id,
            WebhookEndpoint.company_id == active_company.id,
        )
    )
    webhook = wh_res.scalar_one_or_none()
    if not webhook:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Webhook endpoint not found.")

    webhook.is_active = False
    await db.commit()

    await log_audit_event(
        db=db,
        action="webhook.deleted",
        resource_type="webhook",
        company_id=active_company.id,
        user_id=user.id,
        user_email=user.email,
        resource_id=str(webhook_id),
    )

    return {"status": "deleted", "webhook_id": webhook_id}


