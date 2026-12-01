from dataclasses import dataclass


@dataclass(frozen=True)
class ContextMeasured:
    # Everything the model was given for its latest answer, cached or not.
    tokens: int
