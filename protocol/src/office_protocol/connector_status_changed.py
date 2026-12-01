from typing import Literal

from office_protocol.office_message import OfficeMessage


class ConnectorStatusChanged(OfficeMessage):
    type: Literal["connector_status_changed"] = "connector_status_changed"
    online: bool
