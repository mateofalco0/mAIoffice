from typing import Annotated

from pydantic import StringConstraints

# It is written on the room's sign, so it has to fit there.
MAX_SECTOR_NAME_LENGTH = 24
SectorName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_SECTOR_NAME_LENGTH)
]
