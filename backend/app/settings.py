"""Settings, read from environment variables. The defaults suit local use."""

import os
from dataclasses import dataclass
from ipaddress import IPv4Network, IPv6Network, ip_network
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BACKEND_DIR.parent


@dataclass(frozen=True)
class Settings:
    content_path: Path = PROJECT_DIR / "content" / "content.json"
    dist_dir: Path = PROJECT_DIR / "frontend" / "dist"
    data_dir: Path = BACKEND_DIR / "data"
    # Reverse proxies whose X-Forwarded-For header is believed. Empty: nobody's.
    trusted_proxies: tuple[IPv4Network | IPv6Network, ...] = ()

    @property
    def db_path(self) -> Path:
        return self.data_dir / "messages.db"

    @classmethod
    def from_env(cls) -> "Settings":
        env = os.environ
        return cls(
            content_path=Path(env.get("PORTFOLIO_CONTENT_PATH") or cls.content_path),
            dist_dir=Path(env.get("PORTFOLIO_DIST_DIR") or cls.dist_dir),
            data_dir=Path(env.get("PORTFOLIO_DATA_DIR") or cls.data_dir),
            trusted_proxies=tuple(
                ip_network(item.strip())
                for item in env.get("PORTFOLIO_TRUSTED_PROXIES", "").split(",")
                if item.strip()
            ),
        )
