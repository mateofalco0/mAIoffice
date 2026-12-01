import pytest
from pydantic import ValidationError

from office_protocol.sector_rename_requested import SectorRenameRequested


def test_builds_with_the_message_type_filled_in() -> None:
    message = SectorRenameRequested(slot=2, name="Marketing")

    assert message.type == "sector_rename_requested"
    assert (message.slot, message.name) == (2, "Marketing")


def test_trims_the_name() -> None:
    assert SectorRenameRequested(slot=0, name="  Sales ").name == "Sales"


@pytest.mark.parametrize("blank", ["", "   "])
def test_rejects_a_blank_name(blank: str) -> None:
    with pytest.raises(ValidationError):
        SectorRenameRequested(slot=0, name=blank)


def test_rejects_a_name_too_long_for_the_room_sign() -> None:
    with pytest.raises(ValidationError):
        SectorRenameRequested(slot=0, name="x" * 25)


def test_rejects_a_sector_that_does_not_exist() -> None:
    with pytest.raises(ValidationError):
        SectorRenameRequested(slot=4, name="Sales")
