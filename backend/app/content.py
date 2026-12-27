"""The shape of content.json, and a store that re-reads the file when it changes."""

import logging
import re
from pathlib import Path
from threading import Lock
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints, ValidationError, model_validator

# A child of uvicorn's logger, so messages appear in the server output.
log = logging.getLogger("uvicorn.error.portfolio")


def _check_link(value: str) -> str:
    if not re.match(r"(https?://|mailto:)\S+$", value):
        raise ValueError("must start with https://, http:// or mailto:")
    return value


def _check_image(value: str) -> str:
    # The page's security policy blocks images from other sites.
    if not re.match(r"/(?!/)[^:\\]+$", value):
        raise ValueError("must be a file on this site, like /projects/app.webp")
    return value


Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Link = Annotated[str, AfterValidator(_check_link)]
Image = Annotated[str, AfterValidator(_check_image)]


class Model(BaseModel):
    # Reject unknown keys, so a misspelt field is reported instead of ignored.
    model_config = ConfigDict(extra="forbid")


class LinkItem(Model):
    label: Text
    url: Link | None = None


class Profile(Model):
    name: Text | None
    role: Text | None
    tagline: Text | None
    about: Text | None
    location: Text | None
    photo: Image | None
    links: list[LinkItem]


class SkillGroup(Model):
    group: Text
    label: Text
    items: list[Text]


class Project(Model):
    id: Text
    group: Text
    title: Text
    summary: Text | None
    details: list[Text]
    stack: list[Text]
    url: Link | None
    image: Image | None


class Achievement(Model):
    title: Text
    date: Text | None = None
    description: Text | None = None
    url: Link | None = None


class Education(Model):
    school: Text
    degree: Text | None = None
    start: Text | None = None
    end: Text | None = None
    description: Text | None = None


class Experience(Model):
    company: Text
    role: Text | None = None
    start: Text | None = None
    end: Text | None = None
    description: Text | None = None


class Translations(Model):
    """English text -> translation. A text without an entry is shown in English."""

    uz: dict[Text, Text] = {}
    ru: dict[Text, Text] = {}


def _texts(value: object) -> set[str]:
    """Every text that can be translated."""
    if isinstance(value, str):
        return {value}
    if isinstance(value, Model):
        value = [part for name, part in value if name not in ("id", "group", "stack", "url", "image", "photo", "translations")]
    return set().union(*map(_texts, value)) if isinstance(value, list) else set()


class Content(Model):
    profile: Profile
    skills: list[SkillGroup]
    projects: list[Project]
    achievements: list[Achievement]
    education: list[Education]
    experience: list[Experience]
    translations: Translations = Translations()

    @model_validator(mode="after")
    def check_references(self) -> "Content":
        groups = [skill.group for skill in self.skills]
        ids = [project.id for project in self.projects]
        for name, values in (("skill group", groups), ("project id", ids)):
            if repeated := {value for value in values if values.count(value) > 1}:
                raise ValueError(f"{name} used more than once: {sorted(repeated)}")
        for project in self.projects:
            if project.group not in groups:
                raise ValueError(f"project {project.id!r} has unknown group {project.group!r}")
        return self

    @model_validator(mode="after")
    def drop_unused_translations(self) -> "Content":
        texts = _texts(self)
        for entries in (self.translations.uz, self.translations.ru):
            for unused in entries.keys() - texts:
                del entries[unused]
        return self


class ContentError(Exception):
    """content.json is missing, unreadable or invalid."""


def _validate(raw: bytes, path: Path) -> None:
    try:
        Content.model_validate_json(raw)
    except ValidationError as exc:
        problems = "\n".join(
            f"  - {'.'.join(map(str, error['loc'])) or '(file)'}: {error['msg']}"
            for error in exc.errors()
        )
        raise ContentError(f"{path} is invalid:\n{problems}") from None


class ContentStore:
    """Holds the last valid content.json, byte for byte."""

    def __init__(self, path: Path) -> None:
        self._path = path
        self._lock = Lock()
        self._version: tuple[int, ...] | None = None
        self._raw = b""
        self._load()  # raises ContentError, which stops the server from starting

    def get(self) -> bytes:
        with self._lock:
            try:
                if self._load():
                    log.info("content.json changed and was reloaded")
            except ContentError as exc:
                log.error("Keeping the previous content. %s", exc)
            return self._raw

    def _load(self) -> bool:
        """Read the file if it changed. Each broken version is reported only once."""
        try:
            stat = self._path.stat()
            version = (stat.st_mtime_ns, stat.st_size, stat.st_ino)
            if version == self._version:
                return False
            raw = self._path.read_bytes()
        except OSError as exc:
            if self._version == ():
                return False
            self._version = ()
            raise ContentError(f"Cannot read {self._path}: {exc.strerror}") from None
        self._version = version
        _validate(raw, self._path)
        self._raw = raw
        return True
