from typing import Annotated

from pydantic import StringConstraints

# Every text a person types goes through here, so blank input is refused at the boundary.
NonEmptyText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
