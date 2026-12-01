from fastapi import APIRouter, HTTPException, Request, Response

from office_server.account import Account
from office_server.account_service import MIN_PASSWORD_LENGTH, AccountService
from office_server.email_taken_error import EmailTakenError
from office_server.invalid_credentials_error import InvalidCredentialsError
from office_server.invalid_email_error import InvalidEmailError
from office_server.schemas import AccountResponse, ConnectorTokenResponse, CredentialsRequest
from office_server.server_settings import ServerSettings
from office_server.too_many_attempts_error import TooManyAttemptsError
from office_server.weak_password_error import WeakPasswordError

SESSION_COOKIE = "office_session"
SECONDS_PER_DAY = 24 * 60 * 60


def start_session(response: Response, token: str, settings: ServerSettings) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=settings.session_days * SECONDS_PER_DAY,
        httponly=True,
        samesite="lax",
        secure=settings.secure_cookies,
        path="/",
    )


def build_auth_router(
    service: AccountService, settings: ServerSettings, local_email: str | None = None
) -> APIRouter:
    router = APIRouter(prefix="/api")

    def signed_in(request: Request) -> Account:
        token = request.cookies.get(SESSION_COOKIE)
        account = service.account_for_session(token) if token else None
        if account is None:
            raise HTTPException(status_code=401, detail="You are not signed in.")
        return account

    @router.post("/register", status_code=201)
    def register(body: CredentialsRequest, response: Response) -> AccountResponse:
        try:
            account, token = service.register(body.email, body.password)
        except InvalidEmailError as error:
            raise HTTPException(422, "That email address is not valid.") from error
        except WeakPasswordError as error:
            raise HTTPException(
                422, f"Use a password of at least {MIN_PASSWORD_LENGTH} characters."
            ) from error
        except EmailTakenError as error:
            raise HTTPException(409, "That email is already registered.") from error
        start_session(response, token, settings)
        return AccountResponse(email=account.email)

    @router.post("/login")
    def login(body: CredentialsRequest, response: Response) -> AccountResponse:
        try:
            account, token = service.login(body.email, body.password)
        except InvalidCredentialsError as error:
            raise HTTPException(401, "The email or the password is wrong.") from error
        except TooManyAttemptsError as error:
            raise HTTPException(429, "Too many attempts. Try again in a minute.") from error
        start_session(response, token, settings)
        return AccountResponse(email=account.email)

    @router.post("/logout", status_code=204)
    def logout(request: Request, response: Response) -> None:
        token = request.cookies.get(SESSION_COOKIE)
        if token:
            service.logout(token)
        response.delete_cookie(SESSION_COOKIE, path="/")

    @router.get("/me")
    def me(request: Request) -> AccountResponse:
        email = signed_in(request).email
        return AccountResponse(email=email, local=email == local_email)

    @router.post("/connector-token", status_code=201)
    def connector_token(request: Request) -> ConnectorTokenResponse:
        return ConnectorTokenResponse(token=service.create_connector_token(signed_in(request)))

    return router
