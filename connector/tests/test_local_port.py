import socket

from office_connector.local_port import LOCAL_HOST, find_free_port


def test_the_port_it_finds_can_be_listened_on() -> None:
    port = find_free_port()

    with socket.socket() as listener:
        listener.bind((LOCAL_HOST, port))


def test_it_never_leaves_this_machine() -> None:
    assert LOCAL_HOST == "127.0.0.1"
