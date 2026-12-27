---
name: publish
description: Check, build and publish the portfolio site.
disable-model-invocation: true
---

Stop at the first step that fails, and tell the user in plain words.

1. `git status --short`: show uncommitted changes and ask whether to commit them.
2. `cd backend && .venv/bin/python -m pytest -q`
3. `cd frontend && npm test && npm run build`
4. Look for private data in everything git would publish, including older commits: email addresses and phone numbers other than the contact links in `content.json`, keys, and anything from `backend/data`.
5. The site is static and goes to GitHub Pages through `.github/workflows/pages.yml`. All its paths start at `/`, so the repository must be named `<github-login>.github.io`, with Pages set to deploy from GitHub Actions.
6. Say exactly what becomes public (repository, site address), and wait for a clear yes before creating a public repository or pushing.
7. After publishing, open the live address, check that the CV loads, and give the user the link.
