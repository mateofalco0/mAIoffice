from typing import Literal

from office_protocol.office_message import OfficeMessage
from office_protocol.sector_name import SectorName
from office_protocol.sector_slot import SectorSlot


class SectorRenameRequested(OfficeMessage):
    type: Literal["sector_rename_requested"] = "sector_rename_requested"
    slot: SectorSlot
    name: SectorName
