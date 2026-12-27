import json

import pytest
from fastapi.testclient import TestClient

from app.admin import create_admin
from tests.conftest import CONTENT

URL = "/admin/content"


@pytest.fixture
def builds():
    """What each build answers: None for success, or the problem."""
    return [None]


@pytest.fixture
def admin(settings, builds):
    return TestClient(create_admin(settings, build=lambda: builds[0]), base_url="http://127.0.0.1")


def edited(title):
    return CONTENT | {"projects": [CONTENT["projects"][0] | {"title": title}]}


def test_save_writes_the_file(admin, settings):
    version = admin.get(URL).headers["etag"]
    saved = admin.put(URL, json=edited("Лимонад"), headers={"If-Match": version})
    assert saved.status_code == 204
    assert json.loads(settings.content_path.read_text())["projects"][0]["title"] == "Лимонад"
    assert saved.headers["etag"] == admin.get(URL).headers["etag"] != version


def test_save_keeps_translations_and_drops_unused_ones(admin, settings):
    version = admin.get(URL).headers["etag"]
    body = CONTENT | {"translations": {"uz": {"Summary": "Tavsif", "Old": "Eski"}, "ru": {}}}
    assert admin.put(URL, json=body, headers={"If-Match": version}).status_code == 204
    assert json.loads(settings.content_path.read_text())["translations"] == {"uz": {"Summary": "Tavsif"}, "ru": {}}


@pytest.mark.parametrize(("title", "problem", "stale", "status"), [("", None, False, 422), ("New", "broken", False, 500), ("New", None, True, 409)])
def test_a_refused_save_changes_nothing(admin, settings, builds, title, problem, stale, status):
    before = settings.content_path.read_bytes()
    builds[0] = problem
    version = '"old"' if stale else admin.get(URL).headers["etag"]
    assert admin.put(URL, json=edited(title), headers={"If-Match": version}).status_code == status
    assert settings.content_path.read_bytes() == before


def test_other_host_names_are_refused(admin):
    assert admin.get(URL, headers={"Host": "evil.example"}).status_code == 400


def test_a_file_error_is_explained(admin, settings):
    version = admin.get(URL).headers["etag"]
    settings.content_path.unlink()
    refused = admin.put(URL, json=edited("New"), headers={"If-Match": version})
    assert refused.status_code == 500
    assert "No such file" in refused.json()["detail"]
