import socket

LOCAL_HOST = "127.0.0.1"


def find_free_port() -> int:
    """A port nothing is listening on, so the approval server never clashes with another app."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind((LOCAL_HOST, 0))
        return int(probe.getsockname()[1])
