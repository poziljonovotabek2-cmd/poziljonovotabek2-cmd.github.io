"""An editor for content.json, for the owner's computer only: it has no login. Start it with `./admin`."""

import hashlib
import os
import subprocess
from collections.abc import Callable
from pathlib import Path
from threading import Lock
from typing import Annotated

from fastapi import FastAPI, Header, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.content import Content
from app.middleware import SecurityHeadersMiddleware
from app.settings import PROJECT_DIR, Settings


def build_site() -> str | None:
    """Returns what went wrong, or None."""
    try:
        result = subprocess.run(
            ["npm", "run", "-s", "build"], cwd=PROJECT_DIR / "frontend", capture_output=True, text=True, timeout=120
        )
    except (OSError, subprocess.TimeoutExpired) as exc:
        return str(exc)
    return None if result.returncode == 0 else (result.stdout + result.stderr)[-2000:]


def _version(raw: bytes) -> str:
    return f'"{hashlib.sha256(raw).hexdigest()}"'


def _write(path: Path, raw: bytes) -> None:
    temporary = path.with_suffix(".tmp")
    temporary.write_bytes(raw)
    os.replace(temporary, path)  # never leaves a half-written file


def create_admin(settings: Settings | None = None, build: Callable[[], str | None] = build_site) -> FastAPI:
    settings = settings or Settings.from_env()
    path, lock = settings.content_path, Lock()

    app = FastAPI(title="Portfolio admin", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(SecurityHeadersMiddleware)
    # Without a login, this stops other websites from reaching the editor through a DNS trick.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

    @app.exception_handler(OSError)
    def file_error(request: Request, exc: OSError) -> JSONResponse:
        # The page reads errors as JSON: plain text would look like a stopped server.
        return JSONResponse({"detail": f"Cannot read or write a file: {exc}"}, status_code=500)

    @app.get("/admin/content")
    def read() -> Response:
        raw = path.read_bytes()
        return Response(raw, media_type="application/json", headers={"ETag": _version(raw)})

    @app.put("/admin/content")
    def save(content: Content, if_match: Annotated[str, Header()]) -> Response:
        with lock:
            old = path.read_bytes()
            if if_match != _version(old):
                raise HTTPException(409, "content.json was changed somewhere else. Copy your new text, reload this page, then edit again.")
            new = content.model_dump_json(indent=2).encode() + b"\n"
            _write(path, new)
            if problem := build():
                _write(path, old)
                raise HTTPException(500, f"Not saved, because the site could not be built:\n{problem}")
            return Response(status_code=204, headers={"ETag": _version(new)})

    app.mount("/admin", StaticFiles(directory=Path(__file__).parent / "admin_page", html=True))
    app.mount("/", StaticFiles(directory=settings.dist_dir, html=True, check_dir=False))
    return app
