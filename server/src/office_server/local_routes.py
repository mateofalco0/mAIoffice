import hmac

from fastapi import APIRouter, HTTPException
from fastapi.responses import RedirectResponse

from office_server.account_service import AccountService
from office_server.auth_routes import start_session
from office_server.local_access import LocalAccess
from office_server.server_settings import ServerSettings

SEE_OTHER = 303


def build_local_router(
    service: AccountService, access: LocalAccess, settings: ServerSettings
) -> APIRouter:
    router = APIRouter(prefix="/api")

    @router.get("/local-login")
    def local_login(key: str = "") -> RedirectResponse:
        # Compared in constant time, so the time taken does not say how much of the key matched.
        if not hmac.compare_digest(key.encode("utf-8"), access.key.encode("utf-8")):
            raise HTTPException(403, "That link is not valid. Use the one printed in the terminal.")
        _, token = service.sign_in_local(access.email)
        response = RedirectResponse("/", status_code=SEE_OTHER)
        start_session(response, token, settings)
        return response

    return router
