import json
import logging

import pytest

from app import messages
from app.main import MAX_BODY_BYTES
from app.messages import list_messages
from app.ratelimit import RateLimiter

VALID = {"name": "Visitor", "email": "visitor@example.com", "message": "Hello, a test message.", "website": ""}


def post(client, headers=None, **changes):
    return client.post("/api/contact", json={**VALID, **changes}, headers=headers)


def test_message_is_stored(client, settings):
    response = post(client, name="Robert'); DROP TABLE messages;--")
    assert (response.status_code, response.json()) == (201, {"ok": True})
    [(_, _, name, email, message)] = list_messages(settings.db_path)
    assert (name, email, message) == ("Robert'); DROP TABLE messages;--", VALID["email"], VALID["message"])


def test_database_is_private_to_its_owner(client, settings):
    assert settings.db_path.stat().st_mode & 0o777 == 0o600


def test_contents_are_not_logged(client, caplog):
    with caplog.at_level(logging.DEBUG):
        post(client)
        post(client, email="bad-address")
    assert "Contact message stored" in caplog.text
    for value in (VALID["name"], VALID["email"], VALID["message"], "bad-address"):
        assert value not in caplog.text


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("name", ""), ("name", "   "), ("name", "x" * 101), ("name", None),
        ("email", "nope"), ("email", ""),
        ("message", "x" * 9), ("message", "x" * 4001), ("message", " " * 20),
    ],
)
def test_validation_errors(client, settings, field, value):
    response = post(client, **{field: value})
    assert response.status_code == 422
    [error] = response.json()["detail"]
    assert error["loc"] == ["body", field]
    assert error["msg"]
    assert list_messages(settings.db_path) == []


def test_length_boundaries_are_accepted(client):
    assert post(client, name="x", message="x" * 10).status_code == 201
    longest = json.dumps({**VALID, "name": "x" * 100, "message": "\U0001f600" * 4000})  # escaped: the largest form
    assert client.post("/api/contact", content=longest, headers={"content-type": "application/json"}).status_code == 201


@pytest.mark.parametrize("body", [b"", b"{", b"[]", b'{"name": NaN}', b'{"name": "\\ud800"}', b"\xff"])
def test_malformed_bodies_are_422(client, body):
    response = client.post("/api/contact", content=body, headers={"content-type": "application/json"})
    assert response.status_code in (400, 422)
    assert response.json()["detail"]


def test_honeypot_looks_successful_but_stores_nothing(client, settings):
    response = post(client, website="https://spam.example.com")
    assert (response.status_code, response.json()) == (201, {"ok": True})
    assert list_messages(settings.db_path) == []


def test_rate_limit(client, settings):
    assert post(client, email="nope").status_code == 422  # does not use up an attempt
    # A forged header must not help, as no proxy is trusted by default.
    codes = [post(client, headers={"x-forwarded-for": f"198.51.100.{i}"}).status_code for i in range(6)]
    assert codes == [201] * 5 + [429]
    response = post(client)
    assert isinstance(response.json()["detail"], str)
    assert 3500 < int(response.headers["retry-after"]) <= 3600
    assert len(list_messages(settings.db_path)) == 5


def test_trusted_proxy_separates_clients(proxied):
    # The proxy appends the real address on the right; the left part is forged.
    codes = [post(proxied, headers={"x-forwarded-for": f"10.0.0.{i}, 198.51.100.1"}).status_code for i in range(6)]
    assert codes == [201] * 5 + [429]
    assert post(proxied, headers={"x-forwarded-for": "198.51.100.2"}).status_code == 201


def test_ipv6_clients_are_grouped_by_network(proxied):
    codes = [post(proxied, headers={"x-forwarded-for": f"2001:db8::{i}"}).status_code for i in range(6)]
    assert codes[-1] == 429
    assert post(proxied, headers={"x-forwarded-for": "2001:db8:0:1::1"}).status_code == 201


def test_rate_limit_window_expires():
    now = 0.0
    limiter = RateLimiter(limit=2, window=100, clock=lambda: now)
    assert limiter.hit("a") is None
    now = 60
    assert limiter.hit("a") is None
    assert limiter.hit("a") == 40
    assert limiter.hit("b") is None
    now = 100
    assert limiter.hit("a") is None


def test_large_body_is_refused(client):
    response = client.post("/api/contact", content=b"x" * (MAX_BODY_BYTES + 1))
    assert response.status_code == 413
    assert response.json()["detail"]


def test_large_chunked_body_is_refused(client):
    chunks = (b"x" * 1024 for _ in range(MAX_BODY_BYTES // 1024 + 1))  # sent without Content-Length
    assert client.post("/api/contact", content=chunks).status_code == 413


def test_cli_lists_messages_without_control_characters(client, settings, monkeypatch, capsys):
    monkeypatch.setenv("PORTFOLIO_DATA_DIR", str(settings.data_dir))
    messages.main([])
    assert capsys.readouterr().out == "No messages.\n"

    post(client, name="Eve\x1b[31m\nfake", message="First line\r\x1b]0;title\x07\n#99 forged \u202eentry")
    messages.main([])
    out = capsys.readouterr().out
    assert "Eve[31m fake <visitor@example.com>" in out
    assert "    First line" in out
    assert "\n    #99 forged entry" in out
    assert not any(char in out for char in "\x1b\x07\r\u202e")
