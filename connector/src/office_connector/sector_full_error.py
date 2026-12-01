class SectorFullError(Exception):
    def __init__(self, sector: int) -> None:
        super().__init__(f"Sector {sector} has no free desk.")
        self.sector = sector
