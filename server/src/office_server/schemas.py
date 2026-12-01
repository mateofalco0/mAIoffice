from pydantic import BaseModel, ConfigDict


class CredentialsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str
    password: str


class AccountResponse(BaseModel):
    email: str
    # True when Office runs on one person's own computer, where there is nothing to sign in to.
    local: bool = False


class ConnectorTokenResponse(BaseModel):
    token: str
