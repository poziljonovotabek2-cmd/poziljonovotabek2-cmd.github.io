---
name: add-project
description: Add or update a project in Otabek's portfolio (content/content.json). Use when the user wants a new project on the site, or to change or reorder one.
argument-hint: "[project name, GitHub link or folder]"
---

Project: $ARGUMENTS

1. Collect facts only from what the user says or from the repository or folder they name. Never invent features, numbers, dates or links. Ask once, in one message, for anything essential that is missing: what it does, and what it is built with.
2. Edit `content/content.json`. Fields of a project: `id` (lowercase-with-dashes, unique), `group` (must match a `group` in `skills`), `title`, `summary` (one sentence), `details` (up to 3 short facts), `stack`, `url`, `image`. Unknown `url` or `image` is `null`. The order in the file is the order on the site. Add each new `summary` and `details` text to both `translations.uz` and `translations.ru`, with the exact English text as the key, and remove entries that no text uses any more.
3. Two projects in one group need at least one different `stack` item each: the tree uses it to tell them apart.
4. Set `url` to a GitHub repository only after checking that it is public. Never copy an email address or a phone number out of a repository.
5. For a screenshot, put a `.webp` file in `frontend/public/projects/` and set `image` to `/projects/<file>.webp`. Images on other websites are blocked by the page's security policy.
6. Run `cd frontend && npm test && npm run build`, then show the user the text you added.
