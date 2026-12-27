import json
from dataclasses import replace
from ipaddress import ip_network
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

CONTENT = {
    "profile": {
        "name": None, "role": "Test role", "tagline": None, "about": None,
        "location": None, "photo": None, "links": [],
    },
    "skills": [{"group": "g", "label": "Group", "items": ["Item"]}],
    "projects": [
        {
            "id": "p", "group": "g", "title": "Project", "summary": "Summary",
            "details": [], "stack": [], "url": None, "image": None,
        }
    ],
    "achievements": [], "education": [], "experience": [],
}


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    """Everything lives in a temporary folder, so the real database is never opened."""
    content_path = tmp_path / "content.json"
    content_path.write_text(json.dumps(CONTENT))
    return Settings(content_path=content_path, dist_dir=tmp_path / "dist", data_dir=tmp_path / "data")


@pytest.fixture
def client(settings: Settings) -> TestClient:
    return TestClient(create_app(settings), client=("203.0.113.1", 1234))


@pytest.fixture
def site(settings: Settings, tmp_path: Path) -> TestClient:
    """A client for an app that has a built frontend."""
    (settings.dist_dir / "assets").mkdir(parents=True)
    (settings.dist_dir / "index.html").write_text("<h1>index</h1>")
    (settings.dist_dir / "assets" / "app.js").write_text("app()")
    (tmp_path / "secret.txt").write_text("SECRET")
    (settings.dist_dir / "link.txt").symlink_to(tmp_path / "secret.txt")
    return TestClient(create_app(settings))


@pytest.fixture
def proxied(settings: Settings) -> TestClient:
    trusted = replace(settings, trusted_proxies=(ip_network("203.0.113.1/32"),))
    return TestClient(create_app(trusted), client=("203.0.113.1", 1234))
