# Portfolio / CV website: shared spec

Owner: an AI/ML and backend programmer. The site is their CV: who they are, their work, skills, achievements, knowledge.

## Hard rules
- `content/content.json` is the only source of facts. Never invent names, metrics, employers, dates, testimonials, links or achievements.
- `null` or `[]` means unknown: the site hides that field/section gracefully. Exception: with `profile.name` null, show the text "Your Name".
- The owner's contact links, email included, belong only in `content.json`. Put no other personal data in code, content, commits or your report. Do not read files outside /home/devhouse/portfolio, except images in /home/devhouse/NightBreach/previews (frontend only; may be copied).
- Publish only with `/publish`, after the owner's clear yes. No global installs, no sudo. Stop servers you start, by PID.
- Backend agent writes only in `backend/`; frontend agent only in `frontend/`. Neither edits SPEC.md or content.json.

## Hosting
The public site is static, on GitHub Pages at https://poziljonovotabek2-cmd.github.io: the build puts `content.json` into the page, and visitors get in touch through Telegram or WhatsApp. There is no contact form. The backend below is a separate work sample and a local way to serve the site.

## API contract (backend on 127.0.0.1:8000)
- `GET /api/health` -> 200 `{"status":"ok"}`
- `GET /api/content` -> 200, content.json as is, validated
- `POST /api/contact` JSON `{"name": 1-100 chars, "email": valid address, "message": 10-4000 chars, "website": ""}`
  - 201 `{"ok":true}`; `website` is a honeypot: if non-empty, return the same 201 but store nothing
  - 422 FastAPI default validation shape `{"detail":[{"loc":["body","email"],"msg":"..."}]}`
  - 429 `{"detail":"..."}` with Retry-After, limit 5 per hour per client IP
- Unknown `/api/*` -> 404 JSON
- Optional list item shapes: achievements `{title, date, description, url}`; education `{school, degree, start, end, description}`; experience `{company, role, start, end, description}`; links `{label, url}`. Everything but the first key is nullable.
- The backend also serves `frontend/dist` at `/`.

## Creative concept: "Decision Tree"
The owner's own ML project is a Random Forest, so the CV is a decision tree that visitors walk.
- The opening screen is the tree itself: the name, and a living, growing tree drawn in SVG/canvas. Its nodes are real splits, e.g. "What brings you here?" -> "Machine learning / Backend / Telegram bots / Games & 3D". Choosing a branch grows it and lands on the matching projects (leaves).
- The path taken stays visible as a small readable trail and can be undone.
- Nobody is forced to play: a plain "Read the whole CV" route shows everything as a normal scrollable page, and it prints cleanly as a CV.
- Look: a botanical specimen plate crossed with a model diagram. Cool pale sage paper, deep moss ink, one pomegranate-red accent used only for the active path. Characterful serif for display, clean sans for text. Self-host fonts through npm.
- Avoid: dark-neon hacker look, purple gradients, glassmorphism, identical card grids, skill percentage bars, fake terminals, emoji icons, filler slogans.
