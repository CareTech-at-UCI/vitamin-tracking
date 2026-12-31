"""Authentication and authorization for API requests using the service client."""

from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from httpx import TransportError
from supabase import Client
from supabase_auth.errors import AuthApiError, AuthRetryableError, AuthSessionMissingError
from supabase_auth.types import User

from app.api.deps.supabase import get_supabase_admin

bearer = HTTPBearer(auto_error=False)


def unauthorized() -> HTTPException:
    return HTTPException(
        status_code=401,
        detail="Sign in with a valid session.",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_verified_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    supabase: Client = Depends(get_supabase_admin),
) -> User:
    """Verify the access token with Auth. Never set a session on the shared client."""
    if not credentials or len(credentials.credentials.split()) != 1:
        raise unauthorized()
    try:
        # A pooled connection can close between requests. Only replay the
        # read-only verification, before the endpoint can perform any writes.
        try:
            result = supabase.auth.get_user(credentials.credentials)
        except (TransportError, AuthRetryableError):
            result = supabase.auth.get_user(credentials.credentials)
    except Exception as exc:
        if isinstance(exc, AuthSessionMissingError) or (
            isinstance(exc, AuthApiError) and exc.status in (400, 401, 403)
        ):
            raise unauthorized() from exc
        raise HTTPException(503, "Authentication service unavailable.") from exc
    if not result or not result.user or getattr(result.user, "is_anonymous", False) is True:
        raise unauthorized()
    return result.user


def get_current_user_id(user: User = Depends(get_verified_user)) -> str:
    try:
        return str(UUID(str(user.id)))
    except ValueError as exc:
        raise unauthorized() from exc


def require_admin(user: User = Depends(get_verified_user)) -> None:
    # Only server-managed app metadata can confer this privilege.
    if getattr(user, "app_metadata", {}).get("vitamind_admin") is not True:
        raise HTTPException(403, "Administrator access required.")


def require_self(user_id: UUID, current: str = Depends(get_current_user_id)) -> UUID:
    """Preserve existing path/query contracts while binding the ID to the session."""
    if str(user_id) != current:
        raise HTTPException(403, "Access denied.")
    return user_id


OwnUserId = Annotated[UUID, Depends(require_self)]
CurrentUserId = Annotated[str, Depends(get_current_user_id)]
