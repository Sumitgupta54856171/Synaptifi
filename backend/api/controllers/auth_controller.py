"""backend/api/controllers/auth_controller.py - Native & OAuth 2.0 authentication endpoints."""

import logging
import os
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.auth import (
    create_access_token,
    get_current_user,
    get_user_id,
    hash_password,
    verify_clerk_token,
    verify_password,
)
from backend.services.billing_service import get_or_initialize_user_usage
from backend.db.database import get_db
from backend.db.models import Company, CompanyMembership, Organization, OrganizationMember, Role, User
from backend.services.rbac_service import get_or_create_user_organization
from backend.api.schemas import (
    AuthTokenResponse,
    MemberLoginRequest,
    OAuthConfigResponse,
    OAuthExchangeRequest,
    OAuthLoginRequest,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from backend.core.rate_limiter import AUTH_RATE_LIMIT, limiter

logger = logging.getLogger('autocfo.controllers.auth')

router = APIRouter(tags=['Authentication'])

# ---------------------------------------------------------
# Authentication Endpoints (Native Auth & OAuth)
# ---------------------------------------------------------
@router.post(
    "/api/auth/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Authentication"],
    summary="Register a new user account with country, plan, and role provisioning",
)
@limiter.limit(AUTH_RATE_LIMIT)
async def register_user(
    request: Request,
    payload: UserRegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    """Register a new user account with email, password, full name, country, and plan-specific role."""
    clean_email = payload.email.lower().strip()
    clean_name = payload.full_name.strip()
    clean_country = payload.country.strip() or "United States"

    # Check if user already exists
    existing_stmt = select(User).where(func.lower(User.email) == clean_email)
    existing_res = await db.execute(existing_stmt)
    if existing_res.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists. Please sign in instead.",
        )

    # Determine plan and role per user requirements:
    # $15 (starter) & $49 (pro): role = "individual", default org name = "Organization", 1 company, 1 seat
    # $199 (enterprise): role = "admin", single organization, up to 10 members
    # $300 (business): role = "owner", up to 10 companies, 10 members per company
    req_plan = (payload.plan_id or "starter").lower().strip()
    if req_plan in ("starter", "15", "plan_15"):
        plan_id = "starter"
        assigned_role = "individual"
        org_name = "Organization"
        max_companies = 1
        max_seats = 1
    elif req_plan in ("pro", "49", "plan_49"):
        plan_id = "pro"
        assigned_role = "individual"
        org_name = "Organization"
        max_companies = 1
        max_seats = 1
    elif req_plan in ("enterprise", "199", "plan_199"):
        plan_id = "enterprise"
        assigned_role = "admin"
        org_name = payload.organization_name.strip() if payload.organization_name and payload.organization_name.strip() else f"{clean_name}'s Organization"
        max_companies = 1
        max_seats = 10
    elif req_plan in ("business", "300", "plan_300"):
        plan_id = "business"
        assigned_role = "owner"
        org_name = payload.organization_name.strip() if payload.organization_name and payload.organization_name.strip() else f"{clean_name}'s Organization"
        max_companies = 10
        max_seats = 20
    else:
        plan_id = "starter"
        assigned_role = "individual"
        org_name = "Organization"
        max_companies = 1
        max_seats = 1

    # Hash password securely using PBKDF2-HMAC-SHA256
    hashed = hash_password(payload.password)

    new_user = User(
        email=clean_email,
        hashed_password=hashed,
        full_name=clean_name,
        country=clean_country,
        auth_provider="local",
        role=assigned_role,
        current_plan_id=plan_id,
        subscription_status="active",
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    # Provision Organization
    slug = f"org-{new_user.id}-{int(datetime.now(timezone.utc).timestamp())}"
    org = Organization(
        name=org_name,
        slug=slug,
        owner_user_id=new_user.id,
        current_plan_id=plan_id,
        max_companies=max_companies,
        max_seats=max_seats,
    )
    db.add(org)
    await db.commit()
    await db.refresh(org)

    # Register as OrganizationMember
    org_member = OrganizationMember(
        organization_id=org.id,
        user_id=new_user.id,
        is_active=True,
    )
    db.add(org_member)

    # Provision primary Company
    company = Company(
        organization_id=org.id,
        name="Primary Operating Entity" if plan_id in ("starter", "pro") else f"{org_name} HQ",
        legal_name=f"{org_name} Operations",
        currency="USD",
        country=clean_country,
        is_active=True,
        is_default=True,
    )
    db.add(company)
    await db.commit()
    await db.refresh(company)

    # Assign OWNER / ADMIN role in CompanyMembership
    role_code = "OWNER" if assigned_role == "owner" else ("ADMIN" if assigned_role == "admin" else "VIEWER")
    role_res = await db.execute(select(Role).where(Role.code == role_code, Role.is_system == True))
    role_obj = role_res.scalar_one_or_none()
    if not role_obj:
        role_res2 = await db.execute(select(Role).where(Role.code == "OWNER"))
        role_obj = role_res2.scalar_one_or_none()

    cm = CompanyMembership(
        company_id=company.id,
        user_id=new_user.id,
        role_id=role_obj.id if role_obj else 1,
        is_active=True,
    )
    db.add(cm)
    await db.commit()

    token = create_access_token({
        "sub": str(new_user.id),
        "user_id": new_user.id,
        "email": new_user.email,
        "full_name": new_user.full_name,
        "country": new_user.country,
        "role": new_user.role,
        "current_plan_id": new_user.current_plan_id,
        "organization_id": org.id,
        "organization_name": org.name,
        "company_id": company.id,
        "auth_provider": new_user.auth_provider,
    })

    user_resp = UserResponse(
        id=new_user.id,
        email=new_user.email,
        full_name=new_user.full_name,
        country=new_user.country,
        auth_provider=new_user.auth_provider,
        role=new_user.role,
        current_plan_id=new_user.current_plan_id,
        organization_id=org.id,
        organization_name=org.name,
        created_at=new_user.created_at,
    )

    logger.info("User registered: id=%d email='%s' plan='%s' role='%s' org='%s'", new_user.id, new_user.email, plan_id, assigned_role, org.name)
    return AuthTokenResponse(
        access_token=token,
        token_type="bearer",
        user=user_resp,
    )


@router.post(
    "/api/auth/login",
    response_model=AuthTokenResponse,
    tags=["Authentication"],
    summary="User sign-in with email and password",
)
@limiter.limit(AUTH_RATE_LIMIT)
async def login_user(
    request: Request,
    payload: UserLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    """Authenticate user with email and password and issue a JWT access token."""
    clean_email = payload.email.lower().strip()
    stmt = select(User).where(func.lower(User.email) == clean_email)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()

    if not user or not user.hashed_password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    # Look up organization if any
    org_stmt = (
        select(Organization)
        .join(OrganizationMember, OrganizationMember.organization_id == Organization.id)
        .where(OrganizationMember.user_id == user.id, OrganizationMember.is_active == True)
        .order_by(Organization.id.asc())
    )
    org_res = await db.execute(org_stmt)
    org = org_res.scalar_one_or_none()
    if not org:
        org_res2 = await db.execute(select(Organization).where(Organization.owner_user_id == user.id))
        org = org_res2.scalar_one_or_none()

    token = create_access_token({
        "sub": str(user.id),
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "country": user.country,
        "role": user.role,
        "current_plan_id": user.current_plan_id,
        "organization_id": org.id if org else None,
        "organization_name": org.name if org else None,
        "auth_provider": user.auth_provider,
    })

    user_resp = UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        country=user.country,
        auth_provider=user.auth_provider,
        role=user.role,
        current_plan_id=user.current_plan_id,
        organization_id=org.id if org else None,
        organization_name=org.name if org else None,
        created_at=user.created_at or datetime.now(timezone.utc),
    )

    logger.info("User authenticated: id=%d email='%s' role='%s'", user.id, user.email, user.role)
    return AuthTokenResponse(
        access_token=token,
        token_type="bearer",
        user=user_resp,
    )


@router.post(
    "/api/auth/member-login",
    response_model=AuthTokenResponse,
    tags=["Authentication"],
    summary="Organization Member sign-in with Organization ID, email, and password",
)
@limiter.limit(AUTH_RATE_LIMIT)
async def member_login(
    request: Request,
    payload: MemberLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    """Authenticate an Organization team member using their Organization ID, email, and password."""
    clean_org = payload.organization_id.strip()
    clean_email = payload.email.lower().strip()

    # 1. Lookup Organization by ID, slug, or name
    org = None
    if clean_org.isdigit():
        org_res = await db.execute(select(Organization).where(Organization.id == int(clean_org)))
        org = org_res.scalar_one_or_none()
    if not org:
        org_res = await db.execute(
            select(Organization).where(
                or_(
                    func.lower(Organization.slug) == clean_org.lower(),
                    func.lower(Organization.name) == clean_org.lower(),
                )
            )
        )
        org = org_res.scalar_one_or_none()

    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Organization '{clean_org}' not found. Please verify your Organization ID or Code.",
        )

    # 2. Lookup User
    u_res = await db.execute(select(User).where(func.lower(User.email) == clean_email))
    user = u_res.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password for this organization.",
        )

    # If user was invited and hasn't set password, allow setting it upon first login
    if not user.hashed_password:
        if len(payload.password) < 6:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please choose a password with at least 6 characters.",
            )
        user.hashed_password = hash_password(payload.password)
        await db.commit()
        await db.refresh(user)
    elif not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password for this organization.",
        )

    # 3. Verify membership in this Organization
    om_res = await db.execute(
        select(OrganizationMember).where(
            OrganizationMember.organization_id == org.id,
            OrganizationMember.user_id == user.id,
            OrganizationMember.is_active == True,
        )
    )
    om = om_res.scalar_one_or_none()

    if not om and org.owner_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"User '{clean_email}' is not an active member of Organization #{org.id} ({org.name}). Please contact your administrator.",
        )

    # 4. Resolve primary or default company for this member
    cm_res = await db.execute(
        select(CompanyMembership)
        .join(Company, Company.id == CompanyMembership.company_id)
        .where(
            Company.organization_id == org.id,
            CompanyMembership.user_id == user.id,
            CompanyMembership.is_active == True,
        )
        .order_by(Company.is_default.desc(), Company.id.asc())
    )
    cm = cm_res.scalars().first()
    active_cid = cm.company_id if cm else None

    # Issue JWT
    token = create_access_token({
        "sub": str(user.id),
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "country": user.country,
        "role": user.role,
        "current_plan_id": org.current_plan_id,
        "organization_id": org.id,
        "organization_name": org.name,
        "company_id": active_cid,
        "is_member_session": True,
        "auth_provider": user.auth_provider,
    })

    user_resp = UserResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        country=user.country,
        auth_provider=user.auth_provider,
        role=user.role,
        current_plan_id=org.current_plan_id,
        organization_id=org.id,
        organization_name=org.name,
        created_at=user.created_at or datetime.now(timezone.utc),
    )

    logger.info("Organization member sign-in: user_id=%d email='%s' org_id=%d", user.id, user.email, org.id)
    return AuthTokenResponse(
        access_token=token,
        token_type="bearer",
        user=user_resp,
    )


# ---------------------------------------------------------
# OAuth 2.0 Providers Configuration (Google & GitHub)
# ---------------------------------------------------------
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID", "").strip()
GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET", "").strip()
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://127.0.0.1:5173").rstrip("/")


@router.get(
    "/api/auth/oauth/config",
    response_model=OAuthConfigResponse,
    tags=["Authentication"],
    summary="Get OAuth provider status and configuration",
)
async def get_oauth_config():
    """Returns availability status and public client IDs for Google and GitHub OAuth."""
    return OAuthConfigResponse(
        google={
            "configured": bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET),
            "client_id": GOOGLE_CLIENT_ID if GOOGLE_CLIENT_ID else None,
            "login_url": "/api/auth/google/login",
        },
        github={
            "configured": bool(GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET),
            "client_id": GITHUB_CLIENT_ID if GITHUB_CLIENT_ID else None,
            "login_url": "/api/auth/github/login",
        },
    )


# ---------------------------------------------------------
# Google OAuth 2.0 Flow
# ---------------------------------------------------------
@router.get(
    "/api/auth/google/login",
    tags=["Authentication"],
    summary="Initiate Google OAuth 2.0 redirect flow",
)
async def google_login(
    request: Request,
    redirect_to: Optional[str] = Query(None, description="Target frontend URL after auth"),
):
    """Redirects the user to Google's consent screen for authentication."""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GOOGLE_CLIENT_ID is not configured in .env",
        )

    host = str(request.base_url).rstrip("/")
    redirect_uri = f"{host}/api/auth/google/callback"
    target_frontend = redirect_to or request.headers.get("referer") or FRONTEND_URL
    if target_frontend.endswith("/"):
        target_frontend = target_frontend[:-1]

    google_auth_url = (
        f"https://accounts.google.com/o/oauth2/v2/auth"
        f"?client_id={GOOGLE_CLIENT_ID}"
        f"&redirect_uri={redirect_uri}"
        f"&response_type=code"
        f"&scope=openid%20email%20profile"
        f"&access_type=offline"
        f"&prompt=select_account"
        f"&state={target_frontend}"
    )
    return RedirectResponse(url=google_auth_url)


@router.get(
    "/api/auth/google/callback",
    tags=["Authentication"],
    summary="Google OAuth 2.0 callback handler",
)
async def google_callback(
    request: Request,
    code: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """Handles callback from Google OAuth, exchanges authorization code,
    provisions or loads user, and redirects to frontend with JWT token.
    """
    target_frontend = state if (state and state.startswith("http")) else FRONTEND_URL
    if target_frontend.endswith("/"):
        target_frontend = target_frontend[:-1]

    if error:
        logger.warning("Google OAuth error: %s", error)
        return RedirectResponse(url=f"{target_frontend}/?error={error}")

    if not code:
        return RedirectResponse(url=f"{target_frontend}/?error=no_authorization_code")

    host = str(request.base_url).rstrip("/")
    redirect_uri = f"{host}/api/auth/google/callback"

    token_url = "https://oauth2.googleapis.com/token"
    token_data = {
        "code": code,
        "client_id": GOOGLE_CLIENT_ID,
        "client_secret": GOOGLE_CLIENT_SECRET,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_res = await client.post(token_url, data=token_data)
            if token_res.status_code != 200:
                logger.error("Google token exchange failed: %s %s", token_res.status_code, token_res.text)
                return RedirectResponse(url=f"{target_frontend}/?error=google_token_exchange_failed")

            token_json = token_res.json()
            access_token = token_json.get("access_token")

            userinfo_res = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if userinfo_res.status_code != 200:
                logger.error("Failed to fetch Google userinfo: %s", userinfo_res.text)
                return RedirectResponse(url=f"{target_frontend}/?error=failed_to_fetch_google_user")

            profile = userinfo_res.json()
    except Exception as exc:
        logger.error("Google OAuth communication failure: %s", exc, exc_info=True)
        return RedirectResponse(url=f"{target_frontend}/?error=google_oauth_network_error")

    clean_email = profile.get("email", "").lower().strip()
    if not clean_email:
        return RedirectResponse(url=f"{target_frontend}/?error=no_email_returned_by_google")

    full_name = profile.get("name") or profile.get("given_name") or clean_email.split("@")[0]
    avatar_url = profile.get("picture")

    stmt = select(User).where(func.lower(User.email) == clean_email)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()

    if user:
        if avatar_url and not user.avatar_url:
            user.avatar_url = avatar_url
        if user.auth_provider != "google":
            user.auth_provider = "google"
        await db.commit()
        await db.refresh(user)
    else:
        user = User(
            email=clean_email,
            hashed_password=None,
            full_name=full_name,
            country="United States",
            auth_provider="google",
            avatar_url=avatar_url,
            role="cfo_admin",
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    token = create_access_token({
        "sub": str(user.id),
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "country": user.country,
        "role": user.role,
        "auth_provider": "google",
    })

    logger.info("Google OAuth login successful: email='%s' id=%d", user.email, user.id)
    return RedirectResponse(url=f"{target_frontend}/?token={token}")


@router.post(
    "/api/auth/google/exchange",
    response_model=AuthTokenResponse,
    tags=["Authentication"],
    summary="Exchange Google authorization code directly (SPA mode)",
)
async def google_exchange(
    payload: OAuthExchangeRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Directly exchanges a Google authorization code obtained by frontend."""
    if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Google OAuth credentials are not fully configured in .env",
        )

    host = str(request.base_url).rstrip("/")
    redirect_uri = payload.redirect_uri or f"{host}/api/auth/google/callback"

    token_url = "https://oauth2.googleapis.com/token"
    token_data = {
        "code": payload.code,
        "client_id": GOOGLE_CLIENT_ID,
        "client_secret": GOOGLE_CLIENT_SECRET,
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_res = await client.post(token_url, data=token_data)
        if token_res.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Google code exchange failed: {token_res.text}",
            )
        token_json = token_res.json()
        access_token = token_json.get("access_token")

        userinfo_res = await client.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if userinfo_res.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to retrieve profile from Google",
            )
        profile = userinfo_res.json()

    clean_email = profile.get("email", "").lower().strip()
    if not clean_email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No email returned by Google")

    full_name = profile.get("name") or profile.get("given_name") or clean_email.split("@")[0]
    avatar_url = profile.get("picture")

    stmt = select(User).where(func.lower(User.email) == clean_email)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()

    if user:
        if avatar_url and not user.avatar_url:
            user.avatar_url = avatar_url
        if payload.country and user.country in ("United States", "", None):
            user.country = payload.country
        await db.commit()
        await db.refresh(user)
    else:
        user = User(
            email=clean_email,
            hashed_password=None,
            full_name=full_name,
            country=payload.country or "United States",
            auth_provider="google",
            avatar_url=avatar_url,
            role="cfo_admin",
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    token = create_access_token({
        "sub": str(user.id),
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "country": user.country,
        "role": user.role,
        "auth_provider": "google",
    })

    return AuthTokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


# ---------------------------------------------------------
# GitHub OAuth 2.0 Flow
# ---------------------------------------------------------
@router.get(
    "/api/auth/github/login",
    tags=["Authentication"],
    summary="Initiate GitHub OAuth 2.0 redirect flow",
)
async def github_login(
    request: Request,
    redirect_to: Optional[str] = Query(None, description="Target frontend URL after auth"),
):
    """Redirects the user to GitHub's authorization screen."""
    if not GITHUB_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GITHUB_CLIENT_ID is not configured in .env",
        )

    host = str(request.base_url).rstrip("/")
    redirect_uri = f"{host}/api/auth/github/callback"
    target_frontend = redirect_to or request.headers.get("referer") or FRONTEND_URL
    if target_frontend.endswith("/"):
        target_frontend = target_frontend[:-1]

    github_auth_url = (
        f"https://github.com/login/oauth/authorize"
        f"?client_id={GITHUB_CLIENT_ID}"
        f"&redirect_uri={redirect_uri}"
        f"&scope=read:user%20user:email"
        f"&state={target_frontend}"
    )
    return RedirectResponse(url=github_auth_url)


@router.get(
    "/api/auth/github/callback",
    tags=["Authentication"],
    summary="GitHub OAuth 2.0 callback handler",
)
async def github_callback(
    request: Request,
    code: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """Handles callback from GitHub OAuth, exchanges authorization code,
    provisions or loads user, and redirects to frontend with JWT token.
    """
    target_frontend = state if (state and state.startswith("http")) else FRONTEND_URL
    if target_frontend.endswith("/"):
        target_frontend = target_frontend[:-1]

    if error:
        logger.warning("GitHub OAuth error: %s", error)
        return RedirectResponse(url=f"{target_frontend}/?error={error}")

    if not code:
        return RedirectResponse(url=f"{target_frontend}/?error=no_authorization_code")

    host = str(request.base_url).rstrip("/")
    redirect_uri = f"{host}/api/auth/github/callback"

    token_url = "https://github.com/login/oauth/access_token"
    token_data = {
        "client_id": GITHUB_CLIENT_ID,
        "client_secret": GITHUB_CLIENT_SECRET,
        "code": code,
        "redirect_uri": redirect_uri,
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_res = await client.post(
                token_url,
                data=token_data,
                headers={"Accept": "application/json"},
            )
            if token_res.status_code != 200:
                logger.error("GitHub token exchange failed: %s %s", token_res.status_code, token_res.text)
                return RedirectResponse(url=f"{target_frontend}/?error=github_token_exchange_failed")

            token_json = token_res.json()
            access_token = token_json.get("access_token")
            if not access_token:
                err_desc = token_json.get("error_description", "failed_to_get_github_access_token")
                return RedirectResponse(url=f"{target_frontend}/?error={err_desc}")

            headers = {
                "Authorization": f"Bearer {access_token}",
                "User-Agent": "AutoCFO-Enterprise-CFO",
                "Accept": "application/json",
            }
            user_res = await client.get("https://api.github.com/user", headers=headers)
            if user_res.status_code != 200:
                return RedirectResponse(url=f"{target_frontend}/?error=failed_to_fetch_github_user")

            profile = user_res.json()
            user_email = profile.get("email")

            if not user_email:
                emails_res = await client.get("https://api.github.com/user/emails", headers=headers)
                if emails_res.status_code == 200:
                    emails = emails_res.json()
                    for em in emails:
                        if em.get("primary") and em.get("verified"):
                            user_email = em.get("email")
                            break
                    if not user_email and emails:
                        user_email = emails[0].get("email")

            if not user_email:
                user_email = f"{profile.get('login')}@users.noreply.github.com"
    except Exception as exc:
        logger.error("GitHub OAuth communication failure: %s", exc, exc_info=True)
        return RedirectResponse(url=f"{target_frontend}/?error=github_oauth_network_error")

    clean_email = user_email.lower().strip()
    full_name = profile.get("name") or profile.get("login") or "GitHub User"
    avatar_url = profile.get("avatar_url")

    stmt = select(User).where(func.lower(User.email) == clean_email)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()

    if user:
        if avatar_url and not user.avatar_url:
            user.avatar_url = avatar_url
        if user.auth_provider != "github":
            user.auth_provider = "github"
        await db.commit()
        await db.refresh(user)
    else:
        user = User(
            email=clean_email,
            hashed_password=None,
            full_name=full_name,
            country="United States",
            auth_provider="github",
            avatar_url=avatar_url,
            role="cfo_admin",
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    token = create_access_token({
        "sub": str(user.id),
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "country": user.country,
        "role": user.role,
        "auth_provider": "github",
    })

    logger.info("GitHub OAuth login successful: email='%s' id=%d", user.email, user.id)
    return RedirectResponse(url=f"{target_frontend}/?token={token}")


@router.post(
    "/api/auth/github/exchange",
    response_model=AuthTokenResponse,
    tags=["Authentication"],
    summary="Exchange GitHub authorization code directly (SPA mode)",
)
async def github_exchange(
    payload: OAuthExchangeRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Directly exchanges a GitHub authorization code obtained by frontend."""
    if not GITHUB_CLIENT_ID or not GITHUB_CLIENT_SECRET:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GitHub OAuth credentials are not fully configured in .env",
        )

    host = str(request.base_url).rstrip("/")
    redirect_uri = payload.redirect_uri or f"{host}/api/auth/github/callback"

    token_url = "https://github.com/login/oauth/access_token"
    token_data = {
        "client_id": GITHUB_CLIENT_ID,
        "client_secret": GITHUB_CLIENT_SECRET,
        "code": payload.code,
        "redirect_uri": redirect_uri,
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_res = await client.post(
            token_url,
            data=token_data,
            headers={"Accept": "application/json"},
        )
        if token_res.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"GitHub code exchange failed: {token_res.text}",
            )
        token_json = token_res.json()
        access_token = token_json.get("access_token")
        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=token_json.get("error_description", "Failed to retrieve access token from GitHub"),
            )

        headers = {
            "Authorization": f"Bearer {access_token}",
            "User-Agent": "AutoCFO-Enterprise-CFO",
            "Accept": "application/json",
        }
        user_res = await client.get("https://api.github.com/user", headers=headers)
        if user_res.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to retrieve GitHub profile",
            )
        profile = user_res.json()
        user_email = profile.get("email")

        if not user_email:
            emails_res = await client.get("https://api.github.com/user/emails", headers=headers)
            if emails_res.status_code == 200:
                emails = emails_res.json()
                for em in emails:
                    if em.get("primary") and em.get("verified"):
                        user_email = em.get("email")
                        break
                if not user_email and emails:
                    user_email = emails[0].get("email")

        if not user_email:
            user_email = f"{profile.get('login')}@users.noreply.github.com"

    clean_email = user_email.lower().strip()
    full_name = profile.get("name") or profile.get("login") or "GitHub User"
    avatar_url = profile.get("avatar_url")

    stmt = select(User).where(func.lower(User.email) == clean_email)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()

    if user:
        if avatar_url and not user.avatar_url:
            user.avatar_url = avatar_url
        if payload.country and user.country in ("United States", "", None):
            user.country = payload.country
        await db.commit()
        await db.refresh(user)
    else:
        user = User(
            email=clean_email,
            hashed_password=None,
            full_name=full_name,
            country=payload.country or "United States",
            auth_provider="github",
            avatar_url=avatar_url,
            role="cfo_admin",
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    token = create_access_token({
        "sub": str(user.id),
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "country": user.country,
        "role": user.role,
        "auth_provider": "github",
    })

    return AuthTokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/api/auth/oauth",
    response_model=AuthTokenResponse,
    tags=["Authentication"],
    summary="OAuth sign-in or registration (Google, GitHub)",
)
async def oauth_login(
    payload: OAuthLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    """Authenticate or register user via OAuth provider (Google or GitHub)."""
    clean_email = payload.email.lower().strip()
    provider = payload.provider.lower().strip()
    clean_name = payload.full_name.strip()
    clean_country = (payload.country or "United States").strip()

    stmt = select(User).where(func.lower(User.email) == clean_email)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()

    if user:
        if payload.avatar_url and not user.avatar_url:
            user.avatar_url = payload.avatar_url
        if clean_country and user.country in ("United States", "", None):
            user.country = clean_country
        await db.commit()
        await db.refresh(user)
    else:
        user = User(
            email=clean_email,
            hashed_password=None,
            full_name=clean_name,
            country=clean_country,
            auth_provider=provider,
            avatar_url=payload.avatar_url,
            role="cfo_admin",
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    token = create_access_token({
        "sub": str(user.id),
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "country": user.country,
        "role": user.role,
        "auth_provider": user.auth_provider,
    })

    logger.info("OAuth sign-in successful: provider='%s' email='%s'", provider, user.email)
    return AuthTokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.get(
    "/api/auth/me",
    response_model=UserResponse,
    tags=["Authentication"],
    summary="Get current user profile",
)
async def get_current_user_profile(
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve the profile of the currently authenticated user."""
    user_id = current_user.get("user_id") or current_user.get("id")
    user = None
    if user_id:
        user = await db.get(User, user_id)

    if not user:
        email = current_user.get("email")
        if email:
            stmt = select(User).where(func.lower(User.email) == email.lower())
            res = await db.execute(stmt)
            user = res.scalar_one_or_none()

    if user:
        org_stmt = (
            select(Organization)
            .join(OrganizationMember, OrganizationMember.organization_id == Organization.id)
            .where(OrganizationMember.user_id == user.id, OrganizationMember.is_active == True)
            .order_by(Organization.id.asc())
        )
        org_res = await db.execute(org_stmt)
        org = org_res.scalar_one_or_none()
        if not org:
            org_res2 = await db.execute(select(Organization).where(Organization.owner_user_id == user.id))
            org = org_res2.scalar_one_or_none()

        return UserResponse(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            country=user.country,
            auth_provider=user.auth_provider,
            role=user.role,
            current_plan_id=org.current_plan_id if org and org.current_plan_id else user.current_plan_id,
            organization_id=org.id if org else None,
            organization_name=org.name if org else None,
            avatar_url=user.avatar_url,
            created_at=user.created_at or datetime.now(timezone.utc),
        )

    # Fallback for demo or development session
    return UserResponse(
        id=current_user.get("id") or current_user.get("user_id") or 1,
        email=current_user.get("email", "cfo@autocfo.enterprise"),
        full_name=current_user.get("full_name", "Chief Financial Officer"),
        country=current_user.get("country", "United States"),
        auth_provider=current_user.get("auth_provider", "local"),
        role=current_user.get("role", "cfo_admin"),
        current_plan_id=current_user.get("current_plan_id", "starter"),
        organization_id=current_user.get("organization_id"),
        organization_name=current_user.get("organization_name"),
        created_at=datetime.now(timezone.utc),
    )


