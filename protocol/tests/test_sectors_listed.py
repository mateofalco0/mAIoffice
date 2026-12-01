import pytest
from pydantic import ValidationError

from office_protocol.sectors_listed import SectorsListed

NAMES = ("Development", "Email", "Documents", "General")


def test_names_all_four_sectors_in_order() -> None:
    message = SectorsListed(names=NAMES)

    assert message.type == "sectors_listed"
    assert message.names == NAMES


@pytest.mark.parametrize("count", [0, 3, 5])
def test_needs_exactly_four_names(count: int) -> None:
    with pytest.raises(ValidationError):
        SectorsListed(names=NAMES[:1] * count)
