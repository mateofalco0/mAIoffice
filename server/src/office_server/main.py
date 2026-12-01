import os

from fastapi import FastAPI

from office_server.app import create_app
from office_server.server_settings import ServerSettings


def create_app_from_environment() -> FastAPI:
    """What `uvicorn office_server.main:create_app_from_environment --factory` starts."""
    return create_app(ServerSettings.from_environment(os.environ))
