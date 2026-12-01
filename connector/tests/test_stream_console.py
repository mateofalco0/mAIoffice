import io

from office_connector.stream_console import StreamConsole


def test_it_writes_each_line_to_the_stream() -> None:
    stream = io.StringIO()

    StreamConsole(stream).show("Connected as ana@example.com.")

    assert stream.getvalue() == "Connected as ana@example.com.\n"


class _CountingStream(io.StringIO):
    flushes = 0

    def flush(self) -> None:
        self.flushes += 1


def test_every_line_is_delivered_at_once_even_when_the_output_is_not_a_terminal() -> None:
    stream = _CountingStream()

    StreamConsole(stream).show("Connected as ana@example.com.")

    assert stream.flushes == 1
