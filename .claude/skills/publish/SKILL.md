---
name: publish
description: Check, build and publish the portfolio site.
disable-model-invocation: true
---

Stop at the first step that fails, and tell the user in plain words.

1. `git status --short`: show uncommitted changes and ask whether to commit them.
2. `cd backend && .venv/bin/python -m pytest -q`
3. `cd frontend && npm test && npm run build`
4. Look for private data in everything git would publish, including older commits: email addresses, phone numbers other than the WhatsApp link, keys, and anything from `backend/data`.
5. Find the host. GitHub Pages cannot run the Python backend, so while `frontend/src/api.ts` still calls `/api/`, the site would not load there. If that is the case and no server host is set up, stop and explain the choice.
6. Say exactly what becomes public (repository, site address), and wait for a clear yes before creating a public repository or pushing.
7. After publishing, open the live address, check that the CV loads, and give the user the link.
