from typing import Annotated

from pydantic import Field

# One room in each corner of the office, built from the start.
SECTOR_COUNT = 4
SectorSlot = Annotated[int, Field(ge=0, lt=SECTOR_COUNT)]
