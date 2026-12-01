from typing import TextIO


class StreamConsole:
    def __init__(self, stream: TextIO) -> None:
        self._stream = stream

    def show(self, text: str) -> None:
        self._stream.write(f"{text}\n")
        # Without this a pipe or a file holds the text back, and the user never sees the code.
        self._stream.flush()
