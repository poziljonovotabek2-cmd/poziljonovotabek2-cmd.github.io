"""The portfolio API, which also serves the built frontend."""

from typing import Annotated

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, StringConstraints
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import Scope

from app.content import ContentStore, log
from app.messages import init_db, save_message
from app.middleware import BodyLimitMiddleware, SecurityHeadersMiddleware
from app.ratelimit import RateLimiter, client_key
from app.settings import Settings

# The longest valid message is about 48 KB when every character is JSON-escaped.
MAX_BODY_BYTES = 64 * 1024


def _text(min_length: int, max_length: int) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)


class ContactMessage(BaseModel):
    name: Annotated[str, _text(1, 100)]
    email: EmailStr
    message: Annotated[str, _text(10, 4000)]
    website: str = ""  # honeypot: hidden in the form, so only bots fill it in


class FrontendFiles(StaticFiles):
    """Static files, with index.html for unknown paths so frontend routes work on reload.

    StaticFiles itself refuses paths and symlinks that lead outside the directory.
    """

    async def get_response(self, path: str, scope: Scope) -> Response:
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            # A missing asset stays a 404: HTML in place of a script only hides the cause.
            if exc.status_code != 404 or path.startswith("assets/"):
                raise
            return await super().get_response("index.html", scope)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    content = ContentStore(settings.content_path)
    init_db(settings.db_path)
    limiter = RateLimiter(limit=5, window=3600)

    app = FastAPI(title="Portfolio", docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(BodyLimitMiddleware, max_bytes=MAX_BODY_BYTES)
    app.add_middleware(SecurityHeadersMiddleware)  # added last, so it wraps everything

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        # FastAPI's usual shape, minus the echoed input: some inputs cannot be encoded back to JSON.
        detail = [{key: error[key] for key in ("type", "loc", "msg")} for error in exc.errors()]
        return JSONResponse({"detail": detail}, status_code=422)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/content")
    def get_content() -> Response:
        return Response(content.get(), media_type="application/json")

    @app.post("/api/contact", status_code=201)
    def contact(body: ContactMessage, request: Request) -> dict[str, bool]:
        retry_after = limiter.hit(client_key(request, settings))
        if retry_after is not None:
            raise HTTPException(
                429, "Too many messages. Please try again later.", headers={"Retry-After": str(retry_after)}
            )
        if not body.website:
            save_message(settings.db_path, body.name, body.email, body.message)
            log.info("Contact message stored")
        return {"ok": True}

    # Without this, unknown API paths would get the frontend's index.html.
    @app.api_route("/api", methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
    @app.api_route("/api/{path:path}", methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
    def unknown_api_route() -> None:
        raise HTTPException(404, "Not Found")

    if (settings.dist_dir / "index.html").is_file():
        app.mount("/", FrontendFiles(directory=settings.dist_dir))
    else:
        log.warning("%s has no index.html: serving the API only. Build the frontend, then restart.", settings.dist_dir)

    return app
