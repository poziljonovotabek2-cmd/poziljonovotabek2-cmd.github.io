"""A small in-memory rate limit per client. It resets when the server restarts."""

import math
import time
from collections.abc import Callable
from ipaddress import IPv4Address, IPv6Address, IPv6Network, ip_address
from threading import Lock

from fastapi import Request

from app.settings import Settings


def _parse(value: str) -> IPv4Address | IPv6Address | None:
    try:
        address = ip_address(value.strip())
    except ValueError:
        return None
    return getattr(address, "ipv4_mapped", None) or address


def client_key(request: Request, settings: Settings) -> str:
    """The client's address, using X-Forwarded-For only if a trusted proxy sent it."""

    def is_trusted(address: IPv4Address | IPv6Address) -> bool:
        return any(address in network for network in settings.trusted_proxies)

    peer = request.client.host if request.client else "unknown"
    address = _parse(peer)
    if address is None:
        return peer
    if is_trusted(address):
        # Proxies append, so read from the right. Entries further left are up to the client.
        hops = ",".join(request.headers.getlist("x-forwarded-for")).split(",")
        for hop in reversed(hops):
            parsed = _parse(hop)
            if parsed is None:
                break
            address = parsed
            if not is_trusted(address):
                break
    if isinstance(address, IPv6Address):
        # One IPv6 customer usually has a whole /64, so count it as one client.
        return str(IPv6Network((address, 64), strict=False))
    return str(address)


class RateLimiter:
    def __init__(self, limit: int, window: float, clock: Callable[[], float] = time.monotonic) -> None:
        self._limit, self._window, self._clock = limit, window, clock
        self._hits: dict[str, list[float]] = {}
        self._next_cleanup = clock() + window
        self._lock = Lock()

    def hit(self, key: str) -> int | None:
        """Count a request. Returns None if allowed, else the seconds to wait."""
        with self._lock:
            now = self._clock()
            if now >= self._next_cleanup:
                self._hits = {k: v for k, v in self._hits.items() if v[-1] > now - self._window}
                self._next_cleanup = now + self._window
            hits = [t for t in self._hits.get(key, []) if t > now - self._window]
            if len(hits) >= self._limit:
                return max(1, math.ceil(hits[0] + self._window - now))
            self._hits[key] = [*hits, now]
            return None
