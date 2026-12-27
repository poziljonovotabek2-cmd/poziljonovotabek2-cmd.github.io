# Portfolio backend

A small FastAPI app. It serves `../content/content.json`, stores contact messages in SQLite, and serves the built
frontend from `../frontend/dist`.

## Run

```sh
cd backend
python3 -m venv .venv                          # first time only
.venv/bin/pip install -r requirements.txt      # first time only
.venv/bin/uvicorn --factory app.main:create_app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

Keep `--no-proxy-headers`: without it, uvicorn believes `X-Forwarded-For` from local connections before the app sees
the request. Run a single worker, because the rate limit is kept in memory.

If `../frontend/dist` does not exist, only the API is served. Restart after the first frontend build; later builds
need no restart.

## Edit the content

Run `./admin` in the project folder for an editor in the browser, at http://127.0.0.1:8765/admin/. It checks the
content, saves it and rebuilds the site. It has no login, so never put it online.

Or edit by hand: Save `../content/content.json`, then run `npm run build` in `../frontend`. The page has the content built in, so visitors
see a change only after a build, and nothing falls back to an older version. Mistakes are caught before that: a missing
or misspelt field fails these tests and the build, and the publish workflow runs both.

The API reads the file by itself. It refuses to start with an invalid file, and if an edit breaks the file while it runs,
`/api/content` keeps the last valid version and the log names the field. The allowed fields are in `app/content.py`.

New or changed text needs an Uzbek and a Russian entry in `translations`, with the exact English text as the key. A text
without one is shown in English. The editor has a box for each under "Translations", and drops unused entries on save.

## Read messages

```sh
.venv/bin/python -m app.messages               # all, newest first
.venv/bin/python -m app.messages --limit 10
```

Messages are in `data/messages.db` (git-ignored, personal data). No URL exposes them.

## API

| Route | Answers |
| --- | --- |
| `GET /api/health` | 200 `{"status":"ok"}` |
| `GET /api/content` | 200, `content.json` |
| `POST /api/contact` | 201 `{"ok":true}`, 422 invalid, 429 rate limited (with `Retry-After`), 413 body over 64 KB |

Each address may send 5 valid messages per hour. Invalid submissions are not counted. The count resets on restart.

## Settings (environment variables, all optional)

| Variable | Default |
| --- | --- |
| `PORTFOLIO_CONTENT_PATH` | `../content/content.json` |
| `PORTFOLIO_DIST_DIR` | `../frontend/dist` |
| `PORTFOLIO_DATA_DIR` | `data` |
| `PORTFOLIO_TRUSTED_PROXIES` | empty: `X-Forwarded-For` is ignored |

Behind a reverse proxy, set the last one to the proxy's address or network (comma-separated), for example
`127.0.0.1`. Otherwise all visitors share one rate limit.

## Test

```sh
.venv/bin/python -m pytest
```

Tests use temporary files and never open `data/`.
