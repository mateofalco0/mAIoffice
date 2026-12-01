from typing import Annotated, Literal

from pydantic import Field

from office_protocol.office_message import OfficeMessage
from office_protocol.sector_name import SectorName
from office_protocol.sector_slot import SECTOR_COUNT


class SectorsListed(OfficeMessage):
    type: Literal["sectors_listed"] = "sectors_listed"
    # The name of each room, in the order of the corners.
    names: Annotated[
        tuple[SectorName, ...], Field(min_length=SECTOR_COUNT, max_length=SECTOR_COUNT)
    ]
