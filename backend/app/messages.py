"""Contact messages in SQLite. Run `python -m app.messages` to read them."""

import argparse
import re
import sqlite3
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

from app.settings import Settings

# Control characters (they can drive a terminal) and bidirectional overrides
# (they can disguise text). Tab and newline are handled by the caller.
_UNSAFE = re.compile(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u200e\u200f\u2028-\u202e\u2066-\u2069]")


def init_db(path: Path) -> None:
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.touch(mode=0o600)  # personal data: readable by the owner only
    with closing(sqlite3.connect(path)) as db, db:
        db.execute(
            "CREATE TABLE IF NOT EXISTS messages ("
            " id INTEGER PRIMARY KEY, created_at TEXT NOT NULL,"
            " name TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL)"
        )


def save_message(path: Path, name: str, email: str, message: str) -> None:
    created_at = datetime.now(UTC).isoformat(timespec="seconds")
    with closing(sqlite3.connect(path)) as db, db:
        db.execute(
            "INSERT INTO messages (created_at, name, email, message) VALUES (?, ?, ?, ?)",
            (created_at, name, email, message),
        )


def list_messages(path: Path, limit: int = -1) -> list[tuple[int, str, str, str, str]]:
    """Newest first. A negative limit means all of them."""
    if not path.exists():
        return []
    with closing(sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)) as db:
        return db.execute(
            "SELECT id, created_at, name, email, message FROM messages ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()


def clean_line(text: str) -> str:
    return _UNSAFE.sub("", text.replace("\n", " ").replace("\t", " "))


def clean_block(text: str) -> str:
    """Clean and indent every line, so a message cannot imitate another entry's header."""
    return "\n".join("    " + clean_line(line) for line in text.split("\n"))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.messages", description="List contact messages, newest first.")
    parser.add_argument("-n", "--limit", type=int, default=-1, help="show only the newest N messages")
    args = parser.parse_args(argv)

    messages = list_messages(Settings.from_env().db_path, args.limit)
    if not messages:
        print("No messages.")
    for id_, created_at, name, email, message in messages:
        print(f"#{id_}  {created_at}  {clean_line(name)} <{clean_line(email)}>")
        print(clean_block(message), end="\n\n")


if __name__ == "__main__":
    main()
