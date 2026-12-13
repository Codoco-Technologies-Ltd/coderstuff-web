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

Open it at a company's address, for example http://demo.localhost:5173. The dev server passes `/v1` to the local
stack on port 8088 (start `coderstuff-infra` and `coderstuff-core-api` first). For email links to open here, set
`TENANT_LINK_BASE=http://{host}:5173` in core-api's `.env`.

## Sign-in

`src/auth/`: the access token stays in memory, the refresh token is an HttpOnly cookie, and `call()` renews the first
from the second, one tab at a time. Use `call()` for every signed-in request. The app must be served from the same
address as `/v1`.

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Administration screens

`src/admin/`: users, roles and the audit log. A menu entry with `needs` shows only to someone who holds that
permission; the API checks every request anyway. Read with `useLoad` inside `<Loaded>`, which covers loading,
refused, not found and failed. Permission names are translated under `perm.` in `src/i18n/`.

## Adding a page

Add the menu entry in `src/app/nav.ts`, its route in `src/app/routes.tsx`, and its texts in every file of `src/i18n/`.
Use logical classes (`ps-`, `me-`, `start-`), never left or right, so right-to-left works.
