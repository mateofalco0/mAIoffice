from pydantic import BaseModel, ConfigDict


class CredentialsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str
    password: str


class AccountResponse(BaseModel):
    email: str


class ConnectorTokenResponse(BaseModel):
    token: str
