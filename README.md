# coderstuff-web

Tenant application of CoderStuff One: React, TypeScript, Vite, Tailwind.
Design: `design/dashboards.html` in coderstuff-docs. Tokens come from `@codoco-technologies-ltd/shared-ts`.

## Run (PowerShell)

The shared package is private, so npm needs a GitHub token with `read:packages`:

```
gh auth refresh -h github.com -s read:packages   # once
$env:NODE_AUTH_TOKEN = gh auth token
npm ci
npm run dev
```

Opens on http://localhost:5173.

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Adding a page

Add the menu entry in `src/app/nav.ts`, its route in `src/app/routes.tsx`, and its texts in every file of `src/i18n/`.
Use logical classes (`ps-`, `me-`, `start-`), never left or right, so right-to-left works.
