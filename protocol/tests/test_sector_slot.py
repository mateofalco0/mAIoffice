import pytest
from pydantic import TypeAdapter, ValidationError

from office_protocol.sector_slot import SECTOR_COUNT, SectorSlot

SLOT = TypeAdapter(SectorSlot)


def test_the_office_has_four_sectors_one_in_each_corner() -> None:
    assert SECTOR_COUNT == 4


@pytest.mark.parametrize("slot", [0, 1, 2, 3])
def test_accepts_each_of_the_four_sectors(slot: int) -> None:
    assert SLOT.validate_python(slot) == slot


@pytest.mark.parametrize("slot", [-1, 4, 10])
def test_rejects_a_sector_that_does_not_exist(slot: int) -> None:
    with pytest.raises(ValidationError):
        SLOT.validate_python(slot)
