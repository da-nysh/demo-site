# Demo Site

A responsive photo-gallery application built with React, React Router, and Vite.

## Getting started

From the repository root, install the site dependencies and run the site with
its downloader API:

```sh
npm --prefix site install
npm run dev:site
```

## Build

```sh
npm run build
```

## Studio dashboard

Open `/admin` to manage albums, channels, and model profiles. Dashboard records
are stored in the `demo-site-media` R2 bucket through the Worker. Only the
configured Studio admin email can change the catalog or upload/delete media.

The admin dashboard also includes a JoyReactor image downloader. It scans
allowed JoyReactor/Reactor URLs through the Node API in `../server.js`. The
server fetches reduced-size previews and full-resolution imports, and sends
imports directly to the authenticated media Worker. The browser only receives
preview images; full-resolution import bytes never pass through it. In local
development the Node API uses the local machine’s network; production must run
the Node API on the hosted server for scraping to use that server’s network
instead. `npm run dev:site` starts the local API on port 8788 alongside Vite.
For separate frontend/API hosting, production must route `/api/scan`,
`/api/preview`, `/api/download`, and `/api/import` to the Node API.
If the downloader reports that the host returned the site page instead of API
data, those paths are falling through to the static site's HTML fallback. The
Node API must be deployed and those routes forwarded to it; uploading only a
Vite `dist` folder does not deploy the downloader API.

### Hostinger Node.js deployment

Run the app and API on the same Node.js application so `/api/*` requests cannot
fall through to Hostinger's static-site fallback:

1. Set the Node.js application root to the repository root.
2. Use `npm run build:site` as the build command.
3. Use `npm run start:site` as the startup command.
4. Point the domain at that Node.js application instead of serving only
   `site/dist` from `public_html`.

The Express server serves `site/dist` and the downloader API from the same
origin. Unknown `/api/*` requests return JSON 404 responses instead of the
site's HTML.

## Google sign-in

The entire site requires a verified Google sign-in. The Worker verifies ID
tokens against Google's signing keys; the browser never decides account access
on its own. Gallery reads are restricted to the configured email/domain
allowlist, while Studio mutations are restricted to `GOOGLE_ADMIN_EMAILS`.
Image requests include the short-lived Google ID token and are not publicly
readable by direct URL.

Before deploying, create a Google OAuth 2.0 Web client and add these authorized
JavaScript origins:

- `https://demo123.rewaya-edu.site`
- `http://localhost:5173`
- `http://localhost:5174`

Set `GOOGLE_CLIENT_ID` and `GOOGLE_ADMIN_EMAILS` as Worker secrets, and set
`GOOGLE_ALLOWED_DOMAINS` to `gmail.com` (or configure a narrower policy) in the
Worker variables. For example:

```sh
npx wrangler secret put GOOGLE_CLIENT_ID --config cloudflare/wrangler.public.jsonc
npx wrangler secret put GOOGLE_ADMIN_EMAILS --config cloudflare/wrangler.public.jsonc
```

Do not commit OAuth credentials or ID tokens. The `/api/config` endpoint
exposes only the public client ID used by Google's browser button.

## R2 media gateway

Two Workers in `cloudflare/` share the private `demo-site-media` R2 bucket.
`demo-site-public-media` verifies Google identity for catalog/media reads and
requires the configured admin email for uploads, catalog changes, and
deletions. Never enable public access on the R2 bucket itself. The older
`demo-site-media-gateway` Worker may remain deployed but is not used by the
site's Google-authenticated API.

The Worker uses `GOOGLE_CLIENT_ID` as the token audience and restricts CORS to
the site origin plus local development origins in `wrangler.public.jsonc`.

Deploy the public Worker after configuring its secrets:

```sh
npx wrangler deploy --config cloudflare/wrangler.public.jsonc
```

Do not put R2 credentials in the React app or Hostinger.

Run the gateway tests with:

```sh
node --test cloudflare/worker.test.js
```
