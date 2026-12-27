import copy
import json
import logging

import pytest
from conftest import CONTENT
from pydantic import ValidationError

from app.content import Content, ContentError
from app.main import create_app
from app.settings import Settings


def write(settings, **changes):
    settings.content_path.write_text(json.dumps({**copy.deepcopy(CONTENT), **changes}))


def test_health(client):
    response = client.get("/api/health")
    assert (response.status_code, response.json()) == (200, {"status": "ok"})


def test_content_is_served_unchanged(client, settings):
    response = client.get("/api/content")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/json"
    assert response.content == settings.content_path.read_bytes()


def test_the_real_content_file_is_valid():
    Content.model_validate_json(Settings().content_path.read_bytes())


def test_optional_items_need_only_their_first_key(client, settings):
    write(
        settings,
        achievements=[{"title": "A"}],
        education=[{"school": "S", "degree": None}],
        experience=[{"company": "C"}],
    )
    assert client.get("/api/content").json()["experience"] == [{"company": "C"}]


def test_edit_is_served_without_restart(client, settings):
    write(settings, achievements=[{"title": "New"}])
    assert client.get("/api/content").json()["achievements"] == [{"title": "New"}]


def test_invalid_edit_keeps_last_good_version_and_logs_once(client, settings, caplog):
    write(settings, achievements=[{"titel": "Typo"}])
    with caplog.at_level(logging.ERROR):
        assert client.get("/api/content").json() == CONTENT
        assert client.get("/api/content").json() == CONTENT
    assert len(caplog.records) == 1
    assert "achievements.0.title" in caplog.text

    write(settings, achievements=[{"title": "Fixed"}])
    assert client.get("/api/content").json()["achievements"] == [{"title": "Fixed"}]


def test_deleted_file_keeps_last_good_version(client, settings):
    settings.content_path.unlink()
    assert client.get("/api/content").json() == CONTENT
    write(settings, achievements=[{"title": "Back"}])
    assert client.get("/api/content").json()["achievements"] == [{"title": "Back"}]


@pytest.mark.parametrize(
    ("changes", "expected"),
    [
        ({"extra": 1}, "extra"),
        ({"skills": []}, "unknown group"),
        ({"projects": CONTENT["projects"] * 2}, "more than once"),
        ({"achievements": [{"title": "A", "url": "javascript:alert(1)"}]}, "achievements.0.url"),
        ({"translations": {"de": {}}}, "translations.de"),
        ({"translations": {"uz": {"Summary": " "}}}, "translations.uz.Summary"),
    ],
)
def test_startup_fails_clearly_on_invalid_content(settings, changes, expected):
    write(settings, **changes)
    with pytest.raises(ContentError, match=expected):
        create_app(settings)


def test_startup_fails_clearly_on_broken_or_missing_file(settings):
    settings.content_path.write_text("{")
    with pytest.raises(ContentError, match="Invalid JSON"):
        create_app(settings)
    settings.content_path.unlink()
    with pytest.raises(ContentError, match="Cannot read"):
        create_app(settings)


@pytest.mark.parametrize(("image", "valid"), [("/projects/app.webp", True), ("https://example.com/a.png", False), ("//example.com/a.png", False)])
def test_images_must_be_on_this_site(image, valid):
    project = CONTENT["projects"][0] | {"image": image}
    if valid:
        Content.model_validate(CONTENT | {"projects": [project]})
    else:
        with pytest.raises(ValidationError):
            Content.model_validate(CONTENT | {"projects": [project]})


def test_translations_survive_a_round_trip():
    about = "First line\n\nSecond line"
    raw = CONTENT | {
        "profile": CONTENT["profile"] | {"about": about},
        "skills": [{"group": "g", "label": "Group", "items": ["constructor", "__proto__"]}],
        "translations": {"uz": {about: "Bir\n\nIkki", "constructor": "a", "__proto__": "b"}, "ru": {"Summary": "Описание"}},
    }
    assert json.loads(Content.model_validate(raw).model_dump_json()) == raw


def test_translations_follow_the_texts():
    project = CONTENT["projects"][0] | {"summary": " Summary ", "stack": ["Tool"], "url": "https://example.com"}
    # "g" and "p" are only ids, "Tool" is in the stack, "Old" is nowhere.
    entries = {" Summary ": "Описание", "Old": "x", "g": "x", "p": "x", "Tool": "x", "https://example.com": "x"}
    content = Content.model_validate(CONTENT | {"projects": [project], "translations": {"ru": entries}})
    assert content.translations.model_dump() == {"uz": {}, "ru": {"Summary": "Описание"}}
    assert Content.model_validate(CONTENT).translations.model_dump() == {"uz": {}, "ru": {}}
