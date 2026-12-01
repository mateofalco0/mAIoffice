from office_protocol.office_message import OfficeMessage

from office_server.relay import Relay


async def notify_browser(relay: Relay, account_id: int, message: OfficeMessage) -> None:
    try:
        await relay.tell_browser(account_id, message)
    except RuntimeError:
        # The browser left while this was on its way. It asks again when it comes back.
        return
