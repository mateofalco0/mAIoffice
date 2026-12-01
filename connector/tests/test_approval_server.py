import asyncio
import json
import socket
from collections.abc import Mapping

import httpx2
import pytest
from fake_permission_decider import FakePermissionDecider
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

from office_connector import approval_server
from office_connector.approval_server import ApprovalServer
from office_connector.permission_decision import PermissionDecision

TIMEOUT_SECONDS = 20
CALL = {"tool_name": "Bash", "input": {"command": "ls"}, "tool_use_id": "toolu_1"}


async def _ask(url: str, headers: Mapping[str, str], arguments: Mapping[str, object]) -> str:
    """Calls the approve tool the way Claude Code does, over HTTP with its headers."""
    async with (
        httpx2.AsyncClient(headers=dict(headers)) as http_client,
        streamable_http_client(url, http_client=http_client) as streams,
        ClientSession(streams[0], streams[1]) as session,
    ):
        await session.initialize()
        result = await session.call_tool("approve", dict(arguments))
    block = result.content[0]
    assert block.type == "text"
    return block.text


def _endpoint(server: ApprovalServer, agent_id: str) -> tuple[str, dict[str, str]]:
    config = json.loads(server.mcp_config_for(agent_id))["mcpServers"]["office"]
    assert config["type"] == "http"
    return config["url"], config["headers"]


def test_an_allowed_request_gets_an_allow_reply_and_the_decider_hears_who_asked() -> None:
    decider = FakePermissionDecider(PermissionDecision(allowed=True))

    async def scenario() -> str:
        server = ApprovalServer()
        await server.start(decider)
        try:
            url, headers = _endpoint(server, "mailer")
            return await _ask(url, headers, CALL)
        finally:
            await server.stop()

    reply = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert json.loads(reply) == {"behavior": "allow"}
    assert decider.calls == [("mailer", "Bash", {"command": "ls"})]


def test_a_denied_request_gets_a_deny_reply_with_the_reason() -> None:
    decider = FakePermissionDecider(PermissionDecision(False, "Nope."))

    async def scenario() -> str:
        server = ApprovalServer()
        await server.start(decider)
        try:
            url, headers = _endpoint(server, "mailer")
            return await _ask(url, headers, CALL)
        finally:
            await server.stop()

    reply = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert json.loads(reply) == {"behavior": "deny", "message": "Nope."}


def test_a_request_that_does_not_say_who_asks_is_denied_without_asking_anyone() -> None:
    decider = FakePermissionDecider(PermissionDecision(allowed=True))

    async def scenario() -> str:
        server = ApprovalServer()
        await server.start(decider)
        try:
            url, _ = _endpoint(server, "mailer")
            return await _ask(url, {}, CALL)
        finally:
            await server.stop()

    reply = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert json.loads(reply)["behavior"] == "deny"
    assert decider.calls == []


def test_the_configuration_points_at_this_machine_and_names_the_agent() -> None:
    async def scenario() -> tuple[str, dict[str, str]]:
        server = ApprovalServer()
        await server.start(FakePermissionDecider(PermissionDecision(allowed=True)))
        try:
            return _endpoint(server, "mailer")
        finally:
            await server.stop()

    url, headers = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert url.startswith("http://127.0.0.1:")
    assert headers == {"X-Office-Agent": "mailer"}


def test_there_is_no_configuration_before_the_server_starts() -> None:
    with pytest.raises(RuntimeError):
        ApprovalServer().mcp_config_for("mailer")


def test_stopping_a_server_that_never_started_does_nothing() -> None:
    asyncio.run(ApprovalServer().stop())


def test_a_port_that_is_taken_is_reported_as_an_error_not_a_crash(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with socket.socket() as occupied:
        occupied.bind(("127.0.0.1", 0))
        occupied.listen()
        monkeypatch.setattr(approval_server, "find_free_port", lambda: occupied.getsockname()[1])

        with pytest.raises(RuntimeError, match="could not start listening"):
            asyncio.run(
                asyncio.wait_for(
                    ApprovalServer().start(FakePermissionDecider(PermissionDecision(True))),
                    TIMEOUT_SECONDS,
                )
            )


def test_starting_the_approval_server_leaves_the_stop_signals_to_the_program(
    tmp_path: object,
) -> None:
    import signal

    async def scenario() -> tuple[object, object]:
        before = signal.getsignal(signal.SIGTERM)
        server = ApprovalServer()
        await server.start(FakePermissionDecider(PermissionDecision(allowed=True)))
        try:
            return before, signal.getsignal(signal.SIGTERM)
        finally:
            await server.stop()

    before, during = asyncio.run(asyncio.wait_for(scenario(), TIMEOUT_SECONDS))

    assert during == before
