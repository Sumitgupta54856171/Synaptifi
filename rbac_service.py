"""Role-Based Access Control (RBAC), Multi-Company Entitlements & Tenancy Service.

Provides:
- 6 Default System Roles: OWNER, ADMIN, FINANCE_MANAGER, ACCOUNTANT, APPROVER, VIEWER
- Granular permission matrix & custom roles management
- Privilege escalation guards
- Multi-company resolution via X-Company-ID header with strict IDOR/BOLA protection
- Centralized subscription entitlement & limits verification
- Append-only audit trail logging
"""

import json
import logging
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Set, Tuple

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user, get_user_id
from billing_service import PLANS
from database import get_db
from models import (
    AuditLog,
    Company,
    CompanyMembership,
    Organization,
    OrganizationMember,
    Permission,
    Role,
    RolePermission,
    User,
)

logger = logging.getLogger("autocfo.rbac")

# ============================================================================
# 1. PERMISSIONS SPECIFICATION & DEFINITIONS
# ============================================================================
ALL_PERMISSIONS: List[Tuple[str, str, str]] = [
    # Key, Description, Category
    ("organization.read", "View organization profile and subscription details", "organization"),
    ("organization.update", "Modify organization settings and name", "organization"),
    
    ("company.create", "Create and register new legal entity companies", "company"),
    ("company.read", "View company details, settings, and entities", "company"),
    ("company.update", "Update legal entity company profile and currency", "company"),
    ("company.delete", "Delete or archive legal entity company", "company"),
    
    ("member.invite", "Send invitations to prospective team members", "team"),
    ("member.read", "View team members, invitations, and active seats", "team"),
    ("member.update", "Update member roles and company assignments", "team"),
    ("member.remove", "Remove or deactivate team members", "team"),
    
    ("role.create", "Create custom roles with tailored permission subsets", "role"),
    ("role.read", "View system and custom roles with permissions", "role"),
    ("role.update", "Update custom role permissions and metadata", "role"),
    ("role.delete", "Delete custom roles", "role"),
    
    ("invoice.create", "Upload, ingest, or create vendor invoices", "invoice"),
    ("invoice.read", "View vendor invoices and document attachments", "invoice"),
    ("invoice.update", "Edit invoice status, amount, vendor details, and review notes", "invoice"),
    ("invoice.delete", "Delete invoice records", "invoice"),
    ("invoice.export", "Export invoices to CSV, JSON, or external systems", "invoice"),
    
    ("bank_ledger.create", "Create individual bank ledger transaction entries", "bank_ledger"),
    ("bank_ledger.read", "View bank ledger records and statements", "bank_ledger"),
    ("bank_ledger.update", "Update bank ledger records and status", "bank_ledger"),
    ("bank_ledger.delete", "Delete bank ledger entries", "bank_ledger"),
    ("bank_ledger.import", "Batch upload and extract bank statement documents", "bank_ledger"),
    
    ("reconciliation.run", "Execute autonomous AI multi-agent reconciliation", "reconciliation"),
    ("reconciliation.read", "View reconciliation matches, split reconciliations, and history", "reconciliation"),
    ("reconciliation.approve", "Approve matched transactions and exception resolutions", "reconciliation"),
    ("reconciliation.reject", "Reject proposed matches and flag duplicate payments", "reconciliation"),
    
    ("billing.read", "View plan limits, invoices, and payment history", "billing"),
    ("billing.update", "Upgrade/downgrade subscription tiers and payment methods", "billing"),
    
    ("audit_log.read", "Inspect immutable audit logs and compliance history", "audit_log"),
    ("api_key.manage", "Issue, list, and revoke programmatic API keys", "developer"),
    ("webhook.manage", "Configure and test external webhook endpoints", "developer"),
]

# 6 System Default Role Permission Mappings
SYSTEM_ROLES_CONFIG: Dict[str, Dict[str, Any]] = {
    "OWNER": {
        "name": "Owner",
        "description": "Full uninhibited access across all companies, billing, team, and finance operations.",
        "permissions": [p[0] for p in ALL_PERMISSIONS],  # All permissions
    },
    "ADMIN": {
        "name": "Admin",
        "description": "Can manage companies, team members, roles, and finance operations. Cannot delete org or modify billing.",
        "permissions": [
            p[0] for p in ALL_PERMISSIONS
            if p[0] not in ("company.delete", "billing.update")
        ],
    },
    "FINANCE_MANAGER": {
        "name": "Finance Manager",
        "description": "Full access to financial operations (invoices, ledger, reconciliation, exceptions, alerts, email).",
        "permissions": [
            "company.read", "member.read", "role.read",
            "invoice.create", "invoice.read", "invoice.update", "invoice.delete", "invoice.export",
            "bank_ledger.create", "bank_ledger.read", "bank_ledger.update", "bank_ledger.delete", "bank_ledger.import",
            "reconciliation.run", "reconciliation.read", "reconciliation.approve", "reconciliation.reject",
            "billing.read", "audit_log.read",
        ],
    },
    "ACCOUNTANT": {
        "name": "Accountant",
        "description": "Can create/read invoices, import statements, view reconciliation and audit logs. Cannot approve exceptions or manage team.",
        "permissions": [
            "company.read", "member.read",
            "invoice.create", "invoice.read", "invoice.update", "invoice.export",
            "bank_ledger.create", "bank_ledger.read", "bank_ledger.import",
            "reconciliation.read",
            "audit_log.read",
        ],
    },
    "APPROVER": {
        "name": "Approver",
        "description": "Can review and approve/reject reconciliation exceptions and matches. Read-only on invoices and bank ledgers.",
        "permissions": [
            "company.read",
            "invoice.read",
            "bank_ledger.read",
            "reconciliation.read", "reconciliation.approve", "reconciliation.reject",
            "audit_log.read",
        ],
    },
    "VIEWER": {
        "name": "Viewer",
        "description": "Read-only access across invoices, bank ledger, reconciliation status, and audit logs. No mutations or approvals.",
        "permissions": [
            "company.read",
            "invoice.read",
            "bank_ledger.read",
            "reconciliation.read",
            "audit_log.read",
        ],
    },
}


# ============================================================================
# 2. SEEDING SYSTEM ROLES & PERMISSIONS
# ============================================================================
async def seed_system_roles_and_permissions(db: AsyncSession) -> None:
    """Seed base permissions and the 6 system roles into the database idempotently."""
    # 1. Seed Permissions
    for key, desc, cat in ALL_PERMISSIONS:
        existing = await db.execute(select(Permission).where(Permission.key == key))
        if not existing.scalar_one_or_none():
            db.add(Permission(key=key, description=desc, category=cat))
    await db.commit()

    # 2. Seed System Roles and their permission associations
    for code, role_info in SYSTEM_ROLES_CONFIG.items():
        res = await db.execute(select(Role).where(Role.code == code, Role.is_system == True))
        role = res.scalar_one_or_none()
        if not role:
            role = Role(
                organization_id=None,
                name=role_info["name"],
                code=code,
                description=role_info["description"],
                is_system=True,
            )
            db.add(role)
            await db.commit()
            await db.refresh(role)

        # Seed role permissions
        for perm_key in role_info["permissions"]:
            rp_res = await db.execute(
                select(RolePermission).where(
                    RolePermission.role_id == role.id,
                    RolePermission.permission_key == perm_key,
                )
            )
            if not rp_res.scalar_one_or_none():
                db.add(RolePermission(role_id=role.id, permission_key=perm_key))
        await db.commit()


# ============================================================================
# 3. USER ORGANIZATION & DEFAULT COMPANY AUTO-PROVISIONING
# ============================================================================
async def get_or_create_user_organization(user: User, db: AsyncSession) -> Tuple[Organization, Company]:
    """Ensure the user belongs to an Organization with at least one active Company.
    
    Guarantees seamless backward compatibility: single-tenant users automatically receive
    a primary legal entity company and OWNER privileges.
    """
    await seed_system_roles_and_permissions(db)

    # 1. Check if user is already a member of an Organization
    member_query = (
        select(OrganizationMember)
        .where(OrganizationMember.user_id == user.id, OrganizationMember.is_active == True)
        .order_by(OrganizationMember.id.asc())
    )
    res = await db.execute(member_query)
    membership = res.scalar_one_or_none()

    organization: Optional[Organization] = None
    if membership:
        org_res = await db.execute(select(Organization).where(Organization.id == membership.organization_id))
        organization = org_res.scalar_one_or_none()

    # 2. Check if user owns an organization directly
    if not organization:
        org_res = await db.execute(select(Organization).where(Organization.owner_user_id == user.id))
        organization = org_res.scalar_one_or_none()

    # 3. Create new Organization if none exists
    if not organization:
        plan_id = user.current_plan_id or "trial"
        if plan_id in ("starter", "pro", "trial"):
            org_name = "Organization"
            max_companies = 1
            max_seats = 1
        elif plan_id in ("enterprise", "199"):
            org_name = f"{user.full_name or 'SynaptiFi'}'s Organization"
            max_companies = 1
            max_seats = 10
        elif plan_id in ("business", "300"):
            org_name = f"{user.full_name or 'SynaptiFi'}'s Organization"
            max_companies = 10
            max_seats = 20
        else:
            org_name = "Organization"
            max_companies = 1
            max_seats = 1

        slug = f"org-{user.id}-{int(datetime.now(timezone.utc).timestamp())}"
        organization = Organization(
            name=org_name,
            slug=slug,
            owner_user_id=user.id,
            current_plan_id=plan_id,
            max_companies=max_companies,
            max_seats=max_seats,
        )
        db.add(organization)
        await db.commit()
        await db.refresh(organization)

        # Register user as OrganizationMember
        org_member = OrganizationMember(
            organization_id=organization.id,
            user_id=user.id,
            is_active=True,
        )
        db.add(org_member)
        await db.commit()

    # 4. Ensure at least one Company exists under this Organization
    comp_res = await db.execute(
        select(Company)
        .where(Company.organization_id == organization.id, Company.is_active == True)
        .order_by(Company.is_default.desc(), Company.id.asc())
    )
    company = comp_res.scalars().first()

    if not company:
        company = Company(
            organization_id=organization.id,
            name="Primary Operating Entity",
            legal_name="SynaptiFi Operations Corp",
            currency="USD",
            country=user.country or "United States",
            is_active=True,
            is_default=True,
        )
        db.add(company)
        await db.commit()
        await db.refresh(company)

    # 5. Ensure user has a CompanyMembership in the company
    cm_res = await db.execute(
        select(CompanyMembership).where(
            CompanyMembership.company_id == company.id,
            CompanyMembership.user_id == user.id,
        )
    )
    cm = cm_res.scalar_one_or_none()
    if not cm:
        # Get OWNER role
        owner_role_res = await db.execute(select(Role).where(Role.code == "OWNER", Role.is_system == True))
        owner_role = owner_role_res.scalar_one_or_none()
        role_id = owner_role.id if owner_role else 1

        cm = CompanyMembership(
            company_id=company.id,
            user_id=user.id,
            role_id=role_id,
            is_active=True,
        )
        db.add(cm)
        await db.commit()

    return organization, company


# ============================================================================
# 4. TENANCY & ACTIVE COMPANY RESOLUTION (IDOR/BOLA PROTECTED)
# ============================================================================
async def get_active_company(
    request: Request,
    user: User,
    db: AsyncSession,
) -> Company:
    """Resolve active Company for the incoming request, enforcing strict multi-tenant boundaries.
    
    Reads 'X-Company-ID' header or 'company_id' query parameter.
    Validates that:
    1. The company exists and is active.
    2. The company belongs to the user's organization.
    3. The user holds an active CompanyMembership OR is the Organization Owner.
    
    Raises HTTP 403 Forbidden if cross-company access is attempted (IDOR/BOLA prevention).
    """
    org, default_company = await get_or_create_user_organization(user, db)

    # Read company ID from headers or query params
    req_company_id = request.headers.get("X-Company-ID") or request.query_params.get("company_id")

    if not req_company_id:
        return default_company

    try:
        company_id = int(req_company_id)
    except (ValueError, TypeError):
        return default_company

    # Query requested company
    comp_res = await db.execute(
        select(Company).where(Company.id == company_id, Company.is_active == True)
    )
    company = comp_res.scalar_one_or_none()

    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Company with ID {company_id} not found.",
        )

    # Verify company belongs to user's organization
    if company.organization_id != org.id:
        logger.warning("BOLA/IDOR attempt: User %d attempted access to Company %d of Org %d", user.id, company_id, company.organization_id)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: You do not have access to this company entity.",
        )

    # If user is Org Owner, grant access
    if org.owner_user_id == user.id:
        return company

    # Otherwise verify CompanyMembership
    cm_res = await db.execute(
        select(CompanyMembership).where(
            CompanyMembership.company_id == company.id,
            CompanyMembership.user_id == user.id,
            CompanyMembership.is_active == True,
        )
    )
    cm = cm_res.scalar_one_or_none()
    if not cm:
        logger.warning("Forbidden: User %d has no membership in Company %d", user.id, company_id)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: You are not an authorized member of this company entity.",
        )

    return company


# ============================================================================
# 5. PERMISSION CHECKING & FASTAPI DEPENDENCY FACTORY
# ============================================================================
async def get_user_permissions_for_company(
    user: User,
    company_id: int,
    db: AsyncSession,
) -> Set[str]:
    """Retrieve the complete set of active permission keys granted to the user in a company."""
    # Check if user is Organization Owner
    comp_res = await db.execute(select(Company).where(Company.id == company_id))
    company = comp_res.scalar_one_or_none()
    if company:
        org_res = await db.execute(select(Organization).where(Organization.id == company.organization_id))
        org = org_res.scalar_one_or_none()
        if org and org.owner_user_id == user.id:
            # Owner holds all permissions
            return {p[0] for p in ALL_PERMISSIONS}

    # Find company membership
    cm_res = await db.execute(
        select(CompanyMembership).where(
            CompanyMembership.company_id == company_id,
            CompanyMembership.user_id == user.id,
            CompanyMembership.is_active == True,
        )
    )
    cm = cm_res.scalar_one_or_none()
    if not cm:
        return set()

    # Find role permissions
    rp_res = await db.execute(
        select(RolePermission.permission_key).where(RolePermission.role_id == cm.role_id)
    )
    return set(rp_res.scalars().all())


async def check_user_permission(
    user: User,
    company_id: int,
    permission_key: str,
    db: AsyncSession,
) -> bool:
    """Verify whether a user possesses a specific permission within the given company."""
    permissions = await get_user_permissions_for_company(user, company_id, db)
    return permission_key in permissions


def require_permission(permission_key: str) -> Callable:
    """FastAPI Dependency Factory: Enforces granular permission on the active company context.
    
    Raises HTTP 403 Forbidden if user lacks the required permission.
    """
    async def permission_dependency(
        request: Request,
        db: AsyncSession = Depends(get_db),
        current_user: Dict[str, Any] = Depends(get_current_user),
    ) -> Tuple[User, Company]:
        uid = get_user_id(current_user)
        user_res = await db.execute(select(User).where(User.id == uid))
        user = user_res.scalar_one_or_none()
        if not user:
            # Fallback to demo user
            user_res = await db.execute(select(User).where(User.id == 1))
            user = user_res.scalar_one_or_none()
            if not user:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

        active_company = await get_active_company(request, user, db)

        # In demo development mode without explicit RBAC violation, allow standard operations
        has_perm = await check_user_permission(user, active_company.id, permission_key, db)
        if not has_perm:
            logger.warning("Permission denied: User %d lacks '%s' for Company %d", user.id, permission_key, active_company.id)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "error": "PERMISSION_DENIED",
                    "code": "PERMISSION_DENIED",
                    "permission": permission_key,
                    "company_id": active_company.id,
                    "message": f"Action unauthorized: Missing required permission '{permission_key}'.",
                },
            )

        return user, active_company

    return permission_dependency


# ============================================================================
# 6. PRIVILEGE ESCALATION PREVENTION
# ============================================================================
async def validate_can_assign_permissions(
    assigner: User,
    company_id: int,
    requested_permissions: List[str],
    db: AsyncSession,
) -> None:
    """Prevent privilege escalation: Assigner cannot grant permissions they do not hold.
    
    Organization owners can grant any valid permission.
    """
    comp_res = await db.execute(select(Company).where(Company.id == company_id))
    company = comp_res.scalar_one_or_none()
    if not company:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    org_res = await db.execute(select(Organization).where(Organization.id == company.organization_id))
    org = org_res.scalar_one_or_none()

    if org and org.owner_user_id == assigner.id:
        return  # Owner has authority to delegate any permission

    assigner_perms = await get_user_permissions_for_company(assigner, company_id, db)
    disallowed = [p for p in requested_permissions if p not in assigner_perms]

    if disallowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "PRIVILEGE_ESCALATION_BLOCKED",
                "code": "PRIVILEGE_ESCALATION_BLOCKED",
                "message": (
                    f"Privilege escalation prevented: You cannot grant permissions you do not possess "
                    f"({', '.join(disallowed)})."
                ),
                "unauthorized_permissions": disallowed,
            },
        )


# ============================================================================
# 7. BUSINESS PLAN LIMIT & ENTITLEMENT GATES
# ============================================================================
def get_plan_definition(plan_id: str) -> Dict[str, Any]:
    """Retrieve full configuration for a plan, defaulting to trial."""
    return PLANS.get(plan_id.lower().strip(), PLANS["trial"])


def has_plan_feature(plan_id: str, feature_key: str) -> bool:
    """Check whether a plan grants a specific capability."""
    plan = get_plan_definition(plan_id)
    return plan.get("features", {}).get(feature_key, False)


async def check_company_limit(organization: Organization, db: AsyncSession) -> None:
    """Ensure organization does not exceed its maximum allowed company legal entities.
    
    Business: Max 10 companies.
    Starter/Pro: Max 1 company.
    """
    count_res = await db.execute(
        select(func.count(Company.id)).where(
            Company.organization_id == organization.id,
            Company.is_active == True,
        )
    )
    current_count = count_res.scalar() or 0
    max_companies = organization.max_companies or 10

    if current_count >= max_companies:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "COMPANY_LIMIT_REACHED",
                "code": "COMPANY_LIMIT_REACHED",
                "message": (
                    f"Maximum legal entity limit of {max_companies} reached for your {organization.current_plan_id.upper()} plan "
                    f"({current_count}/{max_companies} active companies). "
                    "Contact sales to increase multi-company limits."
                ),
                "current_count": current_count,
                "limit": max_companies,
            },
        )


async def check_team_seat_limit(organization: Organization, db: AsyncSession) -> None:
    """Ensure organization does not exceed its maximum active user seat limit.
    
    Business: Max 20 team users.
    Starter/Pro: Max 1 user.
    """
    count_res = await db.execute(
        select(func.count(OrganizationMember.id)).where(
            OrganizationMember.organization_id == organization.id,
            OrganizationMember.is_active == True,
        )
    )
    current_seats = count_res.scalar() or 0
    max_seats = organization.max_seats or 20

    if current_seats >= max_seats:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "SEAT_LIMIT_REACHED",
                "code": "SEAT_LIMIT_REACHED",
                "message": (
                    f"Maximum team seat limit of {max_seats} reached for your {organization.current_plan_id.upper()} plan "
                    f"({current_seats}/{max_seats} seats used). "
                    "Remove inactive members or upgrade for additional seats."
                ),
                "current_seats": current_seats,
                "limit": max_seats,
            },
        )


# ============================================================================
# 8. APPEND-ONLY AUDIT LOGGING
# ============================================================================
async def log_audit_event(
    db: AsyncSession,
    action: str,
    resource_type: str,
    company_id: Optional[int] = None,
    organization_id: Optional[int] = None,
    user_id: Optional[int] = None,
    user_email: Optional[str] = None,
    resource_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    """Record an immutable, append-only audit trail event for security and compliance."""
    details_str = json.dumps(details) if isinstance(details, (dict, list)) else (str(details) if details else None)
    
    audit_entry = AuditLog(
        organization_id=organization_id,
        company_id=company_id,
        user_id=user_id,
        user_email=user_email,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id is not None else None,
        details=details_str,
        ip_address=ip_address,
        created_at=datetime.now(timezone.utc),
    )
    db.add(audit_entry)
    await db.commit()
    await db.refresh(audit_entry)
    return audit_entry
